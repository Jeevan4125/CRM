package com.nexora.crm.auth.service;

import com.nexora.crm.auth.dto.AuthRequest;
import com.nexora.crm.auth.dto.AuthResponse;
import com.nexora.crm.auth.dto.RegisterRequest;
import com.nexora.crm.auth.model.Role;
import com.nexora.crm.auth.model.User;
import com.nexora.crm.auth.repository.RoleRepository;
import com.nexora.crm.auth.repository.UserRepository;
import com.nexora.crm.common.exception.ResourceNotFoundException;
import com.nexora.crm.security.JwtService;
import com.nexora.crm.workspace.service.WorkspaceService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Set;
import java.util.UUID;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Locale;

@Service
@RequiredArgsConstructor
public class AuthService {

    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuthenticationManager authenticationManager;
    private final JwtService jwtService;
    private final WorkspaceService workspaceService;
    private final AccountSecurityService accountSecurityService;

    @Transactional
    public AuthResponse register(RegisterRequest request) {
        if (userRepository.existsByEmail(request.getEmail())) {
            throw new IllegalArgumentException("User already exists with this email");
        }

        String selectedRoleName;
        UUID workspaceId = null;
        String organizationName = request.getOrganizationName();
        if (request.getInvitationToken() != null && !request.getInvitationToken().isBlank()) {
            Map<String, Object> invitation = workspaceService.resolveInvitation(request.getInvitationToken(), request.getEmail());
            workspaceId = (UUID) invitation.get("workspaceId");
            selectedRoleName = (String) invitation.get("role");
            organizationName = (String) invitation.get("workspaceName");
        } else {
            selectedRoleName = signupRole(request.getRole());
            workspaceId = workspaceService.createWorkspace(request.getOrganizationName(), request.getEmail());
        }

        Role selectedRole = roleRepository.findByName(selectedRoleName)
                .orElseThrow(() -> new ResourceNotFoundException("Selected role not found"));

        User user = User.builder()
                .userNumber(userRepository.nextUserNumber())
                .firstName(request.getFirstName())
                .lastName(request.getLastName())
                .email(request.getEmail())
                .password(passwordEncoder.encode(request.getPassword()))
                .organizationName(organizationName)
                .workspaceId(workspaceId)
                .enabled(true)
                .emailVerified(false)
                .roles(Set.of(selectedRole))
                .build();

        User saved = userRepository.saveAndFlush(user);
        if (request.getInvitationToken() != null && !request.getInvitationToken().isBlank()) {
            workspaceService.acceptInvitation(request.getInvitationToken(), request.getEmail(), saved.getId());
        } else {
            workspaceService.addMembership(workspaceId, saved.getId(), selectedRoleName, request.getEmail());
        }
        return buildAuthResponse(saved);
    }

    @Transactional
    public AuthResponse loginWithVerifiedIdentity(
            String email,
            String firstName,
            String lastName,
            String organizationName,
            String requestedRole,
            String invitationToken,
            String totpCode,
            String flow
    ) {
        String normalizedEmail = email.trim().toLowerCase(Locale.ROOT);
        String normalizedFlow = flow == null || flow.isBlank()
                ? "login"
                : flow.trim().toLowerCase(Locale.ROOT);
        if (!normalizedFlow.equals("login") && !normalizedFlow.equals("register")) {
            throw new IllegalArgumentException("Choose either sign in or sign up to continue.");
        }
        accountSecurityService.checkLoginAllowed(normalizedEmail);
        User user = userRepository.findByEmail(normalizedEmail).orElse(null);
        boolean newUser = user == null;

        if (newUser
                && normalizedFlow.equals("login")
                && (invitationToken == null || invitationToken.isBlank())) {
            throw new IllegalArgumentException("No CRM account was found for this email. Please sign up first.");
        }

        if (newUser) {
            String selectedRoleName;
            UUID workspaceId;
            String selectedOrganizationName;
            if (invitationToken != null && !invitationToken.isBlank()) {
                Map<String, Object> invitation = workspaceService.resolveInvitation(invitationToken, normalizedEmail);
                workspaceId = (UUID) invitation.get("workspaceId");
                selectedRoleName = (String) invitation.get("role");
                selectedOrganizationName = (String) invitation.get("workspaceName");
            } else {
                selectedRoleName = signupRole(requestedRole);
                selectedOrganizationName = safeOrganizationName(organizationName, firstName);
                workspaceId = workspaceService.createWorkspace(selectedOrganizationName, normalizedEmail);
            }

            Role selectedRole = roleRepository.findByName(selectedRoleName)
                    .orElseThrow(() -> new ResourceNotFoundException("Selected role not found"));
            user = User.builder()
                    .userNumber(userRepository.nextUserNumber())
                    .firstName(safeName(firstName, "Enzo"))
                    .lastName(safeName(lastName, "User"))
                    .email(normalizedEmail)
                    .password(passwordEncoder.encode(UUID.randomUUID() + UUID.randomUUID().toString()))
                    .organizationName(selectedOrganizationName)
                    .workspaceId(workspaceId)
                    .enabled(true)
                    .emailVerified(true)
                    .roles(Set.of(selectedRole))
                    .build();
            user = userRepository.saveAndFlush(user);
            if (invitationToken != null && !invitationToken.isBlank()) {
                workspaceService.acceptInvitation(invitationToken, normalizedEmail, user.getId());
            } else {
                workspaceService.addMembership(workspaceId, user.getId(), selectedRoleName, normalizedEmail);
            }
        } else {
            if (!user.isEnabled()) {
                throw new IllegalArgumentException("This CRM account is disabled. Contact your workspace administrator.");
            }
            if (!user.isEmailVerified()) {
                user.setEmailVerified(true);
                user = userRepository.save(user);
            }
        }

        if (accountSecurityService.mfaRequired(normalizedEmail)) {
            if (totpCode == null || totpCode.isBlank()) {
                return AuthResponse.builder()
                        .email(normalizedEmail)
                        .role(user.getRoles().stream().findFirst().map(Role::getName).orElse("USER"))
                        .mfaRequired(true)
                        .build();
            }
            accountSecurityService.verifyMfa(normalizedEmail, totpCode);
        }

        accountSecurityService.recordLogin(normalizedEmail, true, null);
        AuthResponse response = buildAuthResponse(user);
        response.setNewUser(newUser);
        return response;
    }

    private String safeName(String value, String fallback) {
        String normalized = value == null ? "" : value.trim();
        if (normalized.isBlank()) return fallback;
        if (normalized.length() > 80) {
            throw new IllegalArgumentException("Name from identity provider exceeds the supported length");
        }
        return normalized;
    }

    private String safeOrganizationName(String organizationName, String firstName) {
        String normalized = organizationName == null ? "" : organizationName.trim();
        if (normalized.isBlank()) {
            String name = safeName(firstName, "My");
            normalized = name + "'s Workspace";
        }
        if (normalized.length() > 120) {
            throw new IllegalArgumentException("Workspace name must be 120 characters or fewer");
        }
        return normalized;
    }

    private String signupRole(String role) {
        String normalizedRole = role == null ? "" : role.trim().toUpperCase(Locale.ROOT);
        return switch (normalizedRole) {
            case "EMPLOYEE", "SALES_REP" -> "SALES_REP";
            case "MANAGER", "SALES_MANAGER" -> "SALES_MANAGER";
            default -> throw new IllegalArgumentException("Choose either Employee or Manager during signup");
        };
    }

    public AuthResponse login(AuthRequest request) {
        accountSecurityService.checkLoginAllowed(request.getEmail());
        Authentication authentication;
        try {
            authentication = authenticationManager.authenticate(
                    new UsernamePasswordAuthenticationToken(request.getEmail(), request.getPassword())
            );
        } catch (AuthenticationException exception) {
            accountSecurityService.recordLogin(request.getEmail(), false, null);
            throw exception;
        }

        UserDetails userDetails = (UserDetails) authentication.getPrincipal();
        User user = userRepository.findByEmail(userDetails.getUsername())
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        if (accountSecurityService.mfaRequired(user.getEmail())) {
            if (request.getTotpCode() == null || request.getTotpCode().isBlank()) {
                throw new IllegalArgumentException("MFA_REQUIRED");
            }
            accountSecurityService.verifyMfa(user.getEmail(), request.getTotpCode());
        }
        accountSecurityService.recordLogin(user.getEmail(), true, null);
        return buildAuthResponse(user);
    }

        public AuthResponse refreshToken(String token) {
                if (!"refresh".equals(jwtService.extractTokenType(token)) || jwtService.isTokenExpired(token)) {
                        throw new IllegalArgumentException("Invalid refresh token");
                }
                if (!accountSecurityService.validateRefreshSession(token)) {
                        throw new IllegalArgumentException("Refresh session is invalid");
                }

        String email = jwtService.extractUsername(token);
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        AuthResponse response = buildAuthResponse(user, false);
        accountSecurityService.rotateRefreshSession(
                token,
                user.getId(),
                response.getRefreshToken(),
                java.time.Instant.now().plusSeconds(604800)
        );
        return response;
    }

    private AuthResponse buildAuthResponse(User user) {
        return buildAuthResponse(user, true);
    }

    private AuthResponse buildAuthResponse(User user, boolean storeSession) {
        String role = user.getRoles().stream().findFirst().map(Role::getName).orElse("USER");
        AuthResponse response = AuthResponse.builder()
                .accessToken(jwtService.generateToken(user))
                .refreshToken(jwtService.generateRefreshToken(user))
                .tokenType("Bearer")
                .email(user.getEmail())
                .role(role)
                .build();
        if (storeSession) {
            accountSecurityService.storeRefreshSession(
                    user.getId(),
                    response.getRefreshToken(),
                    java.time.Instant.now().plusSeconds(604800)
            );
        }
        return response;
    }

        @Transactional(readOnly = true)
        public Map<String, Object> profile(String email) {
                User user = userRepository.findByEmail(email)
                                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
                return profileData(user);
        }

        @Transactional
        public Map<String, Object> updateProfile(String email, Map<String, Object> payload) {
                User user = userRepository.findByEmail(email)
                                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
                String firstName = text(payload.get("firstName"));
                String lastName = text(payload.get("lastName"));
                String organizationName = text(payload.get("organizationName"));
                if (firstName.isBlank() || lastName.isBlank()) throw new IllegalArgumentException("First and last name are required");
                user.setFirstName(firstName);
                user.setLastName(lastName);
                user.setOrganizationName(organizationName.isBlank() ? null : organizationName);
                if (!organizationName.isBlank()) workspaceService.renameWorkspace(email, organizationName);
                return profileData(userRepository.save(user));
        }

        private Map<String, Object> profileData(User user) {
                Map<String, Object> data = new LinkedHashMap<>();
                data.put("firstName", user.getFirstName());
                data.put("lastName", user.getLastName());
                data.put("userNumber", user.getUserNumber());
                data.put("email", user.getEmail());
                data.put("organizationName", user.getOrganizationName());
                data.put("role", user.getRoles().stream().findFirst().map(Role::getName).orElse(null));
                data.put("createdAt", user.getCreatedAt());
                return data;
        }

        private String text(Object value) {
                return value == null ? "" : value.toString().trim();
        }
}
