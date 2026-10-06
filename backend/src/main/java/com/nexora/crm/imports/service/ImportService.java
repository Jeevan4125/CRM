package com.nexora.crm.imports.service;

import com.nexora.crm.auth.model.User;
import com.nexora.crm.auth.repository.UserRepository;
import com.nexora.crm.common.exception.ResourceNotFoundException;
import com.nexora.crm.imports.model.ImportJob;
import com.nexora.crm.imports.repository.ImportJobRepository;
import com.nexora.crm.modules.service.CrmModuleService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class ImportService {

    private static final Set<String> SUPPORTED_IMPORT_MODULES = Set.of("contacts", "companies", "leads", "deals", "products", "invoices");

    private final ImportJobRepository importJobRepository;
    private final CrmModuleService crmModuleService;
    private final UserRepository userRepository;

    @Transactional(readOnly = true)
    public List<Map<String, Object>> getSupportedModules() {
        return List.of(
                Map.of("value", "contacts", "label", "Contacts", "requiredFields", List.of("name", "email"), "description", "Import people, titles, and company relationships."),
                Map.of("value", "companies", "label", "Companies", "requiredFields", List.of("name"), "description", "Import company accounts and office details."),
                Map.of("value", "leads", "label", "Leads", "requiredFields", List.of("name", "email"), "description", "Import sales pipeline opportunities and lead sources."),
                Map.of("value", "deals", "label", "Deals", "requiredFields", List.of("name", "amount"), "description", "Import opportunities with stages and expected close dates."),
                Map.of("value", "products", "label", "Products", "requiredFields", List.of("name"), "description", "Import SKUs, pricing, and inventory items."),
                Map.of("value", "invoices", "label", "Invoices", "requiredFields", List.of("customer", "total"), "description", "Import invoices and payment status details.")
        );
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> listJobs(String username) {
        return importJobRepository.findByOrganizationNameOrderByCreatedAtDesc(organizationFor(username)).stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getJob(UUID id, String username) {
        ImportJob job = importJobRepository.findByIdAndOrganizationName(id, organizationFor(username))
                .orElseThrow(() -> new ResourceNotFoundException("Import job not found"));
        return toResponse(job);
    }

    @Transactional
    public Map<String, Object> deleteJob(UUID id, String username) {
        ImportJob job = importJobRepository.findByIdAndOrganizationName(id, organizationFor(username))
                .orElseThrow(() -> new ResourceNotFoundException("Import job not found"));
        importJobRepository.delete(job);
        Map<String, Object> deleted = new LinkedHashMap<>();
        deleted.put("id", job.getId().toString());
        deleted.put("deleted", true);
        deleted.put("module", job.getModule());
        deleted.put("fileName", job.getFileName());
        return deleted;
    }

    @Transactional
    public Map<String, Object> createImportJob(Map<String, Object> payload, String username) {
        String module = normalizeModule(String.valueOf(payload.getOrDefault("module", "")));
        List<Map<String, Object>> rows = asRows(payload.get("rows"));
        if (rows.isEmpty()) {
            throw new IllegalArgumentException("No rows were provided for import");
        }
        String fileName = payload.get("fileName") == null ? "import.csv" : String.valueOf(payload.get("fileName"));
        ImportJob job = ImportJob.builder()
                .module(module)
                .organizationName(organizationFor(username))
                .createdBy(username)
                .fileName(fileName)
                .status("QUEUED")
                .totalRows(rows.size())
                .validRows(0)
                .invalidRows(0)
                .config(Map.of("rows", rows))
                .summary(Map.of())
                .build();
        job = importJobRepository.save(job);
        return executeImportJob(job.getId(), username, true);
    }

    @Transactional
    public Map<String, Object> executeImportJob(UUID id, String username) {
        return executeImportJob(id, username, false);
    }

    private Map<String, Object> executeImportJob(UUID id, String username, boolean createOnTheFly) {
        ImportJob job = importJobRepository.findByIdAndOrganizationName(id, organizationFor(username))
                .orElseThrow(() -> new ResourceNotFoundException("Import job not found"));
        job.setStatus("PROCESSING");
        importJobRepository.save(job);

        List<Map<String, Object>> rows = asRows(job.getConfig().get("rows"));
        int successful = 0;
        int failed = 0;
        List<String> errors = new ArrayList<>();

        for (Map<String, Object> row : rows) {
            try {
                Map<String, Object> payload = buildPayload(job.getModule(), row);
                if ("products".equals(job.getModule()) || "invoices".equals(job.getModule())) {
                    crmModuleService.createFinancialRecord(job.getModule(), payload, username);
                } else {
                    crmModuleService.createRecord(job.getModule(), payload, username);
                }
                successful++;
            } catch (Exception ex) {
                failed++;
                String error = ex.getMessage() == null ? "Invalid row data" : ex.getMessage();
                if (errors.size() < 5) {
                    errors.add(error);
                }
            }
        }

        if (successful == 0 && failed > 0 && !createOnTheFly) {
            job.setStatus("FAILED");
        } else {
            job.setStatus(failed == 0 ? "COMPLETED" : "COMPLETED_WITH_ERRORS");
        }
        job.setValidRows(successful);
        job.setInvalidRows(failed);
        job.setErrorSummary(errors.isEmpty() ? null : String.join("; ", errors));
        job.setCompletedAt(Instant.now());
        job.setSummary(Map.of(
                "successful", successful,
                "failed", failed,
                "total", rows.size(),
                "module", job.getModule()
        ));
        importJobRepository.save(job);
        return toResponse(job);
    }

    public byte[] downloadTemplate(String module, String username) {
        String normalized = normalizeModule(module);
        StringBuilder csv = new StringBuilder();
        List<String> header = switch (normalized) {
            case "contacts" -> List.of("name", "email", "phone", "title", "company", "status");
            case "companies" -> List.of("name", "website", "industry", "phone", "email", "city", "state", "country");
            case "leads" -> List.of("name", "company", "email", "phone", "status", "source", "value");
            case "deals" -> List.of("name", "amount", "stage", "probability", "expectedCloseDate", "owner", "status");
            case "products" -> List.of("name", "category", "sku", "price", "inventory", "status");
            case "invoices" -> List.of("customer", "invoiceNumber", "total", "status", "dueDate", "owner");
            default -> List.of("name");
        };
        csv.append(String.join(",", header)).append(System.lineSeparator());
        for (int i = 0; i < 2; i++) {
            csv.append(String.join(",", header.stream().map(field -> "sample " + field).toList())).append(System.lineSeparator());
        }
        return csv.toString().getBytes();
    }

    private Map<String, Object> buildPayload(String module, Map<String, Object> row) {
        Map<String, Object> payload = new LinkedHashMap<>();
        row.forEach((key, value) -> {
            if (value == null) return;
            String normalized = key == null ? "" : key.toString().trim();
            if (normalized.isBlank()) return;
            String targetKey = normalizeFieldName(normalized);
            if (targetKey == null || targetKey.isBlank()) return;
            payload.put(targetKey, value);
        });
        if ("contacts".equals(module) && payload.get("name") == null) {
            throw new IllegalArgumentException("Contact name is required");
        }
        if ("companies".equals(module) && payload.get("name") == null) {
            throw new IllegalArgumentException("Company name is required");
        }
        if ("leads".equals(module) && payload.get("name") == null) {
            throw new IllegalArgumentException("Lead name is required");
        }
        if ("deals".equals(module) && payload.get("name") == null) {
            throw new IllegalArgumentException("Deal name is required");
        }
        if ("products".equals(module) && payload.get("name") == null) {
            throw new IllegalArgumentException("Product name is required");
        }
        if ("invoices".equals(module) && payload.get("customer") == null) {
            throw new IllegalArgumentException("Invoice customer is required");
        }
        return payload;
    }

    private String normalizeFieldName(String field) {
        String normalized = field.trim();
        if (normalized.equalsIgnoreCase("full name") || normalized.equalsIgnoreCase("name") || normalized.equalsIgnoreCase("product name") || normalized.equalsIgnoreCase("item name") || normalized.equalsIgnoreCase("product") || normalized.equalsIgnoreCase("item")) return "name";
        if (normalized.equalsIgnoreCase("company name") || normalized.equalsIgnoreCase("company")) return "company";
        if (normalized.equalsIgnoreCase("customer name") || normalized.equalsIgnoreCase("customer")) return "customer";
        if (normalized.equalsIgnoreCase("contact person") || normalized.equalsIgnoreCase("contact")) return "contact";
        if (normalized.equalsIgnoreCase("email address") || normalized.equalsIgnoreCase("email")) return "email";
        if (normalized.equalsIgnoreCase("phone number") || normalized.equalsIgnoreCase("phone")) return "phone";
        if (normalized.equalsIgnoreCase("job title") || normalized.equalsIgnoreCase("title")) return "title";
        if (normalized.equalsIgnoreCase("deal value") || normalized.equalsIgnoreCase("amount") || normalized.equalsIgnoreCase("total") || normalized.equalsIgnoreCase("selling price") || normalized.equalsIgnoreCase("unit price") || normalized.equalsIgnoreCase("sale price") || normalized.equalsIgnoreCase("price")) return "price";
        if (normalized.equalsIgnoreCase("expected close date") || normalized.equalsIgnoreCase("expectedCloseDate") || normalized.equalsIgnoreCase("close date")) return "expectedCloseDate";
        if (normalized.equalsIgnoreCase("sku number") || normalized.equalsIgnoreCase("sku") || normalized.equalsIgnoreCase("product sku") || normalized.equalsIgnoreCase("item sku") || normalized.equalsIgnoreCase("sku code")) return "sku";
        if (normalized.equalsIgnoreCase("inventory count") || normalized.equalsIgnoreCase("inventory") || normalized.equalsIgnoreCase("stock") || normalized.equalsIgnoreCase("quantity") || normalized.equalsIgnoreCase("qty")) return "inventory";
        if (normalized.equalsIgnoreCase("status") || normalized.equalsIgnoreCase("state")) return "status";
        if (normalized.equalsIgnoreCase("owner") || normalized.equalsIgnoreCase("assigned to")) return "owner";
        if (normalized.equalsIgnoreCase("invoice total") || normalized.equalsIgnoreCase("invoice total") || normalized.equalsIgnoreCase("invoice amount")) return "total";
        if (normalized.equalsIgnoreCase("invoice number") || normalized.equalsIgnoreCase("invoiceNumber")) return "invoiceNumber";
        if (normalized.equalsIgnoreCase("website")) return "website";
        if (normalized.equalsIgnoreCase("industry")) return "industry";
        if (normalized.equalsIgnoreCase("city")) return "city";
        if (normalized.equalsIgnoreCase("state")) return "state";
        if (normalized.equalsIgnoreCase("country")) return "country";
        if (normalized.equalsIgnoreCase("source")) return "source";
        if (normalized.equalsIgnoreCase("probability")) return "probability";
        if (normalized.equalsIgnoreCase("stage")) return "stage";
        if (normalized.equalsIgnoreCase("due date") || normalized.equalsIgnoreCase("dueDate")) return "dueDate";
        if (normalized.equalsIgnoreCase("category") || normalized.equalsIgnoreCase("product category") || normalized.equalsIgnoreCase("item category") || normalized.equalsIgnoreCase("type")) return "category";
        if (normalized.equalsIgnoreCase("address")) return "address";

        String compact = normalized.replaceAll("[^a-zA-Z0-9]", "").toLowerCase(Locale.ROOT);
        if (compact.equals("productname") || compact.equals("itemname") || compact.equals("product") || compact.equals("item")) return "name";
        if (compact.equals("productcategory") || compact.equals("itemcategory") || compact.equals("producttype") || compact.equals("itemtype")) return "category";
        if (compact.equals("productsku") || compact.equals("itemsku") || compact.equals("skucode")) return "sku";
        if (compact.equals("sellingprice") || compact.equals("unitprice") || compact.equals("saleprice") || compact.equals("listprice")) return "price";
        if (compact.equals("inventorycount") || compact.equals("stock") || compact.equals("quantity") || compact.equals("qty")) return "inventory";
        return normalized.replaceAll("[^a-zA-Z0-9]", "");
    }

    private String normalizeModule(String module) {
        String normalized = module == null ? "" : module.trim().toLowerCase(Locale.ROOT);
        if (!SUPPORTED_IMPORT_MODULES.contains(normalized)) {
            throw new IllegalArgumentException("Unsupported import module: " + module);
        }
        return normalized;
    }

    private List<Map<String, Object>> asRows(Object value) {
        if (value instanceof List<?> list) {
            return list.stream().filter(item -> item instanceof Map<?, ?>).map(item -> (Map<String, Object>) item).toList();
        }
        return List.of();
    }

    private String organizationFor(String username) {
        return userRepository.findByEmail(username)
                .map(User::getOrganizationName)
                .filter(org -> org != null && !org.isBlank())
                .orElse("default");
    }

    private Map<String, Object> toResponse(ImportJob job) {
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("id", job.getId() == null ? null : job.getId().toString());
        result.put("module", job.getModule());
        result.put("organizationName", job.getOrganizationName());
        result.put("fileName", job.getFileName());
        result.put("status", job.getStatus());
        result.put("totalRows", job.getTotalRows());
        result.put("validRows", job.getValidRows());
        result.put("invalidRows", job.getInvalidRows());
        result.put("createdBy", job.getCreatedBy());
        result.put("createdAt", job.getCreatedAt());
        result.put("completedAt", job.getCompletedAt());
        result.put("errorSummary", job.getErrorSummary());
        result.put("summary", job.getSummary() == null ? new LinkedHashMap<>() : new LinkedHashMap<>(job.getSummary()));
        result.put("config", job.getConfig() == null ? new LinkedHashMap<>() : new LinkedHashMap<>(job.getConfig()));
        return result;
    }
}
