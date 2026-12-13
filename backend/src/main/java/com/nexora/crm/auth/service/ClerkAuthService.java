package com.nexora.crm.auth.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.nexora.crm.auth.dto.AuthResponse;
import com.nexora.crm.auth.dto.ClerkAuthRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtException;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;

@Service
@RequiredArgsConstructor
public class ClerkAuthService {

    private final ObjectProvider<JwtDecoder> jwtDecoders;
    private final RestClient.Builder restClientBuilder;
    private final AuthService authService;

    @Value("${clerk.secret-key:}")
    private String secretKey;

    public AuthResponse authenticate(ClerkAuthRequest request) {
        JwtDecoder decoder = jwtDecoders.getIfAvailable();
        if (decoder == null || secretKey.isBlank()) {
            throw new IllegalStateException("Clerk social sign-in is not configured on the CRM backend.");
        }

        Jwt verifiedToken;
        try {
            verifiedToken = decoder.decode(request.sessionToken());
        } catch (JwtException exception) {
            throw new BadCredentialsException("The Clerk session could not be verified.", exception);
        }

        String subject = verifiedToken.getSubject();
        if (subject == null || subject.isBlank()) {
            throw new BadCredentialsException("The Clerk session does not identify a user.");
        }

        JsonNode clerkUser = loadClerkUser(subject);
        String primaryEmailId = clerkUser.path("primary_email_address_id").asText("");
        JsonNode primaryEmail = null;
        for (JsonNode emailAddress : clerkUser.path("email_addresses")) {
            if (primaryEmailId.equals(emailAddress.path("id").asText())) {
                primaryEmail = emailAddress;
                break;
            }
        }
        if (primaryEmail == null || !"verified".equals(primaryEmail.path("verification").path("status").asText())) {
            throw new BadCredentialsException("Verify your primary email address with the identity provider first.");
        }

        String email = primaryEmail.path("email_address").asText("");
        if (email.isBlank()) {
            throw new BadCredentialsException("The identity provider did not return a verified email address.");
        }
        return authService.loginWithVerifiedIdentity(
                email,
                clerkUser.path("first_name").asText(""),
                clerkUser.path("last_name").asText(""),
                request.organizationName(),
                request.role(),
                request.invitationToken(),
                request.totpCode(),
                request.flow()
        );
    }

    private JsonNode loadClerkUser(String subject) {
        try {
            JsonNode user = restClientBuilder.build()
                    .get()
                    .uri("https://api.clerk.com/v1/users/{userId}", subject)
                    .header(HttpHeaders.AUTHORIZATION, "Bearer " + secretKey)
                    .retrieve()
                    .body(JsonNode.class);
            if (user == null) {
                throw new IllegalStateException("Clerk returned an empty user profile.");
            }
            return user;
        } catch (RestClientResponseException exception) {
            throw new IllegalStateException("Unable to verify the Clerk user profile. Check the Clerk backend configuration.");
        }
    }
}
