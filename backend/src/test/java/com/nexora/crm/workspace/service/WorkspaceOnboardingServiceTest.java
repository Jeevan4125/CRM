package com.nexora.crm.workspace.service;

import com.nexora.crm.auth.repository.UserRepository;
import com.nexora.crm.auth.model.User;
import com.nexora.crm.modules.service.CrmModuleService;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentMatchers;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.security.access.AccessDeniedException;

import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.when;

class WorkspaceOnboardingServiceTest {

    @Test
    void onlyWorkspaceOwnerCanReadSetup() {
        JdbcTemplate jdbc = mock(JdbcTemplate.class);
        WorkspaceService workspaceService = mock(WorkspaceService.class);
        UUID workspaceId = UUID.randomUUID();
        when(workspaceService.workspaceIdFor("member@example.test")).thenReturn(workspaceId);
        when(jdbc.queryForObject("SELECT owner_email FROM workspaces WHERE id = ?", String.class, workspaceId))
                .thenReturn("owner@example.test");
        WorkspaceOnboardingService service = new WorkspaceOnboardingService(
                jdbc, mock(UserRepository.class), workspaceService, mock(CrmModuleService.class));

        assertThrows(AccessDeniedException.class, () -> service.getSetup("member@example.test"));
    }

    @Test
    void rejectsUnsupportedEmployeeCountBeforeUpdatingWorkspace() {
        JdbcTemplate jdbc = mock(JdbcTemplate.class);
        UserRepository users = mock(UserRepository.class);
        WorkspaceService workspaceService = mock(WorkspaceService.class);
        CrmModuleService crmModuleService = mock(CrmModuleService.class);
        UUID workspaceId = UUID.randomUUID();
        String ownerEmail = "owner@example.test";
        when(workspaceService.workspaceIdFor(ownerEmail)).thenReturn(workspaceId);
        when(jdbc.queryForObject("SELECT owner_email FROM workspaces WHERE id = ?", String.class, workspaceId))
                .thenReturn(ownerEmail);
        when(jdbc.queryForObject("SELECT onboarding_completed FROM workspaces WHERE id = ? FOR UPDATE", Boolean.class, workspaceId))
                .thenReturn(false);
        WorkspaceOnboardingService service = new WorkspaceOnboardingService(
                jdbc, users, workspaceService, crmModuleService);
        Map<String, Object> payload = Map.of(
                "companyName", "Example Company",
                "employeeCount", "not-a-range",
                "timeZone", "Asia/Kolkata",
                "language", "en-US",
                "currencyLocale", "en-IN"
        );

        assertThrows(IllegalArgumentException.class, () -> service.complete(ownerEmail, payload));
        verify(users, never()).findByEmail(ownerEmail);
        verify(workspaceService, never()).renameWorkspace(ownerEmail, "Example Company");
    }

    @Test
    void completesWithoutCreatingSampleDataEvenForLegacySampleRequest() {
        JdbcTemplate jdbc = mock(JdbcTemplate.class);
        UserRepository users = mock(UserRepository.class);
        WorkspaceService workspaceService = mock(WorkspaceService.class);
        CrmModuleService crmModuleService = mock(CrmModuleService.class);
        UUID workspaceId = UUID.randomUUID();
        String ownerEmail = "owner@example.test";
        when(workspaceService.workspaceIdFor(ownerEmail)).thenReturn(workspaceId);
        when(jdbc.queryForObject("SELECT owner_email FROM workspaces WHERE id = ?", String.class, workspaceId))
                .thenReturn(ownerEmail);
        when(jdbc.queryForObject("SELECT onboarding_completed FROM workspaces WHERE id = ? FOR UPDATE", Boolean.class, workspaceId))
                .thenReturn(false);
        when(users.findByEmail(ownerEmail)).thenReturn(Optional.of(mock(User.class)));
        Map<String, Object> setup = Map.of(
                "companyName", "Example Company",
                "employeeCount", "1-10",
                "timeZone", "Asia/Kolkata",
                "language", "en-US",
                "currencyLocale", "en-IN",
                "onboardingCompleted", true,
                "sampleDataLoaded", false
        );
        when(jdbc.queryForObject(
                eq("SELECT name, employee_count, time_zone, language, currency_locale, onboarding_completed, sample_data_loaded " +
                        "FROM workspaces WHERE id = ?"),
                ArgumentMatchers.<RowMapper<Map<String, Object>>>any(),
                eq(workspaceId)
        )).thenReturn(setup);

        WorkspaceOnboardingService service = new WorkspaceOnboardingService(jdbc, users, workspaceService, crmModuleService);
        Map<String, Object> result = service.complete(ownerEmail, Map.of(
                "companyName", "Example Company",
                "employeeCount", "1-10",
                "timeZone", "Asia/Kolkata",
                "language", "en-US",
                "currencyLocale", "en-IN",
                "loadSampleData", true
        ));

        assertEquals(false, result.get("sampleDataLoaded"));
        verify(crmModuleService).ensureCompanyRecord("Example Company", ownerEmail);
        verify(jdbc).update(
                eq("UPDATE workspaces SET employee_count = ?, time_zone = ?, language = ?, currency_locale = ?, " +
                        "onboarding_completed = TRUE, sample_data_loaded = FALSE, updated_at = NOW() WHERE id = ?"),
                eq("1-10"),
                eq("Asia/Kolkata"),
                eq("en-US"),
                eq("en-IN"),
                eq(workspaceId)
        );
    }
}
