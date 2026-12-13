package com.nexora.crm.auth.service;

import com.nexora.crm.auth.model.Permission;
import com.nexora.crm.auth.model.Role;
import com.nexora.crm.auth.model.User;
import com.nexora.crm.auth.repository.UserRepository;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;

import java.util.Optional;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class RbacServiceTest {
    private final UserRepository users = mock(UserRepository.class);
    private final RbacService rbac = new RbacService(users);

    @AfterEach
    void clearSecurityContext() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void adminMustHaveExplicitPermission() {
        User admin = userWithRole(Role.builder().name("ADMIN").dataScope("TEAM").permissions(Set.of()).build());
        authenticate(admin);

        assertFalse(rbac.hasPermission("leads", "VIEW"));

        Role configuredRole = Role.builder()
                .name("ADMIN")
                .dataScope("TEAM")
                .permissions(Set.of(Permission.builder().name("LEAD_VIEW").build()))
                .build();
        User configuredAdmin = User.builder().email(admin.getEmail()).roles(Set.of(configuredRole)).build();
        when(users.findByEmail(admin.getEmail())).thenReturn(Optional.of(configuredAdmin));
        assertTrue(rbac.hasPermission("leads", "VIEW"));
    }

    @Test
    void onlySuperAdminReceivesSystemScopeAndPermissionBypass() {
        User admin = userWithRole(Role.builder()
                .name("ADMIN")
                .dataScope("SYSTEM")
                .permissions(Set.of(Permission.builder().name("SECURITY_MANAGE").build()))
                .build());
        authenticate(admin);

        assertEquals("TEAM", rbac.dataScope(admin.getEmail()));
        assertFalse(rbac.hasPermission("security", "MANAGE"));

        User superAdmin = userWithRole(Role.builder().name("SUPER_ADMIN").dataScope("SYSTEM").permissions(Set.of()).build());
        authenticate(superAdmin);

        assertEquals("SYSTEM", rbac.dataScope(superAdmin.getEmail()));
        assertTrue(rbac.hasPermission("security", "MANAGE"));
    }

    @Test
    void assignedUsersCannotViewUnscopedReports() {
        Role role = Role.builder()
                .name("SALES_REP")
                .dataScope("ASSIGNED")
                .permissions(Set.of(Permission.builder().name("REPORT_VIEW").build()))
                .build();
        User employee = userWithRole(role);
        authenticate(employee);

        assertFalse(rbac.hasPermission("reports", "VIEW"));
    }

    @Test
    void assignedReportViewUsersCanViewDashboardWithoutOpeningReports() {
        Role role = Role.builder()
                .name("SALES_REP")
                .dataScope("ASSIGNED")
                .permissions(Set.of(Permission.builder().name("REPORT_VIEW").build()))
                .build();
        User employee = userWithRole(role);
        authenticate(employee);

        assertTrue(rbac.hasDashboardPermission());
        assertFalse(rbac.hasPermission("reports", "VIEW"));
    }

    @Test
    void editPermissionDoesNotGrantCreateOrDelete() {
        Role role = Role.builder()
                .name("SALES_REP")
                .dataScope("ASSIGNED")
                .permissions(Set.of(Permission.builder().name("LEAD_UPDATE").build()))
                .build();
        User employee = userWithRole(role);
        authenticate(employee);

        assertTrue(rbac.hasPermission("leads", "UPDATE"));
        assertFalse(rbac.hasPermission("leads", "CREATE"));
        assertFalse(rbac.hasPermission("leads", "DELETE"));
    }

    private User userWithRole(Role role) {
        User user = User.builder().email(role.getName().toLowerCase() + "@example.test").roles(Set.of(role)).build();
        when(users.findByEmail(user.getEmail())).thenReturn(Optional.of(user));
        return user;
    }

    private void authenticate(User user) {
        SecurityContextHolder.getContext().setAuthentication(
                UsernamePasswordAuthenticationToken.authenticated(user.getEmail(), "unused", Set.of()));
    }
}
