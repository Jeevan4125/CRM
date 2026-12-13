package com.nexora.crm.auth.dto;

import jakarta.validation.constraints.NotBlank;

public record ClerkAuthRequest(
        @NotBlank String sessionToken,
        String flow,
        String organizationName,
        String role,
        String invitationToken,
        String totpCode
) {}
