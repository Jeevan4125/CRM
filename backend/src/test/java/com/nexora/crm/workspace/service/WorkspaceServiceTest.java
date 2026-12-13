package com.nexora.crm.workspace.service;

import com.nexora.crm.auth.model.Role;
import com.nexora.crm.auth.model.User;
import com.nexora.crm.auth.repository.RoleRepository;
import com.nexora.crm.auth.repository.UserRepository;
import com.nexora.crm.auth.service.RbacService;
import com.nexora.crm.documents.service.DocumentService;
import com.nexora.crm.engagement.service.EmailService;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.security.access.AccessDeniedException;
import org.mockito.ArgumentMatchers;

import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class WorkspaceServiceTest {
    @Test
    void adminCannotInviteSuperAdmin() {
        JdbcTemplate jdbc = mock(JdbcTemplate.class);
        UserRepository users = mock(UserRepository.class);
        RbacService rbac = mock(RbacService.class);
        String email = "admin@example.test";
        User admin = User.builder()
                .email(email)
                .workspaceId(UUID.randomUUID())
                .roles(Set.of(Role.builder().name("ADMIN").build()))
                .build();
        when(users.findByEmail(email)).thenReturn(Optional.of(admin));
        when(jdbc.queryForObject("SELECT COUNT(*) FROM roles WHERE name = ?", Integer.class, "SUPER_ADMIN"))
                .thenReturn(1);
        when(rbac.isSuperAdmin()).thenReturn(false);

        WorkspaceService workspaceService = new WorkspaceService(
                jdbc, users, mock(EmailService.class), mock(DocumentService.class), mock(RoleRepository.class), rbac);

        assertThrows(AccessDeniedException.class,
                () -> workspaceService.invite("new-user@example.test", "SUPER_ADMIN", email));
    }

    @Test
    void switchingWorkspaceUsesItsMembershipRoleAndOrganizationName() {
        JdbcTemplate jdbc = mock(JdbcTemplate.class);
        UserRepository users = mock(UserRepository.class);
        RoleRepository roles = mock(RoleRepository.class);
        String email = "member@example.test";
        UUID userId = UUID.randomUUID();
        UUID workspaceId = UUID.randomUUID();
        User member = User.builder()
                .id(userId)
                .email(email)
                .organizationName("Old Teamspace")
                .workspaceId(UUID.randomUUID())
                .roles(Set.of(Role.builder().name("ADMIN").build()))
                .build();
        Role workspaceRole = Role.builder().name("VIEWER").build();
        Map<String, Object> selectedWorkspace = Map.of(
                "id", workspaceId,
                "name", "Customer Success",
                "ownerEmail", "owner@example.test",
                "createdAt", java.time.Instant.parse("2026-01-01T00:00:00Z"),
                "onboardingCompleted", true
        );
        when(users.findByEmail(email)).thenReturn(Optional.of(member));
        when(jdbc.query(
                eq("SELECT role_name FROM workspace_members WHERE workspace_id = ? AND user_id = ? AND status = 'ACTIVE'"),
                ArgumentMatchers.<RowMapper<String>>any(),
                eq(workspaceId),
                eq(userId)
        )).thenReturn(List.of("VIEWER"));
        when(roles.findByName("VIEWER")).thenReturn(Optional.of(workspaceRole));
        when(jdbc.queryForObject(
                eq("SELECT id, name, owner_email, created_at, onboarding_completed FROM workspaces WHERE id = ?"),
                ArgumentMatchers.<RowMapper<Map<String, Object>>>any(),
                eq(workspaceId)
        )).thenReturn(selectedWorkspace);

        WorkspaceService workspaceService = new WorkspaceService(
                jdbc, users, mock(EmailService.class), mock(DocumentService.class), roles, mock(RbacService.class));

        Map<String, Object> result = workspaceService.switchWorkspace(email, workspaceId);

        assertEquals(selectedWorkspace, result);
        assertEquals(workspaceId, member.getWorkspaceId());
        assertEquals("Customer Success", member.getOrganizationName());
        assertEquals(Set.of("VIEWER"), member.getRoles().stream().map(Role::getName).collect(java.util.stream.Collectors.toSet()));
        verify(users).saveAndFlush(member);
    }

    @Test
    void switchingToWorkspaceWithoutActiveMembershipIsRejected() {
        JdbcTemplate jdbc = mock(JdbcTemplate.class);
        UserRepository users = mock(UserRepository.class);
        String email = "member@example.test";
        UUID workspaceId = UUID.randomUUID();
        User member = User.builder().id(UUID.randomUUID()).email(email).build();
        when(users.findByEmail(email)).thenReturn(Optional.of(member));
        when(jdbc.query(
                eq("SELECT role_name FROM workspace_members WHERE workspace_id = ? AND user_id = ? AND status = 'ACTIVE'"),
                ArgumentMatchers.<RowMapper<String>>any(),
                eq(workspaceId),
                eq(member.getId())
        )).thenReturn(List.of());

        WorkspaceService workspaceService = new WorkspaceService(
                jdbc, users, mock(EmailService.class), mock(DocumentService.class), mock(RoleRepository.class), mock(RbacService.class));

        assertThrows(AccessDeniedException.class, () -> workspaceService.switchWorkspace(email, workspaceId));
    }

    @Test
    void deletingWorkspaceRequiresOwner() {
        JdbcTemplate jdbc = mock(JdbcTemplate.class);
        UUID workspaceId = UUID.randomUUID();
        when(jdbc.query(
                eq("SELECT id, name, owner_email FROM workspaces WHERE id = ? FOR UPDATE"),
                ArgumentMatchers.<RowMapper<Map<String, Object>>>any(),
                eq(workspaceId)
        )).thenReturn(List.of(Map.of("id", workspaceId, "name", "Customer Success", "ownerEmail", "owner@example.test")));
        WorkspaceService workspaceService = new WorkspaceService(
                jdbc, mock(UserRepository.class), mock(EmailService.class), mock(DocumentService.class),
                mock(RoleRepository.class), mock(RbacService.class));

        assertThrows(AccessDeniedException.class,
                () -> workspaceService.deleteWorkspace("member@example.test", workspaceId));
    }

    @Test
    void deletingWorkspaceIsRejectedWhenMemberHasNoOtherActiveTeamspace() {
        JdbcTemplate jdbc = mock(JdbcTemplate.class);
        UUID workspaceId = UUID.randomUUID();
        UUID userId = UUID.randomUUID();
        String workspaceName = "Customer Success";
        when(jdbc.query(
                eq("SELECT id, name, owner_email FROM workspaces WHERE id = ? FOR UPDATE"),
                ArgumentMatchers.<RowMapper<Map<String, Object>>>any(),
                eq(workspaceId)
        )).thenReturn(List.of(Map.of("id", workspaceId, "name", workspaceName, "ownerEmail", "owner@example.test")));
        when(jdbc.queryForObject(
                "SELECT COUNT(*) FROM workspaces WHERE LOWER(name) = LOWER(?)",
                Integer.class,
                workspaceName
        )).thenReturn(1);
        when(jdbc.queryForList(
                "SELECT id FROM users WHERE workspace_id = ? FOR UPDATE",
                UUID.class,
                workspaceId
        )).thenReturn(List.of(userId));
        when(jdbc.queryForList(
                "SELECT wm.workspace_id, wm.role_name, w.name AS workspace_name " +
                        "FROM workspace_members wm JOIN workspaces w ON w.id = wm.workspace_id " +
                        "WHERE wm.user_id = ? AND wm.status = 'ACTIVE' AND wm.workspace_id <> ? " +
                        "ORDER BY wm.joined_at LIMIT 1",
                userId,
                workspaceId
        )).thenReturn(List.of());
        WorkspaceService workspaceService = new WorkspaceService(
                jdbc, mock(UserRepository.class), mock(EmailService.class), mock(DocumentService.class),
                mock(RoleRepository.class), mock(RbacService.class));

        assertThrows(IllegalStateException.class,
                () -> workspaceService.deleteWorkspace("owner@example.test", workspaceId));
    }
}
