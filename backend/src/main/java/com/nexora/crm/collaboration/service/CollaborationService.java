package com.nexora.crm.collaboration.service;

import com.nexora.crm.common.exception.ResourceNotFoundException;
import com.nexora.crm.auth.service.RbacService;
import com.nexora.crm.workspace.service.WorkspaceService;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Service
@RequiredArgsConstructor
public class CollaborationService {

    private final JdbcTemplate jdbc;
    private final WorkspaceService workspaceService;
    private final RbacService rbacService;
    private static final Pattern EMAIL_MENTION = Pattern.compile("@([A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,})");

    @Transactional(readOnly = true)
    public List<Map<String, Object>> comments(String email, String entityType, UUID entityId) {
        requireVisibleRecord(email, entityType, entityId);
        UUID workspaceId = workspaceService.workspaceIdFor(email);
        return jdbc.query(
                "SELECT c.id, c.author_email, c.body, c.parent_id, c.created_at, c.updated_at " +
                        "FROM record_comments c WHERE c.workspace_id = ? AND c.entity_type = ? AND c.entity_id = ? " +
                        "ORDER BY c.created_at",
                (row, index) -> {
                    Map<String, Object> result = new LinkedHashMap<>();
                    result.put("id", row.getObject("id"));
                    result.put("authorEmail", row.getString("author_email"));
                    result.put("body", row.getString("body"));
                    result.put("parentId", row.getObject("parent_id"));
                    result.put("createdAt", row.getTimestamp("created_at").toInstant());
                    result.put("updatedAt", row.getTimestamp("updated_at").toInstant());
                    return result;
                },
                workspaceId, entityType, entityId
        );
    }

    @Transactional
    public Map<String, Object> createComment(String email, String entityType, UUID entityId, Map<String, Object> payload) {
        requireVisibleRecord(email, entityType, entityId);
        UUID workspaceId = workspaceService.workspaceIdFor(email);
        String body = String.valueOf(payload.getOrDefault("body", "")).trim();
        if (body.isBlank()) throw new IllegalArgumentException("Comment is required");
        UUID id = UUID.randomUUID();
        UUID parentId = payload.get("parentId") == null || String.valueOf(payload.get("parentId")).isBlank()
                ? null : UUID.fromString(String.valueOf(payload.get("parentId")));
        jdbc.update(
                "INSERT INTO record_comments (id, workspace_id, entity_type, entity_id, author_email, body, parent_id) " +
                        "VALUES (?, ?, ?, ?, ?, ?, ?)",
                id, workspaceId, entityType, entityId, email, body, parentId
        );
        createMentions(id, workspaceId, entityType, entityId, body);
        recordAudit(email, "COMMENT_CREATED", entityType, entityId, Map.of("commentId", id));
        return comment(id);
    }

    @Transactional
    public Map<String, Object> updateComment(String email, UUID commentId, String body) {
        UUID workspaceId = workspaceService.workspaceIdFor(email);
        requireCommentPermission(email, workspaceId, commentId, "UPDATE");
        if (body == null || body.trim().isBlank()) throw new IllegalArgumentException("Comment is required");
        int updated = jdbc.update(
                "UPDATE record_comments SET body = ?, updated_at = NOW() WHERE id = ? AND workspace_id = ? AND author_email = ?",
                body.trim(), commentId, workspaceId, email
        );
        if (updated == 0) throw new ResourceNotFoundException("Comment not found");
        recordAudit(email, "COMMENT_UPDATED", "comments", commentId, Map.of("body", body.trim()));
        return comment(commentId);
    }

    @Transactional
    public void deleteComment(String email, UUID commentId) {
        UUID workspaceId = workspaceService.workspaceIdFor(email);
        requireCommentPermission(email, workspaceId, commentId, "DELETE");
        int deleted = jdbc.update(
                "DELETE FROM record_comments WHERE id = ? AND workspace_id = ? AND author_email = ?",
                commentId, workspaceId, email
        );
        if (deleted == 0) throw new ResourceNotFoundException("Comment not found");
    }

    private void requireCommentPermission(String email, UUID workspaceId, UUID commentId, String action) {
        List<CommentTarget> targets = jdbc.query(
                "SELECT entity_type, entity_id FROM record_comments WHERE id = ? AND workspace_id = ? AND author_email = ?",
                (row, index) -> new CommentTarget(row.getString("entity_type"), row.getObject("entity_id", UUID.class)),
                commentId, workspaceId, email
        );
        if (targets.isEmpty()) throw new ResourceNotFoundException("Comment not found");
        CommentTarget target = targets.get(0);
        requireVisibleRecord(email, target.entityType(), target.entityId());
        if (!rbacService.hasPermission(target.entityType(), action)) {
            throw new org.springframework.security.access.AccessDeniedException(
                    "You do not have permission to " + action.toLowerCase() + " this comment");
        }
    }

    private void requireVisibleRecord(String email, String entityType, UUID entityId) {
        String scope = rbacService.dataScope(email);
        List<Integer> records = jdbc.query(
                "SELECT 1 FROM crm_records r JOIN users u ON LOWER(u.email) = LOWER(?) " +
                        "WHERE r.id = ? AND LOWER(r.module) = LOWER(?) " +
                        "AND (? = 'SYSTEM' OR r.organization_name = COALESCE(NULLIF(u.organization_name, ''), 'default')) " +
                        "AND (? <> 'ASSIGNED' OR r.created_by = ? OR r.record_data ->> 'owner' = ? " +
                        "OR r.record_data ->> 'ownerEmail' = ? OR r.record_data ->> 'assignedTo' = ? " +
                        "OR r.record_data ->> 'assignedToEmail' = ?)",
                (row, index) -> row.getInt(1),
                email, entityId, entityType, scope, scope, email, email, email, email, email
        );
        if (records.isEmpty()) throw new ResourceNotFoundException("CRM record not found");
    }

    private record CommentTarget(String entityType, UUID entityId) {}

    @Transactional(readOnly = true)
    public List<Map<String, Object>> audit(String email, String entityType, UUID entityId) {
        if (entityId == null) {
            if ("ASSIGNED".equals(rbacService.dataScope(email))) {
                throw new org.springframework.security.access.AccessDeniedException(
                        "A record ID is required to view assigned-record audit history");
            }
        } else {
            requireVisibleRecord(email, entityType, entityId);
        }
        UUID workspaceId = workspaceService.workspaceIdFor(email);
        return jdbc.query(
                "SELECT id, actor_email, action, entity_type, entity_id, changes, created_at " +
                        "FROM audit_logs WHERE workspace_id = ? AND entity_type = ? " +
                        "AND (? IS NULL OR entity_id = ?) ORDER BY created_at DESC",
                (row, index) -> {
                    Map<String, Object> result = new LinkedHashMap<>();
                    result.put("id", row.getObject("id"));
                    result.put("actorEmail", row.getString("actor_email"));
                    result.put("action", row.getString("action"));
                    result.put("entityType", row.getString("entity_type"));
                    result.put("entityId", row.getObject("entity_id"));
                    result.put("changes", row.getString("changes"));
                    result.put("createdAt", row.getTimestamp("created_at").toInstant());
                    return result;
                },
                workspaceId, entityType, entityId, entityId
        );
    }

    @Transactional
    public void recordAudit(String email, String action, String entityType, UUID entityId, Map<String, Object> changes) {
        UUID workspaceId = workspaceService.workspaceIdFor(email);
        jdbc.update(
                "INSERT INTO audit_logs (workspace_id, actor_email, action, entity_type, entity_id, changes) " +
                        "VALUES (?, ?, ?, ?, ?, CAST(? AS jsonb))",
                workspaceId, email, action, entityType, entityId, json(changes)
        );
    }

    private void createMentions(UUID commentId, UUID workspaceId, String entityType, UUID entityId, String body) {
        Matcher matcher = EMAIL_MENTION.matcher(body);
        while (matcher.find()) {
            String mentionedEmail = matcher.group(1).toLowerCase();
            List<UUID> users = jdbc.query(
                    "SELECT u.id FROM users u JOIN workspace_members wm ON wm.user_id = u.id " +
                            "WHERE wm.workspace_id = ? AND LOWER(u.email) = ? AND wm.status = 'ACTIVE'",
                    (row, index) -> row.getObject("id", UUID.class),
                    workspaceId, mentionedEmail
            );
            if (users.isEmpty()) continue;
            jdbc.update("INSERT INTO record_mentions (comment_id, mentioned_email) VALUES (?, ?)", commentId, mentionedEmail);
            jdbc.update(
                    "INSERT INTO notifications (user_id, organization_name, type, title, message, entity_type, entity_id) " +
                            "VALUES (?, (SELECT name FROM workspaces WHERE id = ?), 'MENTION', 'You were mentioned', ?, ?, ?)",
                    users.get(0), workspaceId, "A teammate mentioned you in a comment.", entityType, entityId
            );
        }
    }

    private Map<String, Object> comment(UUID id) {
        return jdbc.queryForObject(
                "SELECT id, author_email, body, parent_id, created_at, updated_at FROM record_comments WHERE id = ?",
                (row, index) -> {
                    Map<String, Object> result = new LinkedHashMap<>();
                    result.put("id", row.getObject("id"));
                    result.put("authorEmail", row.getString("author_email"));
                    result.put("body", row.getString("body"));
                    result.put("parentId", row.getObject("parent_id"));
                    result.put("createdAt", row.getTimestamp("created_at").toInstant());
                    result.put("updatedAt", row.getTimestamp("updated_at").toInstant());
                    return result;
                },
                id
        );
    }

    private String json(Map<String, Object> value) {
        try {
            return new com.fasterxml.jackson.databind.ObjectMapper().writeValueAsString(value);
        } catch (Exception exception) {
            throw new IllegalStateException("Unable to serialize audit changes", exception);
        }
    }
}
