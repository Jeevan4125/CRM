package com.nexora.crm.auth.service;

import com.nexora.crm.auth.dto.RegisterRequest;
import com.nexora.crm.auth.model.Role;
import com.nexora.crm.auth.model.User;
import com.nexora.crm.auth.repository.RoleRepository;
import com.nexora.crm.auth.repository.UserRepository;
import com.nexora.crm.security.JwtService;
import com.nexora.crm.workspace.service.WorkspaceService;
import org.junit.jupiter.api.Test;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import org.mockito.ArgumentCaptor;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

class AuthServiceRegistrationTest {
    @Test
    void newWorkspaceSignupUsesSelectedManagerRole() {
        Fixture fixture = fixture();
        UUID workspaceId = UUID.randomUUID();
        UUID userId = UUID.randomUUID();
        when(fixture.workspaces.createWorkspace("Workspace", "manager@example.test")).thenReturn(workspaceId);
        when(fixture.roles.findByName("SALES_MANAGER"))
                .thenReturn(Optional.of(Role.builder().name("SALES_MANAGER").build()));
        when(fixture.users.saveAndFlush(any(User.class))).thenAnswer(invocation -> {
            User saved = invocation.getArgument(0);
            saved.setId(userId);
            return saved;
        });

        var response = fixture.auth.register(request("manager@example.test", "SALES_MANAGER", null));

        assertEquals("SALES_MANAGER", response.getRole());
        ArgumentCaptor<User> savedUser = ArgumentCaptor.forClass(User.class);
        verify(fixture.users).saveAndFlush(savedUser.capture());
        assertEquals(60100292340L, savedUser.getValue().getUserNumber());
        verify(fixture.workspaces).addMembership(workspaceId, userId, "SALES_MANAGER", "manager@example.test");
    }

    @Test
    void profileIncludesTheUserNumber() {
        Fixture fixture = fixture();
        when(fixture.users.findByEmail("person@example.test"))
                .thenReturn(Optional.of(User.builder()
                        .userNumber(60100292340L)
                        .roles(Set.of())
                        .build()));

        assertEquals(60100292340L, fixture.auth.profile("person@example.test").get("userNumber"));
    }

    @Test
    void publicSignupCannotSelectAdminRoles() {
        Fixture fixture = fixture();

        assertThrows(IllegalArgumentException.class,
                () -> fixture.auth.register(request("user@example.test", "SUPER_ADMIN", null)));

        verify(fixture.workspaces, never()).createWorkspace(any(), any());
    }

    @Test
    void invitationRoleOverridesSignupRole() {
        Fixture fixture = fixture();
        UUID workspaceId = UUID.randomUUID();
        when(fixture.workspaces.resolveInvitation("invite-token", "invitee@example.test"))
                .thenReturn(Map.of(
                        "workspaceId", workspaceId,
                        "role", "SALES_REP",
                        "workspaceName", "Workspace"));
        when(fixture.roles.findByName("SALES_REP"))
                .thenReturn(Optional.of(Role.builder().name("SALES_REP").build()));
        when(fixture.users.saveAndFlush(any(User.class))).thenAnswer(invocation -> {
            User saved = invocation.getArgument(0);
            saved.setId(UUID.randomUUID());
            return saved;
        });

        var response = fixture.auth.register(
                request("invitee@example.test", "SUPER_ADMIN", "invite-token"));

        assertEquals("SALES_REP", response.getRole());
        ArgumentCaptor<User> savedUser = ArgumentCaptor.forClass(User.class);
        verify(fixture.users).saveAndFlush(savedUser.capture());
        verify(fixture.workspaces).acceptInvitation(
                "invite-token", "invitee@example.test", savedUser.getValue().getId());
        verify(fixture.workspaces, never()).addMembership(any(), any(), any(), any());
    }

    @Test
    void verifiedSocialIdentityCreatesWorkspaceAndCrmSession() {
        Fixture fixture = fixture();
        UUID workspaceId = UUID.randomUUID();
        UUID userId = UUID.randomUUID();
        when(fixture.users.findByEmail("person@example.test")).thenReturn(Optional.empty());
        when(fixture.workspaces.createWorkspace("Person's Workspace", "person@example.test"))
                .thenReturn(workspaceId);
        when(fixture.roles.findByName("SALES_REP"))
                .thenReturn(Optional.of(Role.builder().name("SALES_REP").build()));
        when(fixture.users.saveAndFlush(any(User.class))).thenAnswer(invocation -> {
            User saved = invocation.getArgument(0);
            saved.setId(userId);
            return saved;
        });

        var response = fixture.auth.loginWithVerifiedIdentity(
                " Person@Example.Test ", "Person", "Example", null, "SALES_REP", null, null, "register");

        assertEquals("person@example.test", response.getEmail());
        assertEquals("SALES_REP", response.getRole());
        org.junit.jupiter.api.Assertions.assertTrue(response.isNewUser());
        ArgumentCaptor<User> savedUser = ArgumentCaptor.forClass(User.class);
        verify(fixture.users).saveAndFlush(savedUser.capture());
        org.junit.jupiter.api.Assertions.assertTrue(savedUser.getValue().isEmailVerified());
        verify(fixture.workspaces).addMembership(
                workspaceId, userId, "SALES_REP", "person@example.test");
    }

    @Test
    void socialLoginForNewCrmAccountRequiresSignupFirst() {
        Fixture fixture = fixture();
        when(fixture.users.findByEmail("person@example.test")).thenReturn(Optional.empty());

        IllegalArgumentException error = assertThrows(IllegalArgumentException.class,
                () -> fixture.auth.loginWithVerifiedIdentity(
                        "person@example.test", "Person", "Example", null, null, null, null, "login"));

        assertEquals("No CRM account was found for this email. Please sign up first.", error.getMessage());
        verify(fixture.workspaces, never()).createWorkspace(any(), any());
        verify(fixture.users, never()).saveAndFlush(any(User.class));
    }

    @Test
    void socialLoginRequiresExistingCrmMfaBeforeIssuingTokens() {
        Fixture fixture = fixture();
        User user = User.builder()
                .id(UUID.randomUUID())
                .email("person@example.test")
                .enabled(true)
                .emailVerified(true)
                .roles(Set.of(Role.builder().name("SALES_REP").build()))
                .build();
        when(fixture.users.findByEmail("person@example.test")).thenReturn(Optional.of(user));
        when(fixture.accountSecurity.mfaRequired("person@example.test")).thenReturn(true);

        var response = fixture.auth.loginWithVerifiedIdentity(
                "person@example.test", "Person", "Example", null, null, null, null, "login");

        org.junit.jupiter.api.Assertions.assertTrue(response.isMfaRequired());
        assertNull(response.getAccessToken());
        assertNull(response.getRefreshToken());
        verifyNoInteractions(fixture.jwtService);
        verify(fixture.accountSecurity, never()).storeRefreshSession(any(), any(), any());
    }

    private RegisterRequest request(String email, String role, String invitationToken) {
        return RegisterRequest.builder()
                .firstName("Test")
                .lastName("User")
                .email(email)
                .password("secure-password")
                .organizationName("Workspace")
                .role(role)
                .invitationToken(invitationToken)
                .build();
    }

    private Fixture fixture() {
        UserRepository users = mock(UserRepository.class);
        RoleRepository roles = mock(RoleRepository.class);
        PasswordEncoder passwordEncoder = mock(PasswordEncoder.class);
        AuthenticationManager authenticationManager = mock(AuthenticationManager.class);
        JwtService jwtService = mock(JwtService.class);
        WorkspaceService workspaces = mock(WorkspaceService.class);
        AccountSecurityService accountSecurity = mock(AccountSecurityService.class);
        when(users.findByEmail(any())).thenReturn(Optional.empty());
        when(users.existsByEmail(any())).thenReturn(false);
        when(users.nextUserNumber()).thenReturn(60100292340L);
        when(passwordEncoder.encode(any())).thenReturn("encoded");
        when(jwtService.generateToken(any())).thenReturn("access-token");
        when(jwtService.generateRefreshToken(any())).thenReturn("refresh-token");
        return new Fixture(new AuthService(
                users, roles, passwordEncoder, authenticationManager, jwtService, workspaces, accountSecurity),
                users, roles, workspaces, accountSecurity, jwtService);
    }

    private record Fixture(
            AuthService auth,
            UserRepository users,
            RoleRepository roles,
            WorkspaceService workspaces,
            AccountSecurityService accountSecurity,
            JwtService jwtService) {}
}
