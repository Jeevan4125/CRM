package com.nexora.crm.modules.controller;

import com.nexora.crm.common.dto.ApiResponse;
import com.nexora.crm.modules.service.CrmModuleService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.security.access.prepost.PreAuthorize;

import java.security.Principal;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.Set;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class ModuleController {

    private final CrmModuleService crmModuleService;

    @GetMapping("/modules/{module}")
    @PreAuthorize("@crmModuleService.hasPermission(#module, 'VIEW')")
    public ResponseEntity<ApiResponse<List<Map<String, Object>>>> getModule(
            @PathVariable String module,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "50") int size,
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String priority,
            @RequestParam(defaultValue = "false") boolean overdue,
            Principal principal) {
        int safePage = Math.max(page, 0);
        int safeSize = Math.min(Math.max(size, 1), 100);
        var result = crmModuleService.getModuleData(module, safePage, safeSize, q, status, priority, overdue, principal.getName());
        return ResponseEntity.ok(ApiResponse.<java.util.List<Map<String, Object>>>builder()
                .success(true)
                .message("Module data retrieved")
            .data(result.getContent())
            .totalCount(result.getTotalElements())
            .totalPages(result.getTotalPages())
            .pageNumber(result.getNumber())
            .pageSize(result.getSize())
                .build());
    }

    @GetMapping("/modules/{module}/{id}")
    @PreAuthorize("@crmModuleService.hasPermission(#module, 'VIEW')")
    public ResponseEntity<ApiResponse<Map<String, Object>>> getRecord(@PathVariable String module, @PathVariable UUID id, Principal principal) {
        Map<String, Object> item = crmModuleService.getRecord(module, id, principal.getName());
        return ResponseEntity.ok(ApiResponse.<Map<String, Object>>builder()
                .success(true)
                .message("Record retrieved")
                .data(item)
                .build());
    }

    @PostMapping("/modules/{module}")
    @PreAuthorize("@crmModuleService.hasPermission(#module, 'CREATE')")
    public ResponseEntity<ApiResponse<Map<String, Object>>> createRecord(
            @PathVariable String module,
            @RequestBody Map<String, Object> payload,
            Principal principal) {
        Map<String, Object> item = Set.of("products", "quotes", "invoices").contains(module)
            ? crmModuleService.createFinancialRecord(module, payload, principal == null ? null : principal.getName())
            : crmModuleService.createRecord(module, payload, principal == null ? null : principal.getName());
        return ResponseEntity.status(201).body(ApiResponse.<Map<String, Object>>builder()
                .success(true)
                .message("Record created")
                .data(item)
                .build());
    }

    @PutMapping("/modules/{module}/{id}")
    @PreAuthorize("@crmModuleService.hasPermission(#module, 'UPDATE')")
        public ResponseEntity<ApiResponse<Map<String, Object>>> updateRecord(
            @PathVariable String module,
            @PathVariable UUID id,
            @RequestBody Map<String, Object> payload,
            Principal principal) {
        Map<String, Object> item = Set.of("products", "quotes", "invoices").contains(module)
            ? crmModuleService.updateFinancialRecord(module, id, payload, principal.getName())
            : crmModuleService.updateRecord(module, id, payload, principal.getName());
        return ResponseEntity.ok(ApiResponse.<Map<String, Object>>builder()
                .success(true)
                .message("Record updated")
                .data(item)
                .build());
    }

    @DeleteMapping("/modules/{module}/{id}")
    @PreAuthorize("@crmModuleService.hasPermission(#module, 'DELETE')")
    public ResponseEntity<ApiResponse<Void>> deleteRecord(@PathVariable String module, @PathVariable UUID id, Principal principal) {
        crmModuleService.deleteRecord(module, id, principal.getName());
        return ResponseEntity.ok(ApiResponse.<Void>builder()
                .success(true)
                .message("Record deleted")
                .build());
    }

    @GetMapping("/companies/{id}/contacts")
    @PreAuthorize("@crmModuleService.hasPermission('companies', 'VIEW')")
    public ResponseEntity<ApiResponse<List<Map<String, Object>>>> getCompanyContacts(@PathVariable UUID id, Principal principal) {
        return ResponseEntity.ok(ApiResponse.<List<Map<String, Object>>>builder().success(true).message("Company contacts retrieved").data(crmModuleService.getCompanyContacts(id, principal.getName())).build());
    }

    @GetMapping("/companies/{id}/deals")
    @PreAuthorize("@crmModuleService.hasPermission('companies', 'VIEW')")
    public ResponseEntity<ApiResponse<List<Map<String, Object>>>> getCompanyDeals(@PathVariable UUID id, Principal principal) {
        return ResponseEntity.ok(ApiResponse.<List<Map<String, Object>>>builder().success(true).message("Company deals retrieved").data(crmModuleService.getRelatedDeals("companyId", id, principal.getName())).build());
    }

    @GetMapping("/contacts/{id}/deals")
    @PreAuthorize("@crmModuleService.hasPermission('contacts', 'VIEW')")
    public ResponseEntity<ApiResponse<List<Map<String, Object>>>> getContactDeals(@PathVariable UUID id, Principal principal) {
        return ResponseEntity.ok(ApiResponse.<List<Map<String, Object>>>builder().success(true).message("Contact deals retrieved").data(crmModuleService.getRelatedDeals("contactId", id, principal.getName())).build());
    }

    @PatchMapping("/contacts/{id}/company")
    @PreAuthorize("@crmModuleService.hasPermission('contacts', 'UPDATE')")
    public ResponseEntity<ApiResponse<Map<String, Object>>> assignContactCompany(@PathVariable UUID id, @RequestBody Map<String, Object> payload, Principal principal) {
        Object companyId = payload.get("companyId");
        UUID parsedId = companyId == null || String.valueOf(companyId).isBlank() ? null : UUID.fromString(String.valueOf(companyId));
        return ResponseEntity.ok(ApiResponse.<Map<String, Object>>builder().success(true).message("Contact company updated").data(crmModuleService.assignContactCompany(id, parsedId, principal.getName())).build());
    }
    @PatchMapping("/modules/leads/{id}/status")
    @PreAuthorize("@crmModuleService.hasPermission('leads', 'UPDATE')")
    public ResponseEntity<ApiResponse<Map<String, Object>>> updateLeadStatus(@PathVariable UUID id, @RequestBody Map<String, Object> payload, Principal principal) {
        Map<String, Object> item = crmModuleService.updateLeadStatus(id, String.valueOf(payload.get("status")), principal.getName());
        return ResponseEntity.ok(ApiResponse.<Map<String, Object>>builder().success(true).message("Lead status updated").data(item).build());
    }

    @PostMapping("/modules/leads/{id}/convert")
    @PreAuthorize("@crmModuleService.hasPermission('leads', 'CONVERT')")
    public ResponseEntity<ApiResponse<Map<String, Object>>> convertLead(@PathVariable UUID id, Principal principal) {
        return ResponseEntity.ok(ApiResponse.<Map<String, Object>>builder().success(true).message("Lead converted").data(crmModuleService.convertLead(id, principal.getName())).build());
    }

    @PatchMapping("/deals/{id}/stage")
    @PreAuthorize("@crmModuleService.hasPermission('deals', 'UPDATE')")
    public ResponseEntity<ApiResponse<Map<String, Object>>> updateDealStage(@PathVariable UUID id, @RequestBody Map<String, Object> payload, Principal principal) {
        return ResponseEntity.ok(ApiResponse.<Map<String, Object>>builder().success(true).message("Deal stage updated").data(crmModuleService.updateDealStage(id, String.valueOf(payload.get("stage")), principal.getName())).build());
    }

    @GetMapping("/deals/{id}/related")
    @PreAuthorize("@crmModuleService.hasPermission('deals', 'VIEW')")
    public ResponseEntity<ApiResponse<Map<String, Object>>> getDealRelatedData(@PathVariable UUID id, Principal principal) {
        return ResponseEntity.ok(ApiResponse.<Map<String, Object>>builder().success(true).message("Deal related data retrieved").data(crmModuleService.getDealRelatedData(id, principal.getName())).build());
    }

    @PostMapping("/deals/{id}/notes")
    @PreAuthorize("@crmModuleService.hasPermission('deals', 'UPDATE')")
    public ResponseEntity<ApiResponse<Map<String, Object>>> addDealNote(@PathVariable UUID id, @RequestBody Map<String, Object> payload, Principal principal) {
        return ResponseEntity.status(201).body(ApiResponse.<Map<String, Object>>builder().success(true).message("Deal note added").data(crmModuleService.addDealNote(id, String.valueOf(payload.get("note")), principal.getName())).build());
    }

    @GetMapping("/pipeline")
    @PreAuthorize("@crmModuleService.hasPermission('deals', 'VIEW')")
    public ResponseEntity<ApiResponse<Map<String, Object>>> getPipeline(Principal principal) {
        return ResponseEntity.ok(ApiResponse.<Map<String, Object>>builder().success(true).message("Pipeline retrieved").data(crmModuleService.getPipeline(principal.getName())).build());
    }

    @PatchMapping("/tasks/{id}/status")
    @PreAuthorize("@crmModuleService.hasPermission('tasks', 'UPDATE')")
    public ResponseEntity<ApiResponse<Map<String, Object>>> updateTaskStatus(@PathVariable UUID id, @RequestBody Map<String, Object> payload, Principal principal) {
        return ResponseEntity.ok(ApiResponse.<Map<String, Object>>builder().success(true).message("Task status updated").data(crmModuleService.updateTaskStatus(id, String.valueOf(payload.get("status")), principal.getName())).build());
    }

    @GetMapping("/activities")
    @PreAuthorize("@rbacService.hasPermission('tasks', 'VIEW')")
    public ResponseEntity<ApiResponse<List<Map<String, Object>>>> getActivities(@RequestParam(required = false) String start, @RequestParam(required = false) String end, Principal principal) {
        return ResponseEntity.ok(ApiResponse.<List<Map<String, Object>>>builder().success(true).message("Activities retrieved").data(crmModuleService.getActivities(principal.getName(), start, end)).build());
    }

    @GetMapping("/activities/{entityType}/{id}")
    @PreAuthorize("@rbacService.hasPermission(#entityType, 'VIEW')")
    public ResponseEntity<ApiResponse<List<Map<String, Object>>>> getRelatedActivities(@PathVariable String entityType, @PathVariable UUID id, Principal principal) {
        return ResponseEntity.ok(ApiResponse.<List<Map<String, Object>>>builder().success(true).message("Related activities retrieved").data(crmModuleService.getRelatedActivities(entityType, id, principal.getName())).build());
    }

    @PostMapping("/{module}")
    @PreAuthorize("@crmModuleService.hasPermission(#module, 'CREATE')")
    public ResponseEntity<ApiResponse<Map<String, Object>>> createFinancial(@PathVariable String module, @RequestBody Map<String, Object> payload, Principal principal) {
        if (!Set.of("products", "quotes", "invoices").contains(module)) throw new IllegalArgumentException("Unsupported financial module");
        return ResponseEntity.status(201).body(ApiResponse.<Map<String, Object>>builder().success(true).message("Financial record created").data(crmModuleService.createFinancialRecord(module, payload, principal.getName())).build());
    }

    @PutMapping("/{module}/{id}")
    @PreAuthorize("@crmModuleService.hasPermission(#module, 'UPDATE')")
    public ResponseEntity<ApiResponse<Map<String, Object>>> updateFinancial(@PathVariable String module, @PathVariable UUID id, @RequestBody Map<String, Object> payload, Principal principal) {
        if (!Set.of("products", "quotes", "invoices").contains(module)) throw new IllegalArgumentException("Unsupported financial module");
        return ResponseEntity.ok(ApiResponse.<Map<String, Object>>builder().success(true).message("Financial record updated").data(crmModuleService.updateFinancialRecord(module, id, payload, principal.getName())).build());
    }

    @PatchMapping("/quotes/{id}/status")
    @PreAuthorize("@crmModuleService.hasPermission('quotes', 'UPDATE')")
    public ResponseEntity<ApiResponse<Map<String, Object>>> updateQuoteStatus(@PathVariable UUID id, @RequestBody Map<String, Object> payload, Principal principal) {
        return ResponseEntity.ok(ApiResponse.<Map<String, Object>>builder().success(true).message("Quote status updated").data(crmModuleService.updateQuoteStatus(id, String.valueOf(payload.get("status")), principal.getName())).build());
    }

    @PostMapping("/quotes/{id}/convert-to-invoice")
    @PreAuthorize("@crmModuleService.hasPermission('quotes', 'CREATE')")
    public ResponseEntity<ApiResponse<Map<String, Object>>> convertQuote(@PathVariable UUID id, Principal principal) {
        return ResponseEntity.status(201).body(ApiResponse.<Map<String, Object>>builder().success(true).message("Quote converted to invoice").data(crmModuleService.convertQuoteToInvoice(id, principal.getName())).build());
    }

    @PostMapping("/invoices/{id}/payments")
    @PreAuthorize("@crmModuleService.hasPermission('payments', 'CREATE')")
    public ResponseEntity<ApiResponse<Map<String, Object>>> recordPayment(@PathVariable UUID id, @RequestBody Map<String, Object> payload, Principal principal) {
        return ResponseEntity.status(201).body(ApiResponse.<Map<String, Object>>builder().success(true).message("Payment recorded").data(crmModuleService.recordPayment(id, payload, principal.getName())).build());
    }
}
