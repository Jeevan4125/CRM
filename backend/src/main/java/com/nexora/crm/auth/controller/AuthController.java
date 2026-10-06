package com.nexora.crm.auth.controller;

import com.nexora.crm.auth.dto.AuthRequest;
import com.nexora.crm.auth.dto.AuthResponse;
import com.nexora.crm.auth.dto.RegisterRequest;
import com.nexora.crm.auth.service.AuthService;
import com.nexora.crm.common.dto.ApiResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.http.ResponseCookie;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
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

    @Value("${app.cookie-secure:false}")
    private boolean cookieSecure;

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
    public ResponseEntity<ApiResponse<Void>> logout() {
        return ResponseEntity.ok()
                .header("Set-Cookie", expiredRefreshCookie().toString())
                .body(ApiResponse.<Void>builder().success(true).message("Logged out").build());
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
}
