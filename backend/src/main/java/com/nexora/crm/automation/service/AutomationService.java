package com.nexora.crm.automation.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.nexora.crm.common.exception.ResourceNotFoundException;
import com.nexora.crm.workspace.service.WorkspaceService;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class AutomationService {

    private final JdbcTemplate jdbc;
    private final WorkspaceService workspaceService;
    private final ObjectMapper objectMapper;

    @Transactional(readOnly = true)
    public List<Map<String, Object>> rules(String email) {
        UUID workspaceId = workspaceService.workspaceIdFor(email);
        return jdbc.query(
                "SELECT id, name, enabled, trigger_type, module, conditions, actions, created_by, created_at, updated_at " +
                        "FROM workflow_rules WHERE workspace_id = ? ORDER BY created_at DESC",
                (row, index) -> {
                    Map<String, Object> result = new LinkedHashMap<>();
                    result.put("id", row.getObject("id"));
                    result.put("name", row.getString("name"));
                    result.put("enabled", row.getBoolean("enabled"));
                    result.put("trigger", row.getString("trigger_type"));
                    result.put("module", row.getString("module"));
                    result.put("conditions", readJson(row.getString("conditions")));
                    result.put("actions", readJson(row.getString("actions")));
                    result.put("createdBy", row.getString("created_by"));
                    result.put("createdAt", row.getTimestamp("created_at").toInstant());
                    result.put("updatedAt", row.getTimestamp("updated_at").toInstant());
                    return result;
                },
                workspaceId
        );
    }

    @Transactional
    public Map<String, Object> createRule(String email, Map<String, Object> payload) {
        UUID workspaceId = workspaceService.workspaceIdFor(email);
        String name = text(payload.get("name"));
        String trigger = text(payload.get("trigger"));
        String module = text(payload.get("module"));
        if (name.isBlank() || trigger.isBlank()) {
            throw new IllegalArgumentException("Rule name and trigger are required");
        }
        UUID id = UUID.randomUUID();
        jdbc.update(
                "INSERT INTO workflow_rules (id, workspace_id, name, enabled, trigger_type, module, conditions, actions, created_by) " +
                        "VALUES (?, ?, ?, ?, ?, ?, CAST(? AS jsonb), CAST(? AS jsonb), ?)",
                id, workspaceId, name, Boolean.TRUE.equals(payload.get("enabled")),
                trigger, module.isBlank() ? null : module,
                json(payload.get("conditions")), json(payload.get("actions")), email
        );
        return rule(id);
    }

    @Transactional
    public Map<String, Object> updateRule(String email, UUID id, Map<String, Object> payload) {
        UUID workspaceId = workspaceService.workspaceIdFor(email);
        int updated = jdbc.update(
                "UPDATE workflow_rules SET name = COALESCE(?, name), enabled = COALESCE(?, enabled), " +
                        "trigger_type = COALESCE(?, trigger_type), module = COALESCE(?, module), " +
                        "conditions = COALESCE(CAST(? AS jsonb), conditions), actions = COALESCE(CAST(? AS jsonb), actions), updated_at = NOW() " +
                        "WHERE id = ? AND workspace_id = ?",
                blankToNull(payload.get("name")),
                payload.get("enabled"),
                blankToNull(payload.get("trigger")),
                blankToNull(payload.get("module")),
                payload.containsKey("conditions") ? json(payload.get("conditions")) : null,
                payload.containsKey("actions") ? json(payload.get("actions")) : null,
                id, workspaceId
        );
        if (updated == 0) throw new ResourceNotFoundException("Workflow rule not found");
        return rule(id);
    }

    @Transactional
    public void deleteRule(String email, UUID id) {
        UUID workspaceId = workspaceService.workspaceIdFor(email);
        int deleted = jdbc.update("DELETE FROM workflow_rules WHERE id = ? AND workspace_id = ?", id, workspaceId);
        if (deleted == 0) throw new ResourceNotFoundException("Workflow rule not found");
    }

    @Transactional
    public void handleRecordEvent(String email, String module, UUID recordId, String trigger, Map<String, Object> data) {
        UUID workspaceId = workspaceService.workspaceIdFor(email);
        List<RuleRow> matchingRules = jdbc.query(
                "SELECT id, conditions, actions FROM workflow_rules WHERE workspace_id = ? AND enabled = TRUE " +
                        "AND trigger_type = ? AND (module IS NULL OR module = ?)",
                (row, index) -> new RuleRow(
                        row.getObject("id", UUID.class),
                        readJson(row.getString("conditions")),
                        readJson(row.getString("actions"))
                ),
                workspaceId, trigger, module
        );
        for (RuleRow rule : matchingRules) {
            if (conditionsMatch(rule.conditions(), data)) {
                executeActions(workspaceId, email, module, recordId, rule.actions());
                recordRun(workspaceId, rule.id(), trigger, module, recordId, "SUCCESS", Map.of("actions", rule.actions().size()));
            }
        }
    }

    @Transactional
    public Map<String, Object> runRule(String email, UUID ruleId, UUID recordId) {
        UUID workspaceId = workspaceService.workspaceIdFor(email);
        RuleRow rule = jdbc.query(
                "SELECT id, conditions, actions, trigger_type, module FROM workflow_rules WHERE id = ? AND workspace_id = ?",
                (row, index) -> new RuleRow(
                        row.getObject("id", UUID.class),
                        readJson(row.getString("conditions")),
                        readJson(row.getString("actions"))
                ),
                ruleId, workspaceId
        ).stream().findFirst().orElseThrow(() -> new ResourceNotFoundException("Workflow rule not found"));
        Map<String, Object> record = jdbc.queryForObject(
                "SELECT module, record_data FROM crm_records WHERE id = ? AND organization_name = " +
                        "(SELECT name FROM workspaces WHERE id = ?)",
                (row, index) -> Map.of(
                        "module", row.getString("module"),
                        "data", readJson(row.getString("record_data"))
                ),
                recordId, workspaceId
        );
        executeActions(workspaceId, email, (String) record.get("module"), recordId, rule.actions());
        recordRun(workspaceId, rule.id(), "MANUAL", (String) record.get("module"), recordId, "SUCCESS", Map.of("actions", rule.actions().size()));
        return Map.of("status", "SUCCESS", "actions", rule.actions().size());
    }

    private void executeActions(UUID workspaceId, String actorEmail, String module, UUID recordId, List<Map<String, Object>> actions) {
        for (Map<String, Object> action : actions) {
            String type = text(action.get("type")).toUpperCase(Locale.ROOT);
            switch (type) {
                case "SET_FIELD" -> setField(workspaceId, recordId, text(action.get("field")), action.get("value"));
                case "ASSIGN_OWNER" -> setField(workspaceId, recordId, "owner", action.get("value"));
                case "LEAD_SCORE" -> setField(workspaceId, recordId, "score", action.get("value"));
                case "CREATE_TASK" -> createTask(workspaceId, actorEmail, recordId, action);
                case "NOTIFY" -> notify(workspaceId, action, recordId, module);
                default -> throw new IllegalArgumentException("Unsupported automation action: " + type);
            }
        }
    }

    private void setField(UUID workspaceId, UUID recordId, String field, Object value) {
        if (field.isBlank()) throw new IllegalArgumentException("Automation field is required");
        jdbc.update(
                "UPDATE crm_records SET record_data = jsonb_set(record_data, ARRAY[?], to_jsonb(CAST(? AS text)), TRUE), updated_at = NOW() " +
                        "WHERE id = ? AND organization_name = (SELECT name FROM workspaces WHERE id = ?)",
                field, String.valueOf(value), recordId, workspaceId
        );
    }

    private void createTask(UUID workspaceId, String actorEmail, UUID sourceId, Map<String, Object> action) {
        UUID taskId = UUID.randomUUID();
        Map<String, Object> data = new LinkedHashMap<>();
        data.put("title", text(action.get("title")));
        data.put("status", text(action.get("status")).isBlank() ? "TODO" : text(action.get("status")));
        data.put("priority", text(action.get("priority")).isBlank() ? "MEDIUM" : text(action.get("priority")));
        data.put("dueDate", text(action.get("dueDate")));
        data.put("owner", text(action.get("owner")));
        data.put("sourceRecordId", sourceId);
        String organizationName = jdbc.queryForObject(
                "SELECT name FROM workspaces WHERE id = ?", String.class, workspaceId
        );
        jdbc.update(
                "INSERT INTO crm_records (id, module, organization_name, record_data, created_by) " +
                        "VALUES (?, 'tasks', ?, CAST(? AS jsonb), ?)",
                taskId, organizationName, json(data), actorEmail
        );
    }

    private void notify(UUID workspaceId, Map<String, Object> action, UUID recordId, String module) {
        String targetEmail = text(action.get("email"));
        UUID userId = targetEmail.isBlank()
                ? jdbc.queryForObject(
                        "SELECT user_id FROM workspace_members WHERE workspace_id = ? AND status = 'ACTIVE' ORDER BY joined_at LIMIT 1",
                        UUID.class, workspaceId)
                : jdbc.queryForObject("SELECT id FROM users WHERE email = ?", UUID.class, targetEmail);
        jdbc.update(
                "INSERT INTO notifications (user_id, organization_name, type, title, message, entity_type, entity_id) " +
                        "VALUES (?, (SELECT name FROM workspaces WHERE id = ?), 'AUTOMATION', ?, ?, ?, ?)",
                userId, workspaceId, text(action.get("title")), text(action.get("message")), module, recordId
        );
    }

    private boolean conditionsMatch(List<Map<String, Object>> conditions, Map<String, Object> data) {
        if (conditions == null || conditions.isEmpty()) return true;
        for (Map<String, Object> condition : conditions) {
            String field = text(condition.get("field"));
            String operator = text(condition.get("operator")).toLowerCase(Locale.ROOT);
            Object actual = data.get(field);
            Object expected = condition.get("value");
            boolean match = switch (operator) {
                case "contains" -> actual != null && String.valueOf(actual).toLowerCase(Locale.ROOT).contains(String.valueOf(expected).toLowerCase(Locale.ROOT));
                case "gt" -> numeric(actual) > numeric(expected);
                case "lt" -> numeric(actual) < numeric(expected);
                case "in" -> expected instanceof List<?> values && values.contains(actual);
                default -> String.valueOf(actual).equals(String.valueOf(expected));
            };
            if (!match) return false;
        }
        return true;
    }

    private void recordRun(UUID workspaceId, UUID ruleId, String trigger, String module, UUID recordId, String status, Map<String, Object> result) {
        jdbc.update(
                "INSERT INTO automation_runs (workspace_id, rule_id, trigger_type, entity_type, entity_id, status, result) " +
                        "VALUES (?, ?, ?, ?, ?, ?, CAST(? AS jsonb))",
                workspaceId, ruleId, trigger, module, recordId, status, json(result)
        );
    }

    private Map<String, Object> rule(UUID id) {
        return jdbc.queryForObject(
                "SELECT id, name, enabled, trigger_type, module, conditions, actions, created_by, created_at, updated_at " +
                        "FROM workflow_rules WHERE id = ?",
                (row, index) -> {
                    Map<String, Object> result = new LinkedHashMap<>();
                    result.put("id", row.getObject("id"));
                    result.put("name", row.getString("name"));
                    result.put("enabled", row.getBoolean("enabled"));
                    result.put("trigger", row.getString("trigger_type"));
                    result.put("module", row.getString("module"));
                    result.put("conditions", readJson(row.getString("conditions")));
                    result.put("actions", readJson(row.getString("actions")));
                    result.put("createdBy", row.getString("created_by"));
                    result.put("createdAt", row.getTimestamp("created_at").toInstant());
                    result.put("updatedAt", row.getTimestamp("updated_at").toInstant());
                    return result;
                },
                id
        );
    }

    private Object readJson(String json) {
        if (json == null || json.isBlank()) return Map.of();
        try {
            return objectMapper.readValue(json, Object.class);
        } catch (Exception exception) {
            throw new IllegalStateException("Invalid workflow JSON", exception);
        }
    }

    private String json(Object value) {
        try {
            return objectMapper.writeValueAsString(value == null ? Map.of() : value);
        } catch (Exception exception) {
            throw new IllegalStateException("Unable to serialize workflow", exception);
        }
    }

    private String text(Object value) {
        return value == null ? "" : String.valueOf(value).trim();
    }

    private String blankToNull(Object value) {
        String text = text(value);
        return text.isBlank() ? null : text;
    }

    private double numeric(Object value) {
        try {
            return Double.parseDouble(String.valueOf(value));
        } catch (Exception exception) {
            return Double.NaN;
        }
    }

    private record RuleRow(UUID id, List<Map<String, Object>> conditions, List<Map<String, Object>> actions) {
        RuleRow(UUID id, Object conditions, Object actions) {
            this(id, castList(conditions), castList(actions));
        }

        private static List<Map<String, Object>> castList(Object value) {
            if (value instanceof List<?> list) {
                return list.stream().map(item -> (Map<String, Object>) item).toList();
            }
            return List.of();
        }
    }
}
