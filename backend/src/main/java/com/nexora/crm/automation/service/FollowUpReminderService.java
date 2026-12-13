package com.nexora.crm.automation.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.nexora.crm.workspace.service.WorkspaceService;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.sql.Timestamp;
import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class FollowUpReminderService {

    private static final int DEFAULT_LEAD_STALE_DAYS = 3;
    private static final int DEFAULT_DEAL_STALLED_DAYS = 7;
    private static final int DEFAULT_REPEAT_DAYS = 7;

    private final JdbcTemplate jdbc;
    private final WorkspaceService workspaceService;
    private final ObjectMapper objectMapper;

    @Transactional
    public Map<String, Object> settings(String email) {
        UUID workspaceId = workspaceService.workspaceIdFor(email);
        List<Map<String, Object>> current = querySettings(workspaceId);
        if (!current.isEmpty()) return current.getFirst();
        ensureSettings(workspaceId);
        return readSettings(workspaceId);
    }

    @Transactional(readOnly = true)
    public int dealStalledDays(String email) {
        UUID workspaceId = workspaceService.workspaceIdFor(email);
        List<Integer> days = jdbc.query(
                "SELECT deal_stalled_days FROM follow_up_reminder_settings WHERE workspace_id = ?",
                (row, index) -> row.getInt("deal_stalled_days"),
                workspaceId
        );
        return days.stream().findFirst().orElse(DEFAULT_DEAL_STALLED_DAYS);
    }

    @Transactional
    public Map<String, Object> updateSettings(String email, Map<String, Object> payload) {
        if (payload == null) throw new IllegalArgumentException("Follow-up reminder settings are required");
        UUID workspaceId = workspaceService.workspaceIdFor(email);
        ensureSettings(workspaceId);
        Map<String, Object> current = readSettings(workspaceId);
        int leadDays = payload.containsKey("leadStaleDays")
                ? validateDays(payload.get("leadStaleDays"), "Lead reminder threshold")
                : ((Number) current.get("leadStaleDays")).intValue();
        int dealDays = payload.containsKey("dealStalledDays")
                ? validateDays(payload.get("dealStalledDays"), "Deal reminder threshold")
                : ((Number) current.get("dealStalledDays")).intValue();
        boolean leadEnabled = payload.containsKey("leadEnabled")
                ? requireBoolean(payload.get("leadEnabled"), "Lead reminders")
                : (Boolean) current.get("leadEnabled");
        boolean dealEnabled = payload.containsKey("dealEnabled")
                ? requireBoolean(payload.get("dealEnabled"), "Deal reminders")
                : (Boolean) current.get("dealEnabled");
        int repeatDays = payload.containsKey("repeatDays")
                ? validateDays(payload.get("repeatDays"), "Reminder repeat interval")
                : ((Number) current.get("repeatDays")).intValue();

        jdbc.update(
                "UPDATE follow_up_reminder_settings SET lead_enabled = ?, lead_stale_days = ?, " +
                        "deal_enabled = ?, deal_stalled_days = ?, repeat_days = ?, updated_at = NOW() " +
                        "WHERE workspace_id = ?",
                leadEnabled, leadDays, dealEnabled, dealDays, repeatDays, workspaceId
        );
        return readSettings(workspaceId);
    }

    @Scheduled(
            fixedDelayString = "${crm.automation.follow-up-scan-interval-ms:900000}",
            initialDelayString = "${crm.automation.follow-up-initial-delay-ms:30000}"
    )
    @Transactional
    public void scanScheduledReminders() {
        jdbc.update(
                "INSERT INTO follow_up_reminder_settings (workspace_id) SELECT id FROM workspaces " +
                        "ON CONFLICT (workspace_id) DO NOTHING"
        );
        jdbc.update(
                "DELETE FROM follow_up_reminder_state reminder_state WHERE NOT EXISTS " +
                        "(SELECT 1 FROM crm_records crm WHERE crm.id = reminder_state.record_id)"
        );
        List<ReminderPolicy> policies = jdbc.query(
                "SELECT settings.workspace_id, workspace.name, settings.lead_enabled, settings.lead_stale_days, " +
                        "settings.deal_enabled, settings.deal_stalled_days, settings.repeat_days " +
                        "FROM follow_up_reminder_settings settings " +
                        "JOIN workspaces workspace ON workspace.id = settings.workspace_id",
                (row, index) -> new ReminderPolicy(
                        row.getObject("workspace_id", UUID.class),
                        row.getString("name"),
                        row.getBoolean("lead_enabled"),
                        row.getInt("lead_stale_days"),
                        row.getBoolean("deal_enabled"),
                        row.getInt("deal_stalled_days"),
                        row.getInt("repeat_days")
                )
        );
        for (ReminderPolicy policy : policies) {
            if (policy.leadEnabled()) {
                processStaleRecords(policy, "leads", "LEAD_STALE", policy.leadStaleDays());
            } else {
                clearReminderSchedule(policy.workspaceId(), "LEAD_STALE");
            }
            if (policy.dealEnabled()) {
                processStaleRecords(policy, "deals", "DEAL_STALLED", policy.dealStalledDays());
            } else {
                clearReminderSchedule(policy.workspaceId(), "DEAL_STALLED");
            }
        }
    }

    static int validateDays(Object value, String label) {
        final int days;
        try {
            days = Integer.parseInt(String.valueOf(value));
        } catch (NumberFormatException exception) {
            throw new IllegalArgumentException(label + " must be a whole number");
        }
        if (days < 1 || days > 90) {
            throw new IllegalArgumentException(label + " must be between 1 and 90 days");
        }
        return days;
    }

    private void processStaleRecords(ReminderPolicy policy, String module, String reminderType, int staleDays) {
        List<ReminderCandidate> candidates = jdbc.query(
                "SELECT crm.id, COALESCE(NULLIF(crm.record_data ->> 'name', ''), NULLIF(crm.record_data ->> 'title', ''), '') AS display_name, " +
                        "COALESCE(NULLIF(crm.record_data ->> 'ownerEmail', ''), " +
                        "CASE WHEN crm.record_data ->> 'owner' LIKE '%@%' THEN crm.record_data ->> 'owner' END, " +
                        "NULLIF(crm.record_data ->> 'assignedToEmail', ''), crm.created_by, '') AS owner_email " +
                        "FROM crm_records crm WHERE crm.organization_name = ? AND crm.module = ? " +
                        "AND GREATEST(crm.updated_at, COALESCE((SELECT MAX(activity.created_at) FROM activities activity " +
                        "WHERE activity.organization_name = crm.organization_name " +
                        "AND activity.entity_type = upper(crm.module) AND activity.entity_id = crm.id), crm.updated_at)) " +
                        "<= NOW() - (? * INTERVAL '1 day') " +
                        "AND lower(COALESCE(crm.record_data ->> 'stage', crm.record_data ->> 'status', '')) NOT IN " +
                        "('converted', 'lost', 'won', 'closed', 'closed won', 'closed lost', 'duplicate') " +
                        "ORDER BY crm.updated_at",
                (row, index) -> new ReminderCandidate(
                        row.getObject("id", UUID.class),
                        row.getString("display_name"),
                        row.getString("owner_email")
                ),
                policy.workspaceName(), module, staleDays
        );

        for (ReminderCandidate candidate : candidates) {
            jdbc.update(
                    "INSERT INTO follow_up_reminder_state (workspace_id, reminder_type, record_id) " +
                            "VALUES (?, ?, ?) ON CONFLICT (workspace_id, reminder_type, record_id) DO NOTHING",
                    policy.workspaceId(), reminderType, candidate.id()
            );
            ReminderState state = jdbc.query(
                    "SELECT last_reminded_at, last_task_id, " +
                            "(last_reminded_at IS NULL OR last_reminded_at <= NOW() - (? * INTERVAL '1 day')) AS due " +
                            "FROM follow_up_reminder_state WHERE workspace_id = ? AND reminder_type = ? AND record_id = ? FOR UPDATE",
                    (row, index) -> new ReminderState(
                            row.getTimestamp("last_reminded_at"),
                            row.getObject("last_task_id", UUID.class),
                            row.getBoolean("due")
                    ),
                    policy.repeatDays(), policy.workspaceId(), reminderType, candidate.id()
            ).stream().findFirst().orElseThrow(() -> new IllegalStateException("Reminder state could not be loaded"));

            if (!state.due()) continue;

            String assignee = resolveAssignee(policy.workspaceId(), candidate.ownerEmail());
            UUID taskId = isTaskOpen(state.lastTaskId(), policy.workspaceName())
                    ? state.lastTaskId()
                    : createFollowUpTask(policy, module, reminderType, candidate, assignee);
            createNotification(policy, module, candidate, assignee, staleDays);
            jdbc.update(
                    "UPDATE follow_up_reminder_state SET last_reminded_at = NOW(), last_task_id = ?, updated_at = NOW() " +
                            "WHERE workspace_id = ? AND reminder_type = ? AND record_id = ?",
                    taskId, policy.workspaceId(), reminderType, candidate.id()
            );
        }

        clearFreshRecords(policy, module, reminderType, staleDays);
    }

    private void clearFreshRecords(ReminderPolicy policy, String module, String reminderType, int staleDays) {
        String closedStatuses = "('converted', 'lost', 'won', 'closed', 'closed won', 'closed lost', 'duplicate')";
        jdbc.update(
                "UPDATE follow_up_reminder_state reminder_state SET last_reminded_at = NULL, updated_at = NOW() " +
                        "WHERE reminder_state.workspace_id = ? AND reminder_state.reminder_type = ? AND reminder_state.last_reminded_at IS NOT NULL " +
                        "AND EXISTS (SELECT 1 FROM crm_records crm WHERE crm.id = reminder_state.record_id " +
                        "AND crm.organization_name = ? AND crm.module = ? " +
                        "AND (GREATEST(crm.updated_at, COALESCE((SELECT MAX(activity.created_at) FROM activities activity " +
                        "WHERE activity.organization_name = crm.organization_name " +
                        "AND activity.entity_type = upper(crm.module) AND activity.entity_id = crm.id), crm.updated_at)) " +
                        "> NOW() - (? * INTERVAL '1 day') OR " +
                        "lower(COALESCE(crm.record_data ->> 'stage', crm.record_data ->> 'status', '')) IN " + closedStatuses + "))",
                policy.workspaceId(), reminderType, policy.workspaceName(), module, staleDays
        );
    }

    private void clearReminderSchedule(UUID workspaceId, String reminderType) {
        jdbc.update(
                "UPDATE follow_up_reminder_state SET last_reminded_at = NULL, updated_at = NOW() " +
                        "WHERE workspace_id = ? AND reminder_type = ? AND last_reminded_at IS NOT NULL",
                workspaceId, reminderType
        );
    }

    private String resolveAssignee(UUID workspaceId, String requestedEmail) {
        List<String> matchingMember = jdbc.query(
                "SELECT users.email FROM workspace_members members JOIN users ON users.id = members.user_id " +
                        "WHERE members.workspace_id = ? AND members.status = 'ACTIVE' AND lower(users.email) = lower(?) " +
                        "ORDER BY members.joined_at LIMIT 1",
                (row, index) -> row.getString("email"),
                workspaceId, requestedEmail == null ? "" : requestedEmail
        );
        if (!matchingMember.isEmpty()) return matchingMember.getFirst();
        List<String> activeMembers = jdbc.query(
                "SELECT users.email FROM workspace_members members JOIN users ON users.id = members.user_id " +
                        "WHERE members.workspace_id = ? AND members.status = 'ACTIVE' ORDER BY members.joined_at LIMIT 1",
                (row, index) -> row.getString("email"),
                workspaceId
        );
        if (activeMembers.isEmpty()) throw new IllegalStateException("Cannot create follow-up reminder without an active workspace member");
        return activeMembers.getFirst();
    }

    private boolean isTaskOpen(UUID taskId, String workspaceName) {
        if (taskId == null) return false;
        List<Boolean> open = jdbc.query(
                "SELECT upper(COALESCE(record_data ->> 'status', 'TODO')) NOT IN ('COMPLETED', 'CANCELLED', 'CLOSED', 'DONE') " +
                        "FROM crm_records WHERE id = ? AND module = 'tasks' AND organization_name = ?",
                (row, index) -> row.getBoolean(1),
                taskId, workspaceName
        );
        return !open.isEmpty() && open.getFirst();
    }

    private UUID createFollowUpTask(
            ReminderPolicy policy,
            String module,
            String reminderType,
            ReminderCandidate candidate,
            String assignee
    ) {
        UUID taskId = UUID.randomUUID();
        String recordName = candidate.displayName() == null || candidate.displayName().isBlank()
                ? (module.equals("leads") ? "lead" : "deal")
                : candidate.displayName();
        Map<String, Object> task = new LinkedHashMap<>();
        task.put("title", module.equals("leads") ? "Follow up with " + recordName : "Follow up on stalled deal: " + recordName);
        task.put("status", "TODO");
        task.put("priority", "HIGH");
        task.put("dueDate", LocalDate.now().toString());
        task.put("owner", assignee);
        task.put("ownerEmail", assignee);
        task.put("assignedTo", assignee);
        task.put("assignedToEmail", assignee);
        task.put("sourceModule", module);
        task.put("sourceRecordId", candidate.id().toString());
        task.put("automationReminderType", reminderType);
        try {
            jdbc.update(
                    "INSERT INTO crm_records (id, module, organization_name, record_data, created_by) " +
                            "VALUES (?, 'tasks', ?, CAST(? AS jsonb), ?)",
                    taskId, policy.workspaceName(), objectMapper.writeValueAsString(task), assignee
            );
        } catch (Exception exception) {
            throw new IllegalStateException("Unable to create follow-up task", exception);
        }
        return taskId;
    }

    private void createNotification(
            ReminderPolicy policy,
            String module,
            ReminderCandidate candidate,
            String assignee,
            int staleDays
    ) {
        UUID userId = jdbc.queryForObject(
                "SELECT id FROM users WHERE lower(email) = lower(?)",
                UUID.class,
                assignee
        );
        String recordName = candidate.displayName() == null || candidate.displayName().isBlank()
                ? (module.equals("leads") ? "Lead" : "Deal")
                : candidate.displayName();
        String title = module.equals("leads") ? "Lead needs follow-up" : "Deal may be stalled";
        String message = recordName + " has not been updated for " + staleDays +
                " days. A high-priority follow-up task is assigned to " + assignee + ".";
        jdbc.update(
                "INSERT INTO notifications (user_id, organization_name, type, title, message, entity_type, entity_id) " +
                        "VALUES (?, ?, 'FOLLOW_UP_REMINDER', ?, ?, ?, ?)",
                userId, policy.workspaceName(), title, message, module, candidate.id()
        );
    }

    private void ensureSettings(UUID workspaceId) {
        jdbc.update(
                "INSERT INTO follow_up_reminder_settings " +
                        "(workspace_id, lead_stale_days, deal_stalled_days, repeat_days) VALUES (?, ?, ?, ?) " +
                        "ON CONFLICT (workspace_id) DO NOTHING",
                workspaceId, DEFAULT_LEAD_STALE_DAYS, DEFAULT_DEAL_STALLED_DAYS, DEFAULT_REPEAT_DAYS
        );
    }

    private Map<String, Object> readSettings(UUID workspaceId) {
        return querySettings(workspaceId).stream().findFirst()
                .orElseThrow(() -> new IllegalStateException("Follow-up reminder settings were not initialized"));
    }

    private List<Map<String, Object>> querySettings(UUID workspaceId) {
        return jdbc.query(
                "SELECT lead_enabled, lead_stale_days, deal_enabled, deal_stalled_days, repeat_days " +
                        "FROM follow_up_reminder_settings WHERE workspace_id = ?",
                (row, index) -> {
                    Map<String, Object> result = new LinkedHashMap<>();
                    result.put("leadEnabled", row.getBoolean("lead_enabled"));
                    result.put("leadStaleDays", row.getInt("lead_stale_days"));
                    result.put("dealEnabled", row.getBoolean("deal_enabled"));
                    result.put("dealStalledDays", row.getInt("deal_stalled_days"));
                    result.put("repeatDays", row.getInt("repeat_days"));
                    return result;
                },
                workspaceId
        );
    }

    private boolean requireBoolean(Object value, String label) {
        if (value instanceof Boolean enabled) return enabled;
        throw new IllegalArgumentException(label + " setting must be true or false");
    }

    private record ReminderPolicy(
            UUID workspaceId,
            String workspaceName,
            boolean leadEnabled,
            int leadStaleDays,
            boolean dealEnabled,
            int dealStalledDays,
            int repeatDays
    ) {}

    private record ReminderCandidate(UUID id, String displayName, String ownerEmail) {}

    private record ReminderState(Timestamp lastRemindedAt, UUID lastTaskId, boolean due) {}
}
