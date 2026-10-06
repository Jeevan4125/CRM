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
import lombok.RequiredArgsConstructor;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Set;
import java.util.UUID;
import java.util.LinkedHashMap;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class AuthService {

    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuthenticationManager authenticationManager;
    private final JwtService jwtService;

    @Transactional
    public AuthResponse register(RegisterRequest request) {
        if (userRepository.existsByEmail(request.getEmail())) {
            throw new IllegalArgumentException("User already exists with this email");
        }

        Role selectedRole = roleRepository.findByName(request.getRole())
                .orElseThrow(() -> new ResourceNotFoundException("Selected role not found"));

        User user = User.builder()
                .firstName(request.getFirstName())
                .lastName(request.getLastName())
                .email(request.getEmail())
                .password(passwordEncoder.encode(request.getPassword()))
                .organizationName(request.getOrganizationName())
                .enabled(true)
                .emailVerified(false)
                .roles(Set.of(selectedRole))
                .build();

        userRepository.save(user);
        return buildAuthResponse(user);
    }

    public AuthResponse login(AuthRequest request) {
        Authentication authentication = authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(request.getEmail(), request.getPassword())
        );

        UserDetails userDetails = (UserDetails) authentication.getPrincipal();
        User user = userRepository.findByEmail(userDetails.getUsername())
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        return buildAuthResponse(user);
    }

        public AuthResponse refreshToken(String token) {
                if (!"refresh".equals(jwtService.extractTokenType(token)) || jwtService.isTokenExpired(token)) {
                        throw new IllegalArgumentException("Invalid refresh token");
                }

        String email = jwtService.extractUsername(token);
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        return AuthResponse.builder()
                .accessToken(jwtService.generateToken(user))
                .refreshToken(jwtService.generateRefreshToken(user))
                .tokenType("Bearer")
                .email(user.getEmail())
                .role(user.getRoles().stream().findFirst().map(Role::getName).orElse("USER"))
                .build();
    }

    private AuthResponse buildAuthResponse(User user) {
        String role = user.getRoles().stream().findFirst().map(Role::getName).orElse("USER");
        return AuthResponse.builder()
                .accessToken(jwtService.generateToken(user))
                .refreshToken(jwtService.generateRefreshToken(user))
                .tokenType("Bearer")
                .email(user.getEmail())
                .role(role)
                .build();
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
                return profileData(userRepository.save(user));
        }

        private Map<String, Object> profileData(User user) {
                Map<String, Object> data = new LinkedHashMap<>();
                data.put("firstName", user.getFirstName());
                data.put("lastName", user.getLastName());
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
