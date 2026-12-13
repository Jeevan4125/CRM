package com.nexora.crm.workspace.service;

import com.nexora.crm.auth.model.User;
import com.nexora.crm.auth.repository.UserRepository;
import com.nexora.crm.common.exception.ResourceNotFoundException;
import com.nexora.crm.modules.service.CrmModuleService;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.DateTimeException;
import java.time.ZoneId;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class WorkspaceOnboardingService {

    private static final Set<String> EMPLOYEE_COUNTS = Set.of("1-10", "11-50", "51-200", "201-500", "501+");
    private static final Set<String> LANGUAGES = Set.of("en-US", "en-IN", "ta-IN", "hi-IN");
    private static final Set<String> CURRENCY_LOCALES = Set.of("en-IN", "en-US", "en-GB", "de-DE", "ja-JP");

    private final JdbcTemplate jdbc;
    private final UserRepository users;
    private final WorkspaceService workspaceService;
    private final CrmModuleService crmModuleService;

    @Transactional(readOnly = true)
    public Map<String, Object> getSetup(String email) {
        return setupData(requireOwnerWorkspace(email));
    }

    @Transactional
    public Map<String, Object> complete(String email, Map<String, Object> payload) {
        if (payload == null) throw new IllegalArgumentException("Workspace setup details are required");
        UUID workspaceId = requireOwnerWorkspace(email);
        Boolean completed = jdbc.queryForObject(
                "SELECT onboarding_completed FROM workspaces WHERE id = ? FOR UPDATE",
                Boolean.class,
                workspaceId
        );
        if (Boolean.TRUE.equals(completed)) return setupData(workspaceId);

        String companyName = text(payload.get("companyName"));
        String employeeCount = text(payload.get("employeeCount"));
        String timeZone = text(payload.get("timeZone"));
        String language = text(payload.get("language"));
        String currencyLocale = text(payload.get("currencyLocale"));

        if (companyName.isBlank() || companyName.length() > 120) {
            throw new IllegalArgumentException("Company name is required and must be 120 characters or fewer");
        }
        if (!EMPLOYEE_COUNTS.contains(employeeCount)) throw new IllegalArgumentException("Choose a valid employee count");
        try {
            ZoneId.of(timeZone);
        } catch (DateTimeException exception) {
            throw new IllegalArgumentException("Choose a valid time zone");
        }
        if (!LANGUAGES.contains(language)) throw new IllegalArgumentException("Choose a supported language");
        if (!CURRENCY_LOCALES.contains(currencyLocale)) throw new IllegalArgumentException("Choose a supported currency locale");

        User owner = users.findByEmail(email).orElseThrow(() -> new ResourceNotFoundException("User not found"));
        owner.setOrganizationName(companyName);
        users.save(owner);
        workspaceService.renameWorkspace(email, companyName);
        crmModuleService.ensureCompanyRecord(companyName, email);

        jdbc.update(
                "UPDATE workspaces SET employee_count = ?, time_zone = ?, language = ?, currency_locale = ?, " +
                        "onboarding_completed = TRUE, sample_data_loaded = FALSE, updated_at = NOW() WHERE id = ?",
                employeeCount, timeZone, language, currencyLocale, workspaceId
        );
        return setupData(workspaceId);
    }

    private UUID requireOwnerWorkspace(String email) {
        UUID workspaceId = workspaceService.workspaceIdFor(email);
        String ownerEmail = jdbc.queryForObject("SELECT owner_email FROM workspaces WHERE id = ?", String.class, workspaceId);
        if (ownerEmail == null || !ownerEmail.equalsIgnoreCase(email)) {
            throw new AccessDeniedException("Only the workspace owner can complete workspace setup");
        }
        return workspaceId;
    }

    private Map<String, Object> setupData(UUID workspaceId) {
        return jdbc.queryForObject(
                "SELECT name, employee_count, time_zone, language, currency_locale, onboarding_completed, sample_data_loaded " +
                        "FROM workspaces WHERE id = ?",
                (row, index) -> {
                    Map<String, Object> result = new LinkedHashMap<>();
                    result.put("companyName", row.getString("name"));
                    result.put("employeeCount", row.getString("employee_count"));
                    result.put("timeZone", row.getString("time_zone"));
                    result.put("language", row.getString("language"));
                    result.put("currencyLocale", row.getString("currency_locale"));
                    result.put("onboardingCompleted", row.getBoolean("onboarding_completed"));
                    result.put("sampleDataLoaded", row.getBoolean("sample_data_loaded"));
                    return result;
                },
                workspaceId
        );
    }

    private String text(Object value) {
        return value == null ? "" : value.toString().trim();
    }
}
