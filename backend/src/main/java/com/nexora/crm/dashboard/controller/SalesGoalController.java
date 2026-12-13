package com.nexora.crm.dashboard.controller;

import com.nexora.crm.common.dto.ApiResponse;
import com.nexora.crm.dashboard.service.SalesGoalService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.security.Principal;
import java.time.YearMonth;
import java.util.Map;

@RestController
@RequestMapping("/api/sales-goals")
@RequiredArgsConstructor
public class SalesGoalController {

    private final SalesGoalService salesGoalService;

    @GetMapping
    @PreAuthorize("@rbacService.hasPermission('reports', 'VIEW')")
    public ResponseEntity<ApiResponse<Map<String, Object>>> goal(
            @RequestParam(required = false) Integer year,
            @RequestParam(required = false) Integer month,
            Principal principal) {
        YearMonth period = year == null || month == null ? YearMonth.now() : YearMonth.of(year, month);
        return ResponseEntity.ok(ApiResponse.<Map<String, Object>>builder()
                .success(true).message("Sales goal retrieved")
                .data(salesGoalService.tracking(principal.getName(), period.getYear(), period.getMonthValue())).build());
    }

    @PutMapping
    @PreAuthorize("@rbacService.hasPermission('reports', 'UPDATE')")
    public ResponseEntity<ApiResponse<Map<String, Object>>> save(
            @RequestParam(required = false) Integer year,
            @RequestParam(required = false) Integer month,
            @RequestBody Map<String, Object> payload,
            Principal principal) {
        YearMonth period = year == null || month == null ? YearMonth.now() : YearMonth.of(year, month);
        salesGoalService.saveGoal(principal.getName(), period.getYear(), period.getMonthValue(), payload);
        return ResponseEntity.ok(ApiResponse.<Map<String, Object>>builder()
                .success(true).message("Sales goal saved")
                .data(salesGoalService.tracking(principal.getName(), period.getYear(), period.getMonthValue())).build());
    }
}
