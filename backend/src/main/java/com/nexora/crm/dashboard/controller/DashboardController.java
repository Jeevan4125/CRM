package com.nexora.crm.dashboard.controller;

import com.nexora.crm.common.dto.ApiResponse;
import com.nexora.crm.auth.repository.UserRepository;
import com.nexora.crm.modules.repository.CrmRecordRepository;
import com.nexora.crm.dashboard.service.SalesGoalService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import java.security.Principal;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.stream.Collectors;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;
import java.time.Year;
import java.time.YearMonth;
import org.springframework.web.bind.annotation.RequestParam;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class DashboardController {

    private final CrmRecordRepository recordRepository;
    private final UserRepository userRepository;
    private final SalesGoalService salesGoalService;

    @GetMapping("/dashboard")
    @PreAuthorize("@rbacService.hasDashboardPermission()")
    public ApiResponse<Map<String, Object>> dashboard(Principal principal,
                                                       @RequestParam(defaultValue = "0") int year,
                                                       @RequestParam(defaultValue = "0") int month) {
        int selectedYear = year > 0 ? year : Year.now().getValue();
        int selectedMonth = Math.max(0, Math.min(month, 12));
        String organizationName = userRepository.findByEmail(principal.getName())
                .map(user -> user.getOrganizationName() == null || user.getOrganizationName().isBlank() ? "default" : user.getOrganizationName())
                .orElse("default");
        Map<String, Object> metrics = new LinkedHashMap<>();
        metrics.put("totalRevenue", recordRepository.sumJsonNumberByPeriod("deals", "amount", organizationName, selectedYear, selectedMonth));
        metrics.put("invoiceTotal", recordRepository.sumJsonNumberByPeriod("invoices", "total", organizationName, selectedYear, selectedMonth));
        metrics.put("newLeads", recordRepository.countByModuleStatusAndPeriod("leads", organizationName, "New", selectedYear, selectedMonth));
        metrics.put("qualifiedLeads", recordRepository.countByModuleStatusAndPeriod("leads", organizationName, "Qualified", selectedYear, selectedMonth));
        metrics.put("openOpportunities", recordRepository.countOpenDealsByPeriod(organizationName, selectedYear, selectedMonth));
        metrics.put("wonDeals", countByStatus("deals", organizationName, "Won"));
        metrics.put("conversionRate", conversionRate(organizationName));
        metrics.put("customerCount", recordRepository.countByModuleAndOrganizationName("contacts", organizationName));
        metrics.put("totalLeads", recordRepository.countByModuleAndOrganizationName("leads", organizationName));
        metrics.put("convertedLeads", countByStatus("leads", organizationName, "Converted"));
        metrics.put("lostLeads", countByStatus("leads", organizationName, "Lost"));
        metrics.put("totalCompanies", recordRepository.countByModuleAndOrganizationName("companies", organizationName));
        metrics.put("totalDeals", recordRepository.countByModuleAndOrganizationName("deals", organizationName));
        metrics.put("lostDeals", countByStatus("deals", organizationName, "Lost"));
        metrics.put("activePipelineValue", recordRepository.sumJsonNumberExcludingClosedByPeriod("deals", "amount", organizationName, selectedYear, selectedMonth));
        metrics.put("wonDealValue", recordRepository.sumJsonNumberByStatusAndPeriod("deals", "amount", organizationName, "WON", selectedYear, selectedMonth));
        metrics.put("totalTasks", recordRepository.countByModuleAndOrganizationName("tasks", organizationName));
        metrics.put("completedTasks", countByStatus("tasks", organizationName, "COMPLETED"));
        metrics.put("totalCalls", recordRepository.countByModuleAndOrganizationName("calls", organizationName));
        metrics.put("totalMeetings", recordRepository.countByModuleAndOrganizationName("meetings", organizationName));
        metrics.put("totalPayments", recordRepository.countByModuleAndPeriod("payments", organizationName, selectedYear, selectedMonth));
        metrics.put("totalInvoices", recordRepository.countByModuleAndPeriod("invoices", organizationName, selectedYear, selectedMonth));
        metrics.put("totalQuotes", recordRepository.countByModuleAndPeriod("quotes", organizationName, selectedYear, selectedMonth));
        metrics.put("totalPaid", recordRepository.sumJsonNumberByPeriod("payments", "amount", organizationName, selectedYear, selectedMonth));
        metrics.put("outstandingAmount", recordRepository.sumOutstandingByPeriod(organizationName, selectedYear, selectedMonth));
        metrics.put("overdueAmount", recordRepository.sumOverdueByPeriod(organizationName, selectedYear, selectedMonth));
        Map<String, Long> moduleCounts = new LinkedHashMap<>();
        for (String module : List.of("leads", "contacts", "companies", "deals", "tasks", "calls", "invoices", "tickets", "campaigns")) {
            moduleCounts.put(module, recordRepository.countByModuleAndOrganizationName(module, organizationName));
        }
        metrics.put("moduleCounts", moduleCounts);
        metrics.put("statusBreakdown", statusBreakdown(organizationName));
        metrics.put("trend", recordRepository.monthlyRecordTrend(organizationName).stream()
                .collect(Collectors.toMap(row -> String.valueOf(row[0]), row -> ((Number) row[1]).longValue(), (left, right) -> right, LinkedHashMap::new)));
        metrics.put("revenueTrend", recordRepository.filteredClosedWonRevenue(organizationName, selectedYear, selectedMonth).stream()
            .map(row -> Map.of("month", String.valueOf(row[0]), "revenue", row[1]))
            .toList());
        metrics.put("dealRevenueTrend", recordRepository.filteredDealRevenue(organizationName, selectedYear, selectedMonth).stream()
            .map(row -> Map.of("month", String.valueOf(row[0]), "revenue", row[1]))
            .toList());
        metrics.put("pipeline", recordRepository.filteredDealStageSummary(organizationName, selectedYear, selectedMonth).stream()
            .map(row -> Map.of("stage", String.valueOf(row[0]), "count", ((Number) row[1]).longValue(), "amount", row[2]))
            .toList());
        metrics.put("recentActivity", recordRepository.recentActivity(organizationName).stream()
            .map(row -> Map.of("id", String.valueOf(row[0]), "module", String.valueOf(row[1]), "label", String.valueOf(row[2]), "detail", String.valueOf(row[3]), "updatedAt", String.valueOf(row[4])))
            .toList());
        metrics.put("focusItems", recordRepository.focusTasks(organizationName).stream()
            .map(row -> Map.of("title", String.valueOf(row[0]), "dueDate", String.valueOf(row[1]), "priority", String.valueOf(row[2]), "status", String.valueOf(row[3])))
            .toList());
        metrics.put("salesIntelligence", salesIntelligence(organizationName, principal.getName()));
        return ApiResponse.<Map<String, Object>>builder()
                .success(true)
                .message("Dashboard summary retrieved")
                .data(metrics)
                .build();
    }

    private Map<String, Object> salesIntelligence(String organizationName, String email) {
        Map<String, Object> intelligence = new LinkedHashMap<>();
        intelligence.put("forecast", recordRepository.salesForecastSummary(organizationName).stream()
                .findFirst()
                .map(row -> Map.of(
                        "openPipeline", row[0],
                        "weightedForecast", row[1],
                        "averageProbability", row[2]
                ))
                .orElse(Map.of("openPipeline", 0, "weightedForecast", 0, "averageProbability", 0)));
        intelligence.put("monthlyForecast", recordRepository.monthlySalesForecast(organizationName).stream()
                .map(row -> Map.of("month", String.valueOf(row[0]), "openAmount", row[1], "weightedForecast", row[2]))
                .toList());
        intelligence.put("winLoss", recordRepository.winLossSummary(organizationName).stream()
                .map(row -> Map.of("outcome", String.valueOf(row[0]), "count", ((Number) row[1]).longValue(), "value", row[2]))
                .toList());
        intelligence.put("leadSourceConversion", recordRepository.leadSourceConversion(organizationName).stream()
                .map(row -> {
                    long leads = ((Number) row[1]).longValue();
                    long converted = ((Number) row[2]).longValue();
                    return Map.of(
                            "source", String.valueOf(row[0]),
                            "leads", leads,
                            "converted", converted,
                            "conversionRate", leads == 0 ? 0 : converted * 100.0 / leads
                    );
                })
                .toList());
        intelligence.put("representativePerformance", recordRepository.representativePerformance(organizationName).stream()
                .map(row -> Map.of(
                        "owner", String.valueOf(row[0]),
                        "deals", ((Number) row[1]).longValue(),
                        "won", ((Number) row[2]).longValue(),
                        "lost", ((Number) row[3]).longValue(),
                        "wonValue", row[4],
                        "pipelineValue", row[5]
                ))
                .toList());
        intelligence.put("pipelineAging", recordRepository.pipelineAging(organizationName).stream()
                .map(row -> Map.of(
                        "bucket", String.valueOf(row[0]),
                        "count", ((Number) row[1]).longValue(),
                        "value", row[2]
                ))
                .toList());
        YearMonth current = YearMonth.now();
        intelligence.put("goalTracking", salesGoalService.tracking(email, current.getYear(), current.getMonthValue()));
        return intelligence;
    }

    private long countByStatus(String module, String organizationName, String status) {
        return recordRepository.countStatuses(module, organizationName).stream()
                .filter(row -> status.equalsIgnoreCase(String.valueOf(row[0])))
                .mapToLong(row -> ((Number) row[1]).longValue())
                .findFirst().orElse(0L);
    }

    private double conversionRate(String organizationName) {
        long leads = recordRepository.countByModuleAndOrganizationName("leads", organizationName);
        long closedDeals = recordRepository.countClosedDeals(organizationName);
        return closedDeals == 0 ? 0 : (countByStatus("deals", organizationName, "Won") * 100.0) / closedDeals;
    }

    private Map<String, Map<String, Long>> statusBreakdown(String organizationName) {
        Map<String, Map<String, Long>> breakdown = new LinkedHashMap<>();
        for (String module : List.of("leads", "deals", "invoices")) {
            breakdown.put(module, recordRepository.countStatuses(module, organizationName).stream()
                    .collect(Collectors.toMap(row -> String.valueOf(row[0]), row -> ((Number) row[1]).longValue(), Long::sum, LinkedHashMap::new)));
        }
        return breakdown;
    }
}
