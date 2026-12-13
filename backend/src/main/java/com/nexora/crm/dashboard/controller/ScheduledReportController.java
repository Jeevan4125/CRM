package com.nexora.crm.dashboard.controller;

import com.nexora.crm.common.dto.ApiResponse;
import com.nexora.crm.dashboard.service.ScheduledReportService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.security.Principal;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/scheduled-reports")
@RequiredArgsConstructor
public class ScheduledReportController {

    private final ScheduledReportService scheduledReportService;

    @GetMapping
    @PreAuthorize("@rbacService.hasPermission('reports', 'VIEW')")
    public ResponseEntity<ApiResponse<List<Map<String, Object>>>> schedules(Principal principal) {
        return ResponseEntity.ok(ApiResponse.<List<Map<String, Object>>>builder()
                .success(true).message("Scheduled reports retrieved")
                .data(scheduledReportService.schedules(principal.getName())).build());
    }

    @PostMapping
    @PreAuthorize("@rbacService.hasPermission('reports', 'CREATE')")
    public ResponseEntity<ApiResponse<Map<String, Object>>> create(
            @RequestBody Map<String, Object> payload,
            Principal principal) {
        return ResponseEntity.ok(ApiResponse.<Map<String, Object>>builder()
                .success(true).message("Scheduled report created")
                .data(scheduledReportService.create(principal.getName(), payload)).build());
    }

    @PutMapping("/{id}")
    @PreAuthorize("@rbacService.hasPermission('reports', 'UPDATE')")
    public ResponseEntity<ApiResponse<Map<String, Object>>> update(
            @PathVariable UUID id,
            @RequestBody Map<String, Object> payload,
            Principal principal) {
        return ResponseEntity.ok(ApiResponse.<Map<String, Object>>builder()
                .success(true).message("Scheduled report updated")
                .data(scheduledReportService.update(principal.getName(), id, payload)).build());
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("@rbacService.hasPermission('reports', 'DELETE')")
    public ResponseEntity<ApiResponse<Void>> delete(@PathVariable UUID id, Principal principal) {
        scheduledReportService.delete(principal.getName(), id);
        return ResponseEntity.ok(ApiResponse.<Void>builder().success(true).message("Scheduled report deleted").build());
    }

    @PostMapping("/{id}/run")
    @PreAuthorize("@rbacService.hasPermission('reports', 'UPDATE')")
    public ResponseEntity<ApiResponse<Map<String, Object>>> run(@PathVariable UUID id, Principal principal) {
        return ResponseEntity.ok(ApiResponse.<Map<String, Object>>builder()
                .success(true).message("Scheduled report executed")
                .data(scheduledReportService.runNow(principal.getName(), id)).build());
    }

    @GetMapping("/{id}/runs")
    @PreAuthorize("@rbacService.hasPermission('reports', 'VIEW')")
    public ResponseEntity<ApiResponse<List<Map<String, Object>>>> runs(@PathVariable UUID id, Principal principal) {
        return ResponseEntity.ok(ApiResponse.<List<Map<String, Object>>>builder()
                .success(true).message("Scheduled report runs retrieved")
                .data(scheduledReportService.runs(principal.getName(), id)).build());
    }
}
