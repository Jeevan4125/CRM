package com.nexora.crm.automation.controller;

import com.nexora.crm.automation.service.AutomationService;
import com.nexora.crm.automation.service.FollowUpReminderService;
import com.nexora.crm.common.dto.ApiResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.security.Principal;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/automation")
@RequiredArgsConstructor
public class AutomationController {

    private final AutomationService automationService;
    private final FollowUpReminderService followUpReminderService;

    @GetMapping("/reminder-settings")
    @PreAuthorize("@rbacService.hasPermission('workflow', 'VIEW')")
    public ResponseEntity<ApiResponse<Map<String, Object>>> reminderSettings(Principal principal) {
        return ResponseEntity.ok(ApiResponse.<Map<String, Object>>builder()
                .success(true).message("Follow-up reminder settings retrieved")
                .data(followUpReminderService.settings(principal.getName())).build());
    }

    @PutMapping("/reminder-settings")
    @PreAuthorize("@rbacService.hasPermission('workflow', 'MANAGE')")
    public ResponseEntity<ApiResponse<Map<String, Object>>> updateReminderSettings(
            @RequestBody Map<String, Object> payload,
            Principal principal) {
        return ResponseEntity.ok(ApiResponse.<Map<String, Object>>builder()
                .success(true).message("Follow-up reminder settings updated")
                .data(followUpReminderService.updateSettings(principal.getName(), payload)).build());
    }

    @GetMapping("/rules")
    @PreAuthorize("@rbacService.hasPermission('workflow', 'VIEW')")
    public ResponseEntity<ApiResponse<List<Map<String, Object>>>> rules(Principal principal) {
        return ResponseEntity.ok(ApiResponse.<List<Map<String, Object>>>builder()
                .success(true).message("Automation rules retrieved").data(automationService.rules(principal.getName())).build());
    }

    @PostMapping("/rules")
    @PreAuthorize("@rbacService.hasPermission('workflow', 'MANAGE')")
    public ResponseEntity<ApiResponse<Map<String, Object>>> create(@RequestBody Map<String, Object> payload, Principal principal) {
        return ResponseEntity.ok(ApiResponse.<Map<String, Object>>builder()
                .success(true).message("Automation rule created").data(automationService.createRule(principal.getName(), payload)).build());
    }

    @PutMapping("/rules/{id}")
    @PreAuthorize("@rbacService.hasPermission('workflow', 'MANAGE')")
    public ResponseEntity<ApiResponse<Map<String, Object>>> update(
            @PathVariable UUID id,
            @RequestBody Map<String, Object> payload,
            Principal principal) {
        return ResponseEntity.ok(ApiResponse.<Map<String, Object>>builder()
                .success(true).message("Automation rule updated").data(automationService.updateRule(principal.getName(), id, payload)).build());
    }

    @DeleteMapping("/rules/{id}")
    @PreAuthorize("@rbacService.hasPermission('workflow', 'MANAGE')")
    public ResponseEntity<ApiResponse<Void>> delete(@PathVariable UUID id, Principal principal) {
        automationService.deleteRule(principal.getName(), id);
        return ResponseEntity.ok(ApiResponse.<Void>builder().success(true).message("Automation rule deleted").build());
    }

    @PostMapping("/rules/{id}/run")
    @PreAuthorize("@rbacService.hasPermission('workflow', 'MANAGE')")
    public ResponseEntity<ApiResponse<Map<String, Object>>> run(
            @PathVariable UUID id,
            @RequestBody Map<String, Object> payload,
            Principal principal) {
        UUID recordId = UUID.fromString(String.valueOf(payload.get("recordId")));
        return ResponseEntity.ok(ApiResponse.<Map<String, Object>>builder()
                .success(true).message("Automation rule executed").data(automationService.runRule(principal.getName(), id, recordId)).build());
    }
}
