package com.nexora.crm.workspace.service;

import com.nexora.crm.auth.model.User;
import com.nexora.crm.auth.model.Role;
import com.nexora.crm.auth.repository.UserRepository;
import com.nexora.crm.auth.repository.RoleRepository;
import com.nexora.crm.auth.service.RbacService;
import com.nexora.crm.common.exception.ResourceNotFoundException;
import com.nexora.crm.documents.service.DocumentService;
import com.nexora.crm.engagement.service.EmailService;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Instant;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class WorkspaceService {

    private final JdbcTemplate jdbc;
    private final UserRepository users;
    private final EmailService emailService;
    private final DocumentService documentService;
    private final RoleRepository roles;
    private final RbacService rbacService;

    @Value("${app.frontend-url:http://localhost:5173}")
    private String frontendUrl;

    @Transactional
    public UUID createWorkspace(String name, String ownerEmail) {
        validateWorkspaceName(name);
        ensureWorkspaceNameAvailable(name, null);
        UUID workspaceId = UUID.randomUUID();
        jdbc.update(
                "INSERT INTO workspaces (id, name, owner_email) VALUES (?, ?, ?)",
                workspaceId, name.trim(), ownerEmail
        );
        return workspaceId;
    }

    @Transactional
    public Map<String, Object> createWorkspaceFor(String email, String name) {
        validateWorkspaceName(name);
        User user = users.findByEmail(email).orElseThrow(() -> new ResourceNotFoundException("User not found"));
        UUID workspaceId = createWorkspace(name, email);
        addMembership(workspaceId, user.getId(), "ADMIN", email);

        Role ownerRole = roles.findByName("ADMIN").orElseThrow(() ->
                new IllegalArgumentException("Workspace owner role does not exist"));
        user.setWorkspaceId(workspaceId);
        user.setOrganizationName(name.trim());
        setActiveWorkspaceRole(user, ownerRole);
        users.saveAndFlush(user);
        return workspace(workspaceId);
    }

    @Transactional
    public void addMembership(UUID workspaceId, UUID userId, String roleName, String invitedBy) {
        validateRole(roleName);
        jdbc.update(
                "INSERT INTO workspace_members (workspace_id, user_id, role_name, status, invited_by) " +
                        "VALUES (?, ?, ?, 'ACTIVE', ?) " +
                        "ON CONFLICT (workspace_id, user_id) DO UPDATE SET role_name = EXCLUDED.role_name, status = 'ACTIVE', updated_at = NOW()",
                workspaceId, userId, roleName, invitedBy
        );
        Role role = roles.findByName(roleName).orElseThrow(() ->
                new IllegalArgumentException("Role does not exist"));
        User member = users.findById(userId).orElseThrow(() -> new ResourceNotFoundException("User not found"));
        if (workspaceId.equals(member.getWorkspaceId())) {
            setActiveWorkspaceRole(member, role);
            users.saveAndFlush(member);
        }
    }

    @Transactional(readOnly = true)
    public Map<String, Object> currentWorkspace(String email) {
        return workspace(workspaceIdFor(email));
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> workspacesFor(String email) {
        User user = users.findByEmail(email).orElseThrow(() -> new ResourceNotFoundException("User not found"));
        return jdbc.query(
                        "SELECT w.id, w.name, w.owner_email, w.created_at, w.onboarding_completed, wm.role_name " +
                                "FROM workspace_members wm JOIN workspaces w ON w.id = wm.workspace_id " +
                                "WHERE wm.user_id = ? AND wm.status = 'ACTIVE' ORDER BY w.created_at, w.name",
                        (row, index) -> {
                            Map<String, Object> result = new LinkedHashMap<>();
                            UUID workspaceId = row.getObject("id", UUID.class);
                            result.put("id", workspaceId);
                            result.put("name", row.getString("name"));
                            result.put("ownerEmail", row.getString("owner_email"));
                            result.put("createdAt", row.getTimestamp("created_at").toInstant());
                            result.put("onboardingCompleted", row.getBoolean("onboarding_completed"));
                            result.put("role", row.getString("role_name"));
                            result.put("isOwner", email.equalsIgnoreCase(row.getString("owner_email")));
                            result.put("isCurrent", workspaceId.equals(user.getWorkspaceId()));
                            return result;
                        },
                        user.getId()
        );
    }

    @Transactional
    public Map<String, Object> switchWorkspace(String email, UUID workspaceId) {
        User user = users.findByEmail(email).orElseThrow(() -> new ResourceNotFoundException("User not found"));
        List<String> memberships = jdbc.query(
                        "SELECT role_name FROM workspace_members WHERE workspace_id = ? AND user_id = ? AND status = 'ACTIVE'",
                        (row, index) -> row.getString("role_name"),
                        workspaceId,
                        user.getId()
        );
        if (memberships.isEmpty()) {
            throw new AccessDeniedException("You are not an active member of this workspace");
        }
        Role role = roles.findByName(memberships.get(0)).orElseThrow(() ->
                        new IllegalArgumentException("Workspace member role does not exist"));
        Map<String, Object> selectedWorkspace = workspace(workspaceId);
        user.setWorkspaceId(workspaceId);
        user.setOrganizationName((String) selectedWorkspace.get("name"));
        setActiveWorkspaceRole(user, role);
        users.saveAndFlush(user);
        return selectedWorkspace;
    }

    @Transactional
    public Map<String, Object> deleteWorkspace(String email, UUID workspaceId) {
        List<Map<String, Object>> workspaces = jdbc.query(
                "SELECT id, name, owner_email FROM workspaces WHERE id = ? FOR UPDATE",
                (row, index) -> {
                    Map<String, Object> result = new LinkedHashMap<>();
                    result.put("id", row.getObject("id", UUID.class));
                    result.put("name", row.getString("name"));
                    result.put("ownerEmail", row.getString("owner_email"));
                    return result;
                },
                workspaceId
        );
        if (workspaces.isEmpty()) throw new ResourceNotFoundException("Teamspace not found");
        Map<String, Object> workspace = workspaces.get(0);
        if (!email.equalsIgnoreCase((String) workspace.get("ownerEmail"))) {
            throw new AccessDeniedException("Only the teamspace owner can delete it");
        }

        String workspaceName = (String) workspace.get("name");
        Integer matchingNames = jdbc.queryForObject(
                "SELECT COUNT(*) FROM workspaces WHERE LOWER(name) = LOWER(?)",
                Integer.class,
                workspaceName
        );
        if (matchingNames == null || matchingNames > 1) {
            throw new IllegalStateException("This teamspace shares its name with another teamspace, so its data cannot be safely deleted.");
        }

        List<UUID> activeUsers = jdbc.queryForList(
                "SELECT id FROM users WHERE workspace_id = ? FOR UPDATE",
                UUID.class,
                workspaceId
        );
        Map<UUID, Map<String, Object>> replacementWorkspaces = new LinkedHashMap<>();
        for (UUID userId : activeUsers) {
            List<Map<String, Object>> alternatives = jdbc.queryForList(
                    "SELECT wm.workspace_id, wm.role_name, w.name AS workspace_name " +
                            "FROM workspace_members wm JOIN workspaces w ON w.id = wm.workspace_id " +
                            "WHERE wm.user_id = ? AND wm.status = 'ACTIVE' AND wm.workspace_id <> ? " +
                            "ORDER BY wm.joined_at LIMIT 1",
                    userId,
                    workspaceId
            );
            if (alternatives.isEmpty()) {
                throw new IllegalStateException("Every member must have another active teamspace before this one can be deleted.");
            }
            replacementWorkspaces.put(userId, alternatives.get(0));
        }

        for (Map.Entry<UUID, Map<String, Object>> entry : replacementWorkspaces.entrySet()) {
            User member = users.findById(entry.getKey())
                    .orElseThrow(() -> new ResourceNotFoundException("Teamspace member not found"));
            Map<String, Object> replacement = entry.getValue();
            Role role = roles.findByName((String) replacement.get("role_name")).orElseThrow(() ->
                    new IllegalArgumentException("Teamspace member role does not exist"));
            member.setWorkspaceId((UUID) replacement.get("workspace_id"));
            member.setOrganizationName((String) replacement.get("workspace_name"));
            setActiveWorkspaceRole(member, role);
            users.saveAndFlush(member);
        }

        documentService.permanentlyDeleteWorkspaceDocuments(workspaceName);
        for (String table : List.of("crm_records", "activities", "notifications", "email_messages",
                "email_templates", "import_jobs")) {
            jdbc.update("DELETE FROM " + table + " WHERE organization_name = ?", workspaceName);
        }
        int deletedFolders;
        do {
            deletedFolders = jdbc.update(
                    "DELETE FROM document_folders folder WHERE folder.organization_name = ? " +
                            "AND NOT EXISTS (SELECT 1 FROM document_folders child WHERE child.parent_id = folder.id)",
                    workspaceName
            );
        } while (deletedFolders > 0);
        Integer remainingFolders = jdbc.queryForObject(
                "SELECT COUNT(*) FROM document_folders WHERE organization_name = ?",
                Integer.class,
                workspaceName
        );
        if (remainingFolders != null && remainingFolders > 0) {
            throw new IllegalStateException("Some teamspace folders could not be safely removed.");
        }

        jdbc.update("DELETE FROM workspaces WHERE id = ?", workspaceId);
        return currentWorkspace(email);
    }

    @Transactional(readOnly = true)
    public UUID workspaceIdFor(String email) {
        User user = users.findByEmail(email).orElseThrow(() -> new ResourceNotFoundException("User not found"));
        if (user.getWorkspaceId() == null) {
            throw new IllegalStateException("Workspace is not configured for this account");
        }
        Integer membershipCount = jdbc.queryForObject(
                "SELECT COUNT(*) FROM workspace_members WHERE workspace_id = ? AND user_id = ? AND status = 'ACTIVE'",
                Integer.class,
                user.getWorkspaceId(),
                user.getId()
        );
        if (membershipCount == null || membershipCount == 0) {
            throw new AccessDeniedException("You are not an active member of this workspace");
        }
        return user.getWorkspaceId();
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> members(String email) {
        UUID workspaceId = workspaceIdFor(email);
        return jdbc.query(
                "SELECT wm.id, wm.role_name, wm.status, wm.joined_at, u.id AS user_id, u.user_number, u.first_name, u.last_name, u.email " +
                        "FROM workspace_members wm JOIN users u ON u.id = wm.user_id " +
                        "WHERE wm.workspace_id = ? ORDER BY wm.joined_at",
                (row, index) -> {
                    Map<String, Object> result = new LinkedHashMap<>();
                    result.put("id", row.getObject("id"));
                    result.put("userId", row.getObject("user_id"));
                    result.put("userNumber", row.getLong("user_number"));
                    result.put("firstName", row.getString("first_name"));
                    result.put("lastName", row.getString("last_name"));
                    result.put("email", row.getString("email"));
                    result.put("role", row.getString("role_name"));
                    result.put("status", row.getString("status"));
                    result.put("joinedAt", row.getTimestamp("joined_at").toInstant());
                    return result;
                },
                workspaceId
        );
    }

    @Transactional
    public Map<String, Object> invite(String email, String roleName, String inviter) {
        UUID workspaceId = workspaceIdFor(inviter);
        validateRole(roleName);
        requireSuperAdminToAssignRole(roleName);
        String normalizedEmail = email.trim().toLowerCase();
        if (normalizedEmail.isBlank()) throw new IllegalArgumentException("Email is required");
        User existingUser = users.findByEmail(normalizedEmail).orElse(null);
        if (existingUser != null) {
            addMembership(workspaceId, existingUser.getId(), roleName, inviter);
            Map<String, Object> result = new LinkedHashMap<>();
            result.put("id", existingUser.getId());
            result.put("email", normalizedEmail);
            result.put("role", roleName);
            result.put("emailSent", false);
            result.put("addedExistingUser", true);
            result.put("warning", "This account already existed, so it was added to the workspace directly.");
            return result;
        }

        UUID id = UUID.randomUUID();
        String rawToken = UUID.randomUUID().toString() + UUID.randomUUID();
        String tokenHash = hash(rawToken);
        jdbc.update(
                "INSERT INTO workspace_invitations (id, workspace_id, email, role_name, token_hash, invited_by, expires_at) " +
                        "VALUES (?, ?, ?, ?, ?, ?, NOW() + INTERVAL '7 days')",
                id, workspaceId, normalizedEmail, roleName, tokenHash, inviter
        );
        String invitationUrl = frontendUrl + "/?invitation=" + rawToken;
        boolean emailSent = true;
        String warning = null;
        try {
            emailService.send(inviter, Map.of(
                    "to", normalizedEmail,
                    "subject", "You have been invited to a Nexora CRM workspace",
                    "body", "Join the workspace by opening this link: " + invitationUrl
            ));
        } catch (IllegalStateException exception) {
            emailSent = false;
            warning = exception.getMessage();
        }
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("id", id);
        result.put("email", normalizedEmail);
        result.put("role", roleName);
        result.put("expiresAt", Instant.now().plusSeconds(604800));
        result.put("emailSent", emailSent);
        if (!emailSent) {
            result.put("warning", warning);
            result.put("invitationUrl", invitationUrl);
        }
        return result;
    }

        @Transactional(readOnly = true)
        public List<Map<String, Object>> invitations(String actorEmail) {
            UUID workspaceId = workspaceIdFor(actorEmail);
            return jdbc.query(
                    "SELECT id, email, role_name, expires_at, accepted_at, revoked_at, created_at " +
                            "FROM workspace_invitations WHERE workspace_id = ? ORDER BY created_at DESC",
                    (row, index) -> {
                        Map<String, Object> result = new LinkedHashMap<>();
                        result.put("id", row.getObject("id"));
                        result.put("email", row.getString("email"));
                        result.put("role", row.getString("role_name"));
                        Instant expiresAt = row.getTimestamp("expires_at").toInstant();
                        Instant acceptedAt = row.getTimestamp("accepted_at") == null ? null : row.getTimestamp("accepted_at").toInstant();
                        Instant revokedAt = row.getTimestamp("revoked_at") == null ? null : row.getTimestamp("revoked_at").toInstant();
                        result.put("expiresAt", expiresAt);
                        result.put("acceptedAt", acceptedAt);
                        result.put("revokedAt", revokedAt);
                        result.put("createdAt", row.getTimestamp("created_at").toInstant());
                        result.put("status", revokedAt != null ? "REVOKED"
                                : acceptedAt != null ? "ACCEPTED"
                                : expiresAt.isBefore(Instant.now()) ? "EXPIRED" : "PENDING");
                        return result;
                    },
                    workspaceId
            );
        }

        @Transactional
        public Map<String, Object> resendInvitation(String actorEmail, UUID invitationId) {
            UUID workspaceId = workspaceIdFor(actorEmail);
            Map<String, Object> invitation = jdbc.query(
                    "SELECT email, role_name, accepted_at FROM workspace_invitations " +
                            "WHERE id = ? AND workspace_id = ?",
                    (row, index) -> {
                        Map<String, Object> result = new LinkedHashMap<>();
                        result.put("email", row.getString("email"));
                        result.put("role", row.getString("role_name"));
                        result.put("acceptedAt", row.getTimestamp("accepted_at"));
                        return result;
                    },
                    invitationId, workspaceId
            ).stream().findFirst().orElseThrow(() -> new ResourceNotFoundException("Invitation not found"));
            if (invitation.get("acceptedAt") != null) {
                throw new IllegalArgumentException("Invitation has already been accepted");
            }

            String rawToken = UUID.randomUUID().toString() + UUID.randomUUID();
            jdbc.update(
                    "UPDATE workspace_invitations SET token_hash = ?, expires_at = NOW() + INTERVAL '7 days', " +
                            "revoked_at = NULL, accepted_at = NULL, invited_by = ?, created_at = NOW() WHERE id = ? AND workspace_id = ?",
                    hash(rawToken), actorEmail, invitationId, workspaceId
            );
            String invitationUrl = frontendUrl + "/?invitation=" + rawToken;
            Map<String, Object> result = new LinkedHashMap<>();
            result.put("id", invitationId);
            result.put("email", invitation.get("email"));
            result.put("role", invitation.get("role"));
            result.put("expiresAt", Instant.now().plusSeconds(604800));
            try {
                emailService.send(actorEmail, Map.of(
                        "to", invitation.get("email"),
                        "subject", "Reminder: join your Nexora CRM workspace",
                        "body", "Your invitation is ready. Open this link to join: " + invitationUrl
                ));
                result.put("emailSent", true);
            } catch (IllegalStateException exception) {
                result.put("emailSent", false);
                result.put("warning", exception.getMessage());
                result.put("invitationUrl", invitationUrl);
            }
            return result;
        }

        @Transactional
        public void revokeInvitation(String actorEmail, UUID invitationId) {
            UUID workspaceId = workspaceIdFor(actorEmail);
            int updated = jdbc.update(
                    "UPDATE workspace_invitations SET revoked_at = NOW() " +
                            "WHERE id = ? AND workspace_id = ? AND accepted_at IS NULL AND revoked_at IS NULL",
                    invitationId, workspaceId
            );
            if (updated == 0) {
                throw new ResourceNotFoundException("Pending invitation not found");
            }
        }
    @Transactional(readOnly = true)
    public Map<String, Object> resolveInvitation(String token, String email) {
        if (token == null || token.isBlank()) {
            throw new IllegalArgumentException("Invitation token is required");
        }
        List<Map<String, Object>> invitations = jdbc.query(
                "SELECT wi.workspace_id, wi.role_name, wi.invited_by, wi.expires_at, wi.accepted_at, wi.revoked_at, w.name AS workspace_name " +
                        "FROM workspace_invitations wi JOIN workspaces w ON w.id = wi.workspace_id " +
                        "WHERE wi.token_hash = ? AND LOWER(wi.email) = LOWER(?)",
                (row, index) -> {
                    Map<String, Object> result = new LinkedHashMap<>();
                    result.put("workspaceId", row.getObject("workspace_id"));
                    result.put("role", row.getString("role_name"));
                    result.put("invitedBy", row.getString("invited_by"));
                    result.put("expiresAt", row.getTimestamp("expires_at").toInstant());
                    result.put("acceptedAt", row.getTimestamp("accepted_at") == null ? null : row.getTimestamp("accepted_at").toInstant());
                    result.put("revokedAt", row.getTimestamp("revoked_at") == null ? null : row.getTimestamp("revoked_at").toInstant());
                    result.put("workspaceName", row.getString("workspace_name"));
                    return result;
                },
                hash(token), email
        );
        if (invitations.isEmpty()) throw new IllegalArgumentException("Invitation is invalid");
        Map<String, Object> invitation = invitations.get(0);
        if ("SUPER_ADMIN".equals(invitation.get("role"))
                && !isSuperAdminAccount(String.valueOf(invitation.get("invitedBy")))) {
            throw new IllegalArgumentException("Invitation cannot grant Super Admin access");
        }
        if (invitation.get("acceptedAt") != null) throw new IllegalArgumentException("Invitation has already been used");
        if (invitation.get("revokedAt") != null) throw new IllegalArgumentException("Invitation has been revoked");
        if (((Instant) invitation.get("expiresAt")).isBefore(Instant.now())) {
            throw new IllegalArgumentException("Invitation has expired");
        }
        invitation.remove("invitedBy");
        return invitation;
    }

    @Transactional
    public void acceptInvitation(String token, String email, UUID userId) {
        Map<String, Object> invitation = resolveInvitation(token, email);
        UUID workspaceId = (UUID) invitation.get("workspaceId");
        String role = (String) invitation.get("role");
        addMembership(workspaceId, userId, role, "invitation");
        jdbc.update(
                "UPDATE workspace_invitations SET accepted_at = NOW() WHERE token_hash = ? AND LOWER(email) = LOWER(?)",
                hash(token), email
        );
    }

    @Transactional
    public void updateMemberRole(String actorEmail, UUID memberId, String roleName) {
        UUID workspaceId = workspaceIdFor(actorEmail);
        validateRole(roleName);
        requireSuperAdminToAssignRole(roleName);
        int updated = jdbc.update(
                "UPDATE workspace_members SET role_name = ?, updated_at = NOW() WHERE id = ? AND workspace_id = ?",
                roleName, memberId, workspaceId
        );
        if (updated == 0) throw new ResourceNotFoundException("Workspace member not found");
        UUID userId = jdbc.queryForObject(
                "SELECT user_id FROM workspace_members WHERE id = ? AND workspace_id = ?",
                UUID.class, memberId, workspaceId
        );
        User member = users.findById(userId).orElseThrow(() -> new ResourceNotFoundException("User not found"));
        if (workspaceId.equals(member.getWorkspaceId())) {
            Role role = roles.findByName(roleName).orElseThrow(() ->
                    new IllegalArgumentException("Role does not exist"));
            setActiveWorkspaceRole(member, role);
            users.saveAndFlush(member);
        }
    }

    @Transactional
    public void removeMember(String actorEmail, UUID memberId) {
        UUID workspaceId = workspaceIdFor(actorEmail);
        List<UUID> memberIds = jdbc.query(
                "SELECT user_id FROM workspace_members WHERE id = ? AND workspace_id = ?",
                (row, index) -> row.getObject("user_id", UUID.class),
                memberId,
                workspaceId
        );
        if (memberIds.isEmpty()) throw new ResourceNotFoundException("Workspace member not found");
        UUID userId = memberIds.get(0);
        String memberEmail = users.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"))
                .getEmail();
        String ownerEmail = jdbc.queryForObject(
                "SELECT owner_email FROM workspaces WHERE id = ?",
                String.class,
                workspaceId
        );
        if (memberEmail.equalsIgnoreCase(ownerEmail)) {
            throw new IllegalArgumentException("The workspace owner cannot be removed");
        }
        int updated = jdbc.update(
                "UPDATE workspace_members SET status = 'REMOVED', updated_at = NOW() WHERE id = ? AND workspace_id = ?",
                memberId, workspaceId
        );
        if (updated == 0) throw new ResourceNotFoundException("Workspace member not found");
        User member = users.findById(userId).orElseThrow(() -> new ResourceNotFoundException("User not found"));
        if (workspaceId.equals(member.getWorkspaceId())) {
            List<Map<String, Object>> alternatives = jdbc.query(
                    "SELECT workspace_id, role_name FROM workspace_members " +
                            "WHERE user_id = ? AND status = 'ACTIVE' ORDER BY joined_at LIMIT 1",
                    (row, index) -> {
                        Map<String, Object> result = new LinkedHashMap<>();
                        result.put("workspaceId", row.getObject("workspace_id", UUID.class));
                        result.put("roleName", row.getString("role_name"));
                        return result;
                    },
                    userId
            );
            if (alternatives.isEmpty()) {
                member.setWorkspaceId(null);
                member.setRoles(new HashSet<>(member.getRoles().stream()
                        .filter(role -> "SUPER_ADMIN".equals(role.getName()))
                        .toList()));
            } else {
                Map<String, Object> alternative = alternatives.get(0);
                Role role = roles.findByName((String) alternative.get("roleName")).orElseThrow(() ->
                        new IllegalArgumentException("Workspace member role does not exist"));
                member.setWorkspaceId((UUID) alternative.get("workspaceId"));
                setActiveWorkspaceRole(member, role);
            }
            users.saveAndFlush(member);
        }
    }

    @Transactional
    public void renameWorkspace(String email, String name) {
        validateWorkspaceName(name);
        UUID workspaceId = workspaceIdFor(email);
        ensureWorkspaceNameAvailable(name, workspaceId);
        String oldName = jdbc.queryForObject("SELECT name FROM workspaces WHERE id = ?", String.class, workspaceId);
        int updated = jdbc.update(
                "UPDATE workspaces SET name = ?, updated_at = NOW() WHERE id = ? AND LOWER(owner_email) = LOWER(?)",
                name.trim(),
                workspaceId,
                email
        );
        if (updated == 0) throw new AccessDeniedException("Only the workspace owner can rename this workspace");
        if (!oldName.equals(name.trim())) {
            Integer workspacesWithOldName = jdbc.queryForObject(
                    "SELECT COUNT(*) FROM workspaces WHERE LOWER(name) = LOWER(?)",
                    Integer.class,
                    oldName
            );
            if (workspacesWithOldName != null && workspacesWithOldName > 0) {
                throw new IllegalStateException("This teamspace shares its current name with another teamspace, so its existing data cannot be safely renamed. Contact support.");
            }
            jdbc.update("UPDATE users SET organization_name = ? WHERE workspace_id = ?", name.trim(), workspaceId);
            for (String table : List.of("crm_records", "activities", "notifications", "documents", "document_folders",
                    "email_messages", "email_templates", "import_jobs")) {
                jdbc.update("UPDATE " + table + " SET organization_name = ? WHERE organization_name = ?", name.trim(), oldName);
            }
        }
    }

    private Map<String, Object> workspace(UUID workspaceId) {
        return jdbc.queryForObject(
                "SELECT id, name, owner_email, created_at, onboarding_completed FROM workspaces WHERE id = ?",
                (row, index) -> {
                    Map<String, Object> result = new LinkedHashMap<>();
                    result.put("id", row.getObject("id"));
                    result.put("name", row.getString("name"));
                    result.put("ownerEmail", row.getString("owner_email"));
                    result.put("createdAt", row.getTimestamp("created_at").toInstant());
                    result.put("onboardingCompleted", row.getBoolean("onboarding_completed"));
                    return result;
                },
                workspaceId
        );
    }

    private void validateWorkspaceName(String name) {
        if (name == null || name.isBlank() || name.trim().length() > 120) {
            throw new IllegalArgumentException("Workspace name is required and must be 120 characters or fewer");
        }
    }

    private void ensureWorkspaceNameAvailable(String name, UUID excludedWorkspaceId) {
        Integer matches = excludedWorkspaceId == null
                ? jdbc.queryForObject("SELECT COUNT(*) FROM workspaces WHERE LOWER(name) = LOWER(?)", Integer.class, name.trim())
                : jdbc.queryForObject("SELECT COUNT(*) FROM workspaces WHERE LOWER(name) = LOWER(?) AND id <> ?", Integer.class, name.trim(), excludedWorkspaceId);
        if (matches != null && matches > 0) {
            throw new IllegalArgumentException("A teamspace with this name already exists. Choose a different name.");
        }
    }

    private void setActiveWorkspaceRole(User user, Role workspaceRole) {
        Set<Role> activeRoles = new HashSet<>(user.getRoles().stream()
                .filter(role -> "SUPER_ADMIN".equals(role.getName()))
                .toList());
        activeRoles.add(workspaceRole);
        user.setRoles(activeRoles);
    }

    private void validateRole(String roleName) {
        if (roleName == null || roleName.isBlank()) throw new IllegalArgumentException("Role is required");
        Integer count = jdbc.queryForObject("SELECT COUNT(*) FROM roles WHERE name = ?", Integer.class, roleName);
        if (count == null || count == 0) throw new IllegalArgumentException("Role does not exist");
    }

    private void requireSuperAdminToAssignRole(String roleName) {
        if ("SUPER_ADMIN".equalsIgnoreCase(roleName) && !rbacService.isSuperAdmin()) {
            throw new org.springframework.security.access.AccessDeniedException(
                    "Only a Super Admin can assign the Super Admin role");
        }
    }

    private boolean isSuperAdminAccount(String email) {
        return users.findByEmail(email).map(user -> user.getRoles().stream()
                .anyMatch(role -> "SUPER_ADMIN".equals(role.getName()))).orElse(false);
    }

    private String hash(String value) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] bytes = digest.digest(value.getBytes(StandardCharsets.UTF_8));
            StringBuilder builder = new StringBuilder();
            for (byte b : bytes) builder.append(String.format("%02x", b));
            return builder.toString();
        } catch (NoSuchAlgorithmException exception) {
            throw new IllegalStateException("SHA-256 unavailable", exception);
        }
    }
}
