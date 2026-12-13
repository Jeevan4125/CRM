package com.nexora.crm.auth.controller;

import com.nexora.crm.auth.dto.AuthRequest;
import com.nexora.crm.auth.dto.AuthResponse;
import com.nexora.crm.auth.dto.ClerkAuthRequest;
import com.nexora.crm.auth.dto.RegisterRequest;
import com.nexora.crm.auth.service.AuthService;
import com.nexora.crm.auth.service.AccountSecurityService;
import com.nexora.crm.auth.service.ClerkAuthService;
import com.nexora.crm.auth.service.ProfilePhotoService;
import com.nexora.crm.common.dto.ApiResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.http.ResponseCookie;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.beans.factory.annotation.Value;
import java.security.Principal;
import java.util.LinkedHashMap;
import java.util.Map;

@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
@Tag(name = "Authentication", description = "Login, registration, password reset and session management")
public class AuthController {

    private final AuthService authService;
    private final ClerkAuthService clerkAuthService;
    private final AccountSecurityService accountSecurityService;
    private final ProfilePhotoService profilePhotoService;

    @Value("${app.cookie-secure:false}")
    private boolean cookieSecure;

    @PostMapping("/clerk")
    public ResponseEntity<ApiResponse<AuthResponse>> authenticateWithClerk(
            @Valid @RequestBody ClerkAuthRequest request
    ) {
        AuthResponse auth = clerkAuthService.authenticate(request);
        ResponseEntity.BodyBuilder response = ResponseEntity.ok();
        if (!auth.isMfaRequired()) {
            response.header("Set-Cookie", refreshCookie(auth.getRefreshToken()).toString());
        }
        return response.body(ApiResponse.<AuthResponse>builder()
                .success(true)
                .message(auth.isMfaRequired() ? "Authenticator verification required" : "Clerk sign-in successful")
                .data(auth)
                .build());
    }

    @PostMapping("/register")
    @Operation(summary = "Register a new user")
    public ResponseEntity<ApiResponse<AuthResponse>> register(@Valid @RequestBody RegisterRequest request) {
        AuthResponse auth = authService.register(request);
        return ResponseEntity.ok()
                .header("Set-Cookie", refreshCookie(auth.getRefreshToken()).toString())
                .body(ApiResponse.<AuthResponse>builder()
                        .success(true)
                        .message("User registered successfully")
                        .data(auth)
                        .build());
    }

    @PostMapping("/login")
    @Operation(summary = "Login and issue JWT tokens")
    public ResponseEntity<ApiResponse<AuthResponse>> login(@Valid @RequestBody AuthRequest request) {
        AuthResponse auth = authService.login(request);
        return ResponseEntity.ok()
                .header("Set-Cookie", refreshCookie(auth.getRefreshToken()).toString())
                .body(ApiResponse.<AuthResponse>builder()
                        .success(true)
                        .message("Login successful")
                        .data(auth)
                        .build());
    }

    @PostMapping("/refresh")
    @Operation(summary = "Refresh access token")
    public ResponseEntity<ApiResponse<AuthResponse>> refresh(@CookieValue(name = "nexora.refresh", required = false) String refreshToken) {
        if (refreshToken == null || refreshToken.isBlank()) {
            return ResponseEntity.status(401).build();
        }
        AuthResponse auth = authService.refreshToken(refreshToken);
        return ResponseEntity.ok()
                .header("Set-Cookie", refreshCookie(auth.getRefreshToken()).toString())
                .body(ApiResponse.<AuthResponse>builder()
                        .success(true)
                        .message("Token refreshed")
                        .data(auth)
                        .build());
    }

    @PostMapping("/logout")
    public ResponseEntity<ApiResponse<Void>> logout(
            @CookieValue(name = "nexora.refresh", required = false) String refreshToken) {
        if (refreshToken != null && !refreshToken.isBlank()) {
            accountSecurityService.revokeRefreshSession(refreshToken);
        }
        return ResponseEntity.ok()
                .header("Set-Cookie", expiredRefreshCookie().toString())
                .body(ApiResponse.<Void>builder().success(true).message("Logged out").build());
    }

    @PostMapping("/verify-email/request")
    public ResponseEntity<ApiResponse<Void>> requestEmailVerification(@RequestBody Map<String, Object> payload) {
        accountSecurityService.requestEmailVerification(String.valueOf(payload.getOrDefault("email", "")));
        return ResponseEntity.ok(ApiResponse.<Void>builder().success(true).message("Verification email sent").build());
    }

    @PostMapping("/verify-email")
    public ResponseEntity<ApiResponse<Void>> verifyEmail(@RequestBody Map<String, Object> payload) {
        accountSecurityService.verifyEmail(String.valueOf(payload.getOrDefault("token", "")));
        return ResponseEntity.ok(ApiResponse.<Void>builder().success(true).message("Email verified").build());
    }

    @PostMapping("/password-reset/request")
    public ResponseEntity<ApiResponse<Void>> requestPasswordReset(@RequestBody Map<String, Object> payload) {
        accountSecurityService.requestPasswordReset(String.valueOf(payload.getOrDefault("email", "")));
        return ResponseEntity.ok(ApiResponse.<Void>builder().success(true).message("If the account exists, a reset email was sent").build());
    }

    @PostMapping("/password-reset")
    public ResponseEntity<ApiResponse<Void>> resetPassword(@RequestBody Map<String, Object> payload) {
        accountSecurityService.resetPassword(
                String.valueOf(payload.getOrDefault("token", "")),
                String.valueOf(payload.getOrDefault("newPassword", ""))
        );
        return ResponseEntity.ok(ApiResponse.<Void>builder().success(true).message("Password reset").build());
    }

    @PutMapping("/password")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<ApiResponse<Void>> changePassword(@RequestBody Map<String, Object> payload, Principal principal) {
        accountSecurityService.changePassword(
                principal.getName(),
                String.valueOf(payload.getOrDefault("currentPassword", "")),
                String.valueOf(payload.getOrDefault("newPassword", ""))
        );
        return ResponseEntity.ok(ApiResponse.<Void>builder().success(true).message("Password changed").build());
    }

    @PostMapping("/mfa/setup")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<ApiResponse<Map<String, Object>>> setupMfa(Principal principal) {
        return ResponseEntity.ok(ApiResponse.<Map<String, Object>>builder()
                .success(true).message("MFA setup created").data(accountSecurityService.setupMfa(principal.getName())).build());
    }

    @PostMapping("/mfa/enable")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<ApiResponse<Void>> enableMfa(@RequestBody Map<String, Object> payload, Principal principal) {
        accountSecurityService.enableMfa(principal.getName(), String.valueOf(payload.getOrDefault("code", "")));
        return ResponseEntity.ok(ApiResponse.<Void>builder().success(true).message("MFA enabled").build());
    }

    @PostMapping("/mfa/disable")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<ApiResponse<Void>> disableMfa(@RequestBody Map<String, Object> payload, Principal principal) {
        accountSecurityService.disableMfa(principal.getName(), String.valueOf(payload.getOrDefault("code", "")));
        return ResponseEntity.ok(ApiResponse.<Void>builder().success(true).message("MFA disabled").build());
    }

    @GetMapping("/sessions")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<ApiResponse<java.util.List<Map<String, Object>>>> sessions(Principal principal) {
        return ResponseEntity.ok(ApiResponse.<java.util.List<Map<String, Object>>>builder()
                .success(true).message("Sessions retrieved").data(accountSecurityService.sessions(principal.getName())).build());
    }

    @GetMapping("/security-status")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<ApiResponse<Map<String, Object>>> securityStatus(Principal principal) {
        return ResponseEntity.ok(ApiResponse.<Map<String, Object>>builder()
                .success(true).message("Security status retrieved")
                .data(accountSecurityService.securityStatus(principal.getName())).build());
    }

    private ResponseCookie refreshCookie(String token) {
        return ResponseCookie.from("nexora.refresh", token)
                .httpOnly(true).secure(cookieSecure).sameSite("Strict").path("/api/auth")
                .maxAge(604800).build();
    }

    private ResponseCookie expiredRefreshCookie() {
        return ResponseCookie.from("nexora.refresh", "")
                .httpOnly(true).secure(cookieSecure).sameSite("Strict").path("/api/auth")
                .maxAge(0).build();
    }

    @GetMapping("/me")
    @PreAuthorize("isAuthenticated()")
    @Operation(summary = "Get authenticated user principal")
    public ResponseEntity<ApiResponse<String>> me() {
        return ResponseEntity.ok(ApiResponse.<String>builder()
                .success(true)
                .message("Authenticated")
                .data("ok")
                .build());
    }

    @GetMapping("/profile")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<ApiResponse<Map<String, Object>>> profile(Principal principal) {
        return ResponseEntity.ok(ApiResponse.<Map<String, Object>>builder()
                .success(true).message("Profile retrieved").data(authService.profile(principal.getName())).build());
    }

    @PutMapping("/profile")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<ApiResponse<Map<String, Object>>> updateProfile(@RequestBody Map<String, Object> payload, Principal principal) {
        return ResponseEntity.ok(ApiResponse.<Map<String, Object>>builder()
                .success(true).message("Profile updated").data(authService.updateProfile(principal.getName(), payload)).build());
    }

    @GetMapping("/profile/photo")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<ApiResponse<Map<String, String>>> profilePhoto(Principal principal) {
        String photo = profilePhotoService.getPhoto(principal.getName());
        Map<String, String> data = photo == null ? null : Map.of("photo", photo);
        return ResponseEntity.ok(ApiResponse.<Map<String, String>>builder()
                .success(true).message("Profile photo retrieved").data(data).build());
    }

    @PostMapping(value = "/profile/photo", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<ApiResponse<Map<String, String>>> updateProfilePhoto(
            @RequestPart("photo") MultipartFile photo,
            Principal principal) {
        String imageData = profilePhotoService.updatePhoto(principal.getName(), photo);
        return ResponseEntity.ok(ApiResponse.<Map<String, String>>builder()
                .success(true).message("Profile photo updated")
                .data(Map.of("photo", imageData)).build());
    }

    @DeleteMapping("/profile/photo")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<ApiResponse<Void>> deleteProfilePhoto(Principal principal) {
        profilePhotoService.deletePhoto(principal.getName());
        return ResponseEntity.ok(ApiResponse.<Void>builder()
                .success(true).message("Profile photo removed").build());
    }
}
