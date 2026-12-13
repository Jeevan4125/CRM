package com.nexora.crm.dashboard.service;

import com.nexora.crm.auth.model.User;
import com.nexora.crm.auth.repository.UserRepository;
import com.nexora.crm.common.exception.ResourceNotFoundException;
import com.nexora.crm.modules.repository.CrmRecordRepository;
import com.nexora.crm.workspace.service.WorkspaceService;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class SalesGoalService {

    private final JdbcTemplate jdbc;
    private final WorkspaceService workspaceService;
    private final UserRepository users;
    private final CrmRecordRepository records;

    @Transactional(readOnly = true)
    public Map<String, Object> goal(String email, int year, int month) {
        UUID workspaceId = workspaceService.workspaceIdFor(email);
        Map<String, Object> result = jdbc.query(
                "SELECT revenue_target, leads_target, deals_target FROM sales_goals " +
                        "WHERE workspace_id = ? AND period_year = ? AND period_month = ?",
                (row, index) -> {
                    Map<String, Object> goal = new LinkedHashMap<>();
                    goal.put("revenueTarget", row.getBigDecimal("revenue_target"));
                    goal.put("leadsTarget", row.getInt("leads_target"));
                    goal.put("dealsTarget", row.getInt("deals_target"));
                    return goal;
                },
                workspaceId, year, month
        ).stream().findFirst().orElseGet(() -> {
            Map<String, Object> empty = new LinkedHashMap<>();
            empty.put("revenueTarget", BigDecimal.ZERO);
            empty.put("leadsTarget", 0);
            empty.put("dealsTarget", 0);
            return empty;
        });
        result.put("year", year);
        result.put("month", month);
        return result;
    }

    @Transactional
    public Map<String, Object> saveGoal(String email, int year, int month, Map<String, Object> payload) {
        UUID workspaceId = workspaceService.workspaceIdFor(email);
        BigDecimal revenueTarget = decimal(payload.get("revenueTarget"));
        int leadsTarget = integer(payload.get("leadsTarget"));
        int dealsTarget = integer(payload.get("dealsTarget"));
        if (revenueTarget.signum() < 0 || leadsTarget < 0 || dealsTarget < 0) {
            throw new IllegalArgumentException("Goal targets cannot be negative");
        }
        jdbc.update(
                "INSERT INTO sales_goals (workspace_id, period_year, period_month, revenue_target, leads_target, deals_target, created_by) " +
                        "VALUES (?, ?, ?, ?, ?, ?, ?) " +
                        "ON CONFLICT (workspace_id, period_year, period_month) DO UPDATE SET " +
                        "revenue_target = EXCLUDED.revenue_target, leads_target = EXCLUDED.leads_target, " +
                        "deals_target = EXCLUDED.deals_target, updated_at = NOW()",
                workspaceId, year, month, revenueTarget, leadsTarget, dealsTarget, email
        );
        return goal(email, year, month);
    }

    @Transactional(readOnly = true)
    public Map<String, Object> tracking(String email, int year, int month) {
        User user = users.findByEmail(email).orElseThrow(() -> new ResourceNotFoundException("User not found"));
        String organizationName = user.getOrganizationName() == null || user.getOrganizationName().isBlank()
                ? "default" : user.getOrganizationName();
        Map<String, Object> target = goal(email, year, month);
        BigDecimal actualRevenue = records.sumWonDealsByPeriod(organizationName, year, month);
        long actualLeads = records.countByModuleAndPeriod("leads", organizationName, year, month);
        long actualDeals = records.countWonDealsByPeriod(organizationName, year, month);
        BigDecimal revenueTarget = (BigDecimal) target.get("revenueTarget");
        int leadsTarget = (Integer) target.get("leadsTarget");
        int dealsTarget = (Integer) target.get("dealsTarget");
        Map<String, Object> tracking = new LinkedHashMap<>(target);
        tracking.put("actualRevenue", actualRevenue);
        tracking.put("actualLeads", actualLeads);
        tracking.put("actualDeals", actualDeals);
        tracking.put("revenueProgress", progress(actualRevenue, revenueTarget));
        tracking.put("leadsProgress", progress(actualLeads, leadsTarget));
        tracking.put("dealsProgress", progress(actualDeals, dealsTarget));
        return tracking;
    }

    private BigDecimal decimal(Object value) {
        try {
            return new BigDecimal(String.valueOf(value == null ? "0" : value));
        } catch (Exception exception) {
            throw new IllegalArgumentException("Revenue target must be numeric");
        }
    }

    private int integer(Object value) {
        try {
            return Integer.parseInt(String.valueOf(value == null ? "0" : value));
        } catch (Exception exception) {
            throw new IllegalArgumentException("Goal target must be a whole number");
        }
    }

    private double progress(Number actual, Number target) {
        double targetValue = target.doubleValue();
        return targetValue <= 0 ? 0 : Math.min(100, actual.doubleValue() * 100.0 / targetValue);
    }
}
