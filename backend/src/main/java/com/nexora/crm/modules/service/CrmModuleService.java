package com.nexora.crm.modules.service;

import com.nexora.crm.common.exception.ResourceNotFoundException;
import com.nexora.crm.common.exception.ConflictException;
import com.nexora.crm.auth.repository.UserRepository;
import com.nexora.crm.auth.service.RbacService;
import com.nexora.crm.automation.service.AutomationService;
import com.nexora.crm.automation.service.FollowUpReminderService;
import com.nexora.crm.collaboration.service.CollaborationService;
import com.nexora.crm.modules.model.CrmRecord;
import com.nexora.crm.modules.repository.CrmRecordRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;

import java.util.LinkedHashMap;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.math.BigDecimal;
import java.math.RoundingMode;

@Service
@RequiredArgsConstructor
public class CrmModuleService {

    private static final List<String> DEAL_STAGES = List.of("NEW", "QUALIFIED", "PROPOSAL", "NEGOTIATION", "WON", "LOST");

    private static final Set<String> SUPPORTED_MODULES = Set.of(
            "leads", "contacts", "companies", "deals", "tasks", "calls", "products",
            "quotes", "invoices", "payments", "tickets", "campaigns", "reports", "settings", "meetings"
    );

    private final CrmRecordRepository repository;
    private final UserRepository userRepository;
    private final AutomationService automationService;
    private final FollowUpReminderService followUpReminderService;
    private final CollaborationService collaborationService;
    private final RbacService rbacService;

    @Transactional(readOnly = true)
    public Page<Map<String, Object>> getModuleData(String module, int page, int size, String query, String status, String priority, boolean overdue, String username) {
        String normalizedModule = normalizeModule(module);
        String organizationName = organizationFor(username);
        String dataScope = rbacService.dataScope(username);
        Pageable pageable = PageRequest.of(page, size);
        Page<CrmRecord> records = "tasks".equals(normalizedModule) && (query == null || query.isBlank())
            ? repository.findTasksByScope(organizationName, dataScope, username, blankToNull(status), blankToNull(priority), overdue, pageable)
            : "tasks".equals(normalizedModule)
            ? repository.searchTasksByScope(organizationName, dataScope, username, query.trim(), blankToNull(status), blankToNull(priority), overdue, pageable)
            : query == null || query.isBlank()
            ? repository.findByModuleAndScope(normalizedModule, organizationName, dataScope, username, pageable)
            : repository.searchByModuleAndScope(normalizedModule, organizationName, dataScope, username, query.trim(), pageable);
        return records.map(this::toResponse);
    }

    private String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }

    public boolean hasPermission(String module, String action) {
        return rbacService.hasPermission(module, action);
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getRecord(String module, UUID id, String username) {
        CrmRecord record = findRecord(module, id, username);
        return toResponse(record);
    }

    @Transactional
    public Map<String, Object> createRecord(String module, Map<String, Object> payload, String createdBy) {
        String normalizedModule = normalizeModule(module);
        Map<String, Object> data = sanitizePayload(payload);
        if ("deals".equals(normalizedModule)) validateDeal(data);
        if ("payments".equals(normalizedModule)) validatePayment(data, createdBy);
        checkDuplicate(normalizedModule, data, organizationFor(createdBy));
        data.putIfAbsent("status", "New");

        CrmRecord record = CrmRecord.builder()
                .module(normalizedModule)
                .organizationName(organizationFor(createdBy))
                .data(data)
                .createdBy(createdBy)
                .build();
        record.touchForCreate();
        CrmRecord saved = repository.save(record);
        if ("payments".equals(record.getModule())) {
            recalculateInvoiceFromPayments(record.getData().get("invoiceId"), createdBy);
        }
        if ("deals".equals(normalizedModule)) recordDealActivity(saved, "DEAL_CREATED", null, value(saved, "stage"), createdBy);
        automationService.handleRecordEvent(createdBy, normalizedModule, saved.getId(), "record_created", saved.getData());
        collaborationService.recordAudit(createdBy, "CREATED", normalizedModule, saved.getId(), saved.getData());
        return toResponse(saved);
    }

    @Transactional
    public Map<String, Object> ensureCompanyRecord(String companyName, String username) {
        String organization = organizationFor(username);
        return repository.findFirstByModuleOrganizationAndField("companies", organization, "name", companyName)
                .map(this::toResponse)
                .orElseGet(() -> createRecord("companies", Map.of("name", companyName), username));
    }

    @Transactional
    public Map<String, Object> updateRecord(String module, UUID id, Map<String, Object> payload, String username) {
        CrmRecord record = findRecord(module, id, username);
        if ("deals".equals(record.getModule())) validateDeal(sanitizePayload(payload));
        if ("payments".equals(record.getModule()) && payload.containsKey("invoiceId") && !String.valueOf(record.getData().get("invoiceId")).equals(String.valueOf(payload.get("invoiceId")))) {
            throw new IllegalArgumentException("Payment invoice relationship cannot be changed");
        }
        if ("payments".equals(record.getModule())) validatePaymentUpdate(record, payload, username);
        record.getData().putAll(sanitizePayload(payload));
        record.touchForUpdate();
        CrmRecord saved = repository.save(record);
        automationService.handleRecordEvent(username, record.getModule(), saved.getId(), "record_updated", saved.getData());
        collaborationService.recordAudit(username, "UPDATED", record.getModule(), saved.getId(), saved.getData());
        if ("tasks".equals(record.getModule()) && "COMPLETED".equalsIgnoreCase(String.valueOf(record.getData().get("status")))) {
            record.getData().putIfAbsent("completedAt", java.time.Instant.now().toString());
            repository.save(record);
        }
        return toResponse(saved);
    }

    @Transactional
    public Map<String, Object> updateTaskStatus(UUID id, String status, String username) {
        Set<String> allowed = Set.of("TODO", "IN_PROGRESS", "COMPLETED", "CANCELLED");
        if (status == null || !allowed.contains(status.trim().toUpperCase(Locale.ROOT))) throw new IllegalArgumentException("Unsupported task status");
        CrmRecord task = findRecord("tasks", id, username);
        String normalized = status.trim().toUpperCase(Locale.ROOT);
        task.getData().put("status", normalized);
        if ("COMPLETED".equals(normalized)) task.getData().put("completedAt", java.time.Instant.now().toString());
        else task.getData().remove("completedAt");
        task.touchForUpdate();
        CrmRecord saved = repository.save(task);
        createActivityEvent("TASK_STATUS_CHANGED", task, username, Map.of("status", normalized));
        automationService.handleRecordEvent(username, "tasks", saved.getId(), "task_status_changed", saved.getData());
        return toResponse(saved);
    }

    @Transactional
    public Map<String, Object> createFinancialRecord(String module, Map<String, Object> payload, String username) {
        Map<String, Object> data = sanitizePayload(payload);
        if ("products".equals(module)) validateProduct(data, username, null);
        if ("quotes".equals(module) || "invoices".equals(module)) calculateDocumentTotals(data, module, username);
        return createRecord(module, data, username);
    }

    @Transactional
    public Map<String, Object> updateFinancialRecord(String module, UUID id, Map<String, Object> payload, String username) {
        Map<String, Object> data = sanitizePayload(payload);
        if ("products".equals(module)) validateProduct(data, username, id);
        if ("quotes".equals(module) || "invoices".equals(module)) calculateDocumentTotals(data, module, username);
        return updateRecord(module, id, data, username);
    }

    @Transactional
    public Map<String, Object> updateQuoteStatus(UUID id, String status, String username) {
        Set<String> allowed = Set.of("DRAFT", "SENT", "ACCEPTED", "REJECTED", "EXPIRED");
        String normalized = status == null ? "" : status.trim().toUpperCase(Locale.ROOT);
        if (!allowed.contains(normalized)) throw new IllegalArgumentException("Unsupported quote status");
        CrmRecord quote = findRecord("quotes", id, username);
        String current = value(quote, "status");
        if ("DRAFT".equals(normalized) && "SENT".equalsIgnoreCase(current)) throw new IllegalArgumentException("Sent quotes cannot return to draft");
        quote.getData().put("status", normalized);
        quote.touchForUpdate();
        return toResponse(repository.save(quote));
    }

    @Transactional
    public Map<String, Object> convertQuoteToInvoice(UUID id, String username) {
        CrmRecord quote = findRecord("quotes", id, username);
        if (!"ACCEPTED".equalsIgnoreCase(value(quote, "status"))) throw new IllegalArgumentException("Only accepted quotes can be converted");
        String organization = organizationFor(username);
        if (!repository.findByModuleAndField("invoices", organization, "quoteId", id.toString()).isEmpty()) throw new ConflictException("This quote has already been converted to an invoice");
        Map<String, Object> invoice = new LinkedHashMap<>(quote.getData());
        invoice.remove("quoteNumber");
        invoice.put("quoteId", id.toString());
        invoice.put("status", "DRAFT");
        invoice.put("invoiceNumber", "INV-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase(Locale.ROOT));
        calculateDocumentTotals(invoice, "invoices", username);
        return createRecord("invoices", invoice, username);
    }

    @Transactional
    public Map<String, Object> recordPayment(UUID invoiceId, Map<String, Object> payload, String username) {
        CrmRecord invoice = findRecord("invoices", invoiceId, username);
        BigDecimal amount = decimal(payload.get("amount"));
        if (amount.signum() <= 0) throw new IllegalArgumentException("Payment amount must be positive");
        BigDecimal total = decimal(invoice.getData().get("grandTotal"), invoice.getData().get("total"));
        BigDecimal paid = repository.findByModuleAndField("payments", organizationFor(username), "invoiceId", invoiceId.toString()).stream().map(payment -> decimal(payment.getData().get("amount"))).reduce(BigDecimal.ZERO, BigDecimal::add);
        if (amount.compareTo(total.subtract(paid)) > 0) throw new IllegalArgumentException("Payment exceeds the remaining balance");
        Map<String, Object> payment = sanitizePayload(payload);
        payment.put("invoiceId", invoiceId.toString());
        Map<String, Object> saved = createRecord("payments", payment, username);
        recalculateInvoiceFromPayments(invoiceId, username);
        return saved;
    }

    private void validateProduct(Map<String, Object> data, String username, UUID currentId) {
        if (data.get("name") == null || data.get("name").toString().isBlank()) throw new IllegalArgumentException("Product name is required");
        BigDecimal price = decimal(data.get("price"));
        if (price.signum() < 0) throw new IllegalArgumentException("Product price cannot be negative");
        BigDecimal tax = decimal(data.get("taxRate"));
        if (tax.signum() < 0 || tax.compareTo(BigDecimal.valueOf(100)) > 0) throw new IllegalArgumentException("Tax rate must be between 0 and 100");
        String sku = data.get("sku") == null ? null : data.get("sku").toString().trim();
        if (sku != null) {
            boolean duplicate = currentId == null
                    ? repository.findFirstByModuleOrganizationAndField("products", organizationFor(username), "sku", sku).isPresent()
                    : repository.findFirstByModuleOrganizationAndFieldExcludingId("products", organizationFor(username), "sku", sku, currentId).isPresent();
            if (duplicate) throw new ConflictException("A product with this SKU already exists");
        }
    }

    private void recalculateInvoiceFromPayments(Object invoiceIdValue, String username) {
        if (invoiceIdValue == null || invoiceIdValue.toString().isBlank()) return;
        UUID invoiceId;
        try { invoiceId = UUID.fromString(invoiceIdValue.toString()); }
        catch (IllegalArgumentException ex) { throw new IllegalArgumentException("Payment invoice relationship is invalid"); }
        CrmRecord invoice = findRecord("invoices", invoiceId, username);
        BigDecimal total = decimal(invoice.getData().get("grandTotal"), invoice.getData().get("total"));
        BigDecimal paid = repository.findByModuleAndField("payments", organizationFor(username), "invoiceId", invoiceId.toString()).stream()
                .map(payment -> decimal(payment.getData().get("amount")))
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal boundedPaid = paid.min(total.max(BigDecimal.ZERO));
        BigDecimal balance = total.subtract(boundedPaid).max(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP);
        invoice.getData().put("amountPaid", boundedPaid.setScale(2, RoundingMode.HALF_UP));
        invoice.getData().put("balanceDue", balance);
        invoice.getData().put("status", boundedPaid.signum() == 0 ? "UNPAID" : boundedPaid.compareTo(total) >= 0 ? "PAID" : "PARTIALLY_PAID");
        invoice.touchForUpdate();
        repository.save(invoice);
    }

    private void validatePayment(Map<String, Object> data, String username) {
        BigDecimal amount = decimal(data.get("amount"));
        if (amount.signum() <= 0) throw new IllegalArgumentException("Payment amount must be positive");
        Object invoiceIdValue = data.get("invoiceId");
        if (invoiceIdValue == null || invoiceIdValue.toString().isBlank()) throw new IllegalArgumentException("Payment invoice is required");
        UUID invoiceId;
        try { invoiceId = UUID.fromString(invoiceIdValue.toString()); }
        catch (IllegalArgumentException ex) { throw new IllegalArgumentException("Payment invoice relationship is invalid"); }
        CrmRecord invoice = findRecord("invoices", invoiceId, username);
        BigDecimal total = decimal(invoice.getData().get("grandTotal"), invoice.getData().get("total"));
        BigDecimal paid = repository.findByModuleAndField("payments", organizationFor(username), "invoiceId", invoiceId.toString()).stream()
                .map(payment -> decimal(payment.getData().get("amount")))
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        if (amount.compareTo(total.subtract(paid)) > 0) throw new IllegalArgumentException("Payment exceeds the remaining balance");
    }

    private void validatePaymentUpdate(CrmRecord payment, Map<String, Object> payload, String username) {
        BigDecimal amount = decimal(payload.containsKey("amount") ? payload.get("amount") : payment.getData().get("amount"));
        if (amount.signum() <= 0) throw new IllegalArgumentException("Payment amount must be positive");
        Object invoiceIdValue = payment.getData().get("invoiceId");
        CrmRecord invoice = findRecord("invoices", UUID.fromString(String.valueOf(invoiceIdValue)), username);
        BigDecimal total = decimal(invoice.getData().get("grandTotal"), invoice.getData().get("total"));
        BigDecimal existingPaid = repository.findByModuleAndField("payments", organizationFor(username), "invoiceId", invoice.getId().toString()).stream()
                .map(item -> decimal(item.getData().get("amount")))
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal remainingAfterCurrent = total.subtract(existingPaid.subtract(decimal(payment.getData().get("amount"))));
        if (amount.compareTo(remainingAfterCurrent) > 0) throw new IllegalArgumentException("Payment exceeds the remaining balance");
    }

    private void calculateDocumentTotals(Map<String, Object> data, String module, String username) {
        Object rawItems = data.get("items");
        BigDecimal subtotal = BigDecimal.ZERO;
        if (rawItems instanceof List<?> items) for (Object raw : items) if (raw instanceof Map<?, ?> item) {
            BigDecimal quantity = decimal(item.get("quantity"));
            BigDecimal unitPrice = decimal(item.get("unitPrice"));
            BigDecimal discount = decimal(item.get("discount"));
            BigDecimal taxRate = decimal(item.get("taxRate"));
            BigDecimal lineSubtotal = quantity.multiply(unitPrice);
            subtotal = subtotal.add(lineSubtotal.subtract(discount).add(lineSubtotal.subtract(discount).multiply(taxRate).divide(BigDecimal.valueOf(100), 2, RoundingMode.HALF_UP)));
        }
        data.put("subtotal", subtotal.setScale(2, RoundingMode.HALF_UP));
        data.put("grandTotal", subtotal.setScale(2, RoundingMode.HALF_UP));
        if ("invoices".equals(module)) data.putIfAbsent("amountPaid", BigDecimal.ZERO);
    }

    private BigDecimal decimal(Object... values) {
        for (Object value : values) if (value != null && !value.toString().isBlank()) try { return new BigDecimal(value.toString().replaceAll("[^0-9.-]", "")); } catch (NumberFormatException ignored) { }
        return BigDecimal.ZERO;
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> getActivities(String username, String start, String end) {
        String organization = organizationFor(username);
        String scope = rbacService.dataScope(username);
        List<CrmRecord> records = start == null || end == null || start.isBlank() || end.isBlank()
                ? repository.findActivities(organization, scope, username)
                : repository.findActivitiesBetween(organization, start, end, scope, username);
        return records.stream().map(this::toResponse).toList();
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> getRelatedActivities(String entityType, UUID entityId, String username) {
        findRecord(entityType, entityId, username);
        return repository.findActivitiesByRelatedEntity(
                organizationFor(username), entityType.toUpperCase(Locale.ROOT), entityId.toString(),
                rbacService.dataScope(username), username).stream().map(this::toResponse).toList();
    }

    private void createActivityEvent(String type, CrmRecord source, String username, Map<String, Object> details) {
        Map<String, Object> data = new LinkedHashMap<>(details);
        data.put("type", type);
        data.put("relatedEntityType", source.getModule().toUpperCase(Locale.ROOT));
        data.put("relatedEntityId", source.getId().toString());
        newRelatedRecord("activity_events", data, username);
    }

    @Transactional
    public void deleteRecord(String module, UUID id, String username) {
        CrmRecord record = findRecord(module, id, username);
        String normalizedModule = normalizeModule(module);
        if ("companies".equals(normalizedModule) && !repository.findContactsByCompany(
                organizationFor(username), id.toString(), rbacService.dataScope(username), username).isEmpty()) {
            throw new ConflictException("Company has related contacts. Remove or reassign them before deleting it.");
        }
        Object invoiceId = "payments".equals(normalizedModule) ? record.getData().get("invoiceId") : null;
        repository.delete(record);
        if (invoiceId != null) recalculateInvoiceFromPayments(invoiceId, username);
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> getCompanyContacts(UUID companyId, String username) {
        findRecord("companies", companyId, username);
        return repository.findContactsByCompany(
                organizationFor(username), companyId.toString(), rbacService.dataScope(username), username)
                .stream().map(this::toResponse).toList();
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> getRelatedDeals(String field, UUID relatedId, String username) {
        if ("companyId".equals(field)) findRecord("companies", relatedId, username);
        if ("contactId".equals(field)) findRecord("contacts", relatedId, username);
        return repository.findDealsByRelation(
                organizationFor(username), field, relatedId.toString(), rbacService.dataScope(username), username)
                .stream().map(this::toResponse).toList();
    }

    @Transactional
    public Map<String, Object> assignContactCompany(UUID contactId, UUID companyId, String username) {
        CrmRecord contact = findRecord("contacts", contactId, username);
        if (companyId == null) contact.getData().remove("companyId");
        else {
            findRecord("companies", companyId, username);
            contact.getData().put("companyId", companyId.toString());
        }
        contact.touchForUpdate();
        return toResponse(repository.save(contact));
    }

    @Transactional
    public Map<String, Object> updateLeadStatus(UUID id, String status, String username) {
        if (status == null || status.isBlank()) {
            throw new IllegalArgumentException("Lead status is required");
        }
        CrmRecord record = findRecord("leads", id, username);
        record.getData().put("status", status.trim());
        record.touchForUpdate();
        return toResponse(repository.save(record));
    }

    @Transactional
    public Map<String, Object> convertLead(UUID id, String username) {
        CrmRecord lead = findRecord("leads", id, username);
        if ("Converted".equalsIgnoreCase(value(lead, "status"))) {
            throw new IllegalStateException("Lead is already converted");
        }
        String organization = organizationFor(username);
        String email = value(lead, "email");
        String companyName = value(lead, "company");
        CrmRecord contact = email == null ? null : repository.findFirstByModuleOrganizationAndField("contacts", organization, "email", email).orElse(null);
        CrmRecord company = companyName == null ? null : repository.findFirstByModuleOrganizationAndField("companies", organization, "name", companyName).orElse(null);
        if (company == null && companyName != null) {
            company = newRecord("companies", Map.of("name", companyName), username, organization);
        }
        if (contact == null) {
            Map<String, Object> contactData = new HashMap<>();
            copyIfPresent(lead, contactData, "name", "email", "phone", "company");
            contactData.put("leadId", lead.getId().toString());
            if (company != null) contactData.put("companyId", company.getId().toString());
            contact = newRecord("contacts", contactData, username, organization);
        } else if (company != null) {
            contact.getData().put("companyId", company.getId().toString());
            contact.touchForUpdate();
            repository.save(contact);
        }
        lead.getData().put("status", "Converted");
        lead.getData().put("convertedContactId", contact.getId().toString());
        if (company != null) lead.getData().put("convertedCompanyId", company.getId().toString());
        lead.touchForUpdate();
        repository.save(lead);
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("lead", toResponse(lead));
        result.put("contact", toResponse(contact));
        result.put("company", company == null ? null : toResponse(company));
        return result;
    }

    private CrmRecord findRecord(String module, UUID id, String username) {
        String normalizedModule = normalizeModule(module);
        String scope = rbacService.dataScope(username);
        CrmRecord record = "SYSTEM".equals(scope)
                ? repository.findByIdAndModule(id, normalizedModule).orElse(null)
                : repository.findByIdAndModuleAndOrganizationName(id, normalizedModule, organizationFor(username)).orElse(null);
        if (record == null || ("ASSIGNED".equals(scope) && !isAssignedTo(record, username))) {
            throw new ResourceNotFoundException("CRM record not found");
        }
        return record;
    }

    private boolean isAssignedTo(CrmRecord record, String email) {
        if (email.equalsIgnoreCase(record.getCreatedBy())) return true;
        for (String field : List.of("owner", "ownerEmail", "assignedTo", "assignedToEmail")) {
            Object value = record.getData().get(field);
            if (value != null && email.equalsIgnoreCase(value.toString())) return true;
        }
        return false;
    }

    private CrmRecord newRecord(String module, Map<String, Object> data, String username, String organization) {
        CrmRecord record = CrmRecord.builder().module(module).organizationName(organization).data(new LinkedHashMap<>(data)).createdBy(username).build();
        record.touchForCreate();
        return repository.save(record);
    }

    private String value(CrmRecord record, String field) {
        Object value = record.getData().get(field);
        return value == null || value.toString().isBlank() ? null : value.toString().trim();
    }

    private void copyIfPresent(CrmRecord source, Map<String, Object> target, String... fields) {
        for (String field : fields) {
            String fieldValue = value(source, field);
            if (fieldValue != null) target.put(field, fieldValue);
        }
    }

    private void checkDuplicate(String module, Map<String, Object> data, String organization) {
        String field = "companies".equals(module) ? "name" : "contacts".equals(module) ? "email" : null;
        String fieldValue = field == null || data.get(field) == null ? null : data.get(field).toString().trim();
        if (fieldValue != null && !fieldValue.isBlank() && repository.findFirstByModuleOrganizationAndField(module, organization, field, fieldValue).isPresent()) {
            throw new ConflictException(("companies".equals(module) ? "A company" : "A contact") + " with this " + field + " already exists.");
        }
    }

    @Transactional
    public Map<String, Object> updateDealStage(UUID id, String stage, String username) {
        validateStage(stage);
        CrmRecord deal = findRecord("deals", id, username);
        String oldStage = value(deal, "stage");
        String normalizedStage = stage.trim().toUpperCase(Locale.ROOT);
        deal.getData().put("stage", normalizedStage);
        if ("WON".equals(normalizedStage) || "LOST".equals(normalizedStage)) {
            deal.getData().put("status", normalizedStage);
            deal.getData().put("closedAt", java.time.Instant.now().toString());
            if ("WON".equals(normalizedStage)) deal.getData().put("probability", 100);
        } else if ("WON".equalsIgnoreCase(value(deal, "status")) || "LOST".equalsIgnoreCase(value(deal, "status"))) {
            deal.getData().put("status", "OPEN");
            deal.getData().remove("closedAt");
        }
        deal.touchForUpdate();
        CrmRecord saved = repository.save(deal);
        if (!normalizedStage.equalsIgnoreCase(oldStage == null ? "" : oldStage)) recordDealActivity(saved, "STAGE_CHANGED", oldStage, normalizedStage, username);
        return toResponse(saved);
    }

    @Transactional
    public Map<String, Object> addDealNote(UUID id, String note, String username) {
        if (note == null || note.isBlank()) throw new IllegalArgumentException("Note is required");
        CrmRecord deal = findRecord("deals", id, username);
        CrmRecord saved = newRelatedRecord("deal_notes", Map.of("dealId", id.toString(), "note", note.trim()), username);
        recordDealActivity(deal, "DEAL_NOTE_ADDED", null, note.trim(), username);
        return toResponse(saved);
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getDealRelatedData(UUID id, String username) {
        CrmRecord deal = findRecord("deals", id, username);
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("deal", toResponse(deal));
        result.put("activities", repository.findByRelatedDeal("deal_activities", organizationFor(username), id.toString()).stream().map(this::toResponse).toList());
        result.put("notes", repository.findByRelatedDeal("deal_notes", organizationFor(username), id.toString()).stream().map(this::toResponse).toList());
        return result;
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getPipeline(String username) {
        Map<String, Object> result = new LinkedHashMap<>();
        List<Map<String, Object>> stages = new java.util.ArrayList<>();
        int stalledDays = followUpReminderService.dealStalledDays(username);
        Map<String, Object[]> totals = repository.dealStageSummary(
                organizationFor(username), rbacService.dataScope(username), username).stream()
                .collect(java.util.stream.Collectors.toMap(
                        row -> String.valueOf(row[0]).toUpperCase(Locale.ROOT), row -> row, (left, right) -> left));
        for (String stage : DEAL_STAGES) {
            Object[] row = totals.get(stage);
            stages.add(Map.of("stage", stage, "count", row == null ? 0L : ((Number) row[1]).longValue(), "amount", row == null ? java.math.BigDecimal.ZERO : row[2]));
        }
        totals.forEach((stage, row) -> {
            if (!DEAL_STAGES.contains(stage)) {
                stages.add(Map.of("stage", stage, "count", ((Number) row[1]).longValue(), "amount", row[2]));
            }
        });
        result.put("stages", stages);
        result.put("activeValue", stages.stream().filter(row -> !Set.of("WON", "LOST").contains(row.get("stage"))).mapToDouble(row -> Double.parseDouble(String.valueOf(row.get("amount")))).sum());
        Object[] metrics = repository.pipelineInsights(
                organizationFor(username), rbacService.dataScope(username), username, stalledDays
        ).stream().findFirst().orElseThrow(() -> new IllegalStateException("Pipeline insights could not be calculated"));
        long wonDeals = ((Number) metrics[3]).longValue();
        long lostDeals = ((Number) metrics[4]).longValue();
        long closedDeals = wonDeals + lostDeals;
        Map<String, Object> insights = new LinkedHashMap<>();
        insights.put("openDeals", ((Number) metrics[0]).longValue());
        insights.put("openPipelineValue", metrics[1]);
        insights.put("weightedForecast", metrics[2]);
        insights.put("wonDeals", wonDeals);
        insights.put("lostDeals", lostDeals);
        insights.put("winRate", closedDeals == 0 ? 0 : wonDeals * 100.0 / closedDeals);
        insights.put("stalledDeals", ((Number) metrics[5]).longValue());
        insights.put("stalledAfterDays", stalledDays);
        insights.put("overdueDeals", ((Number) metrics[6]).longValue());
        result.put("insights", insights);
        return result;
    }

    private CrmRecord newRelatedRecord(String module, Map<String, Object> data, String username) {
        CrmRecord record = CrmRecord.builder().module(module).organizationName(organizationFor(username)).data(new LinkedHashMap<>(data)).createdBy(username).build();
        record.touchForCreate();
        return repository.save(record);
    }

    private void recordDealActivity(CrmRecord deal, String type, String oldStage, String newStage, String username) {
        Map<String, Object> data = new LinkedHashMap<>();
        data.put("dealId", deal.getId().toString());
        data.put("type", type);
        if (oldStage != null) data.put("oldStage", oldStage);
        if (newStage != null) data.put("newStage", newStage);
        newRelatedRecord("deal_activities", data, username);
    }

    private void validateDeal(Map<String, Object> data) {
        if (data.get("name") == null || data.get("name").toString().trim().isBlank()) throw new IllegalArgumentException("Deal name is required");
        if (data.get("amount") != null && !data.get("amount").toString().isBlank()) {
            try { if (Double.parseDouble(data.get("amount").toString().replaceAll("[^0-9.-]", "")) < 0) throw new IllegalArgumentException("Deal amount must be positive"); }
            catch (NumberFormatException ex) { throw new IllegalArgumentException("Deal amount must be a valid number"); }
        }
        validateStage(data.get("stage") == null ? "NEW" : data.get("stage").toString());
        if (data.get("probability") != null && !data.get("probability").toString().isBlank()) {
            try { double probability = Double.parseDouble(data.get("probability").toString()); if (probability < 0 || probability > 100) throw new IllegalArgumentException("Probability must be between 0 and 100"); }
            catch (NumberFormatException ex) { throw new IllegalArgumentException("Probability must be a valid number"); }
        }
    }

    private void validateStage(String stage) {
        if (stage == null || !DEAL_STAGES.contains(stage.trim().toUpperCase(Locale.ROOT))) throw new IllegalArgumentException("Unsupported deal stage");
    }

    public String normalizeModule(String module) {
        String normalized = module == null ? "" : module.trim().toLowerCase(Locale.ROOT);
        if (!SUPPORTED_MODULES.contains(normalized)) {
            throw new IllegalArgumentException("Unsupported CRM module: " + module);
        }
        return normalized;
    }

    private String organizationFor(String username) {
        if (username == null || username.isBlank()) {
            return "default";
        }
        return userRepository.findByEmail(username)
                .map(user -> user.getOrganizationName() == null || user.getOrganizationName().isBlank()
                        ? "default"
                        : user.getOrganizationName())
                .orElse("default");
    }

    private Map<String, Object> sanitizePayload(Map<String, Object> payload) {
        if (payload == null) {
            return new LinkedHashMap<>();
        }
        Map<String, Object> sanitized = new LinkedHashMap<>();
        payload.forEach((key, value) -> {
            if (key != null && !key.equals("id") && !key.equals("module") && !key.equals("createdAt") && !key.equals("updatedAt")) {
                sanitized.put(key, value);
            }
        });
        return sanitized;
    }

    private Map<String, Object> toResponse(CrmRecord record) {
        Map<String, Object> response = new LinkedHashMap<>();
        response.put("id", record.getId().toString());
        response.put("module", record.getModule());
        response.putAll(record.getData());
        response.put("createdAt", record.getCreatedAt());
        response.put("updatedAt", record.getUpdatedAt());
        return response;
    }
}
