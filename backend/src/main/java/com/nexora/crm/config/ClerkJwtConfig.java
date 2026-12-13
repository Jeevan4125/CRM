package com.nexora.crm.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.oauth2.core.OAuth2Error;
import org.springframework.security.oauth2.core.OAuth2TokenValidator;
import org.springframework.security.oauth2.core.OAuth2TokenValidatorResult;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtValidators;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.security.oauth2.core.DelegatingOAuth2TokenValidator;

import java.util.Arrays;
import java.util.Set;
import java.util.stream.Collectors;

@Configuration
@ConditionalOnProperty(prefix = "clerk", name = "enabled", havingValue = "true")
public class ClerkJwtConfig {

    @Bean
    JwtDecoder clerkJwtDecoder(
            @Value("${clerk.jwks-url}") String jwksUrl,
            @Value("${clerk.issuer}") String issuer,
            @Value("${clerk.allowed-parties}") String configuredParties
    ) {
        Set<String> allowedParties = Arrays.stream(configuredParties.split(","))
                .map(String::trim)
                .filter(party -> !party.isEmpty())
                .collect(Collectors.toUnmodifiableSet());
        NimbusJwtDecoder decoder = NimbusJwtDecoder.withJwkSetUri(jwksUrl).build();
        OAuth2TokenValidator<Jwt> authorizedPartyValidator = token -> {
            String authorizedParty = token.getClaimAsString("azp");
            if (authorizedParty == null || allowedParties.contains(authorizedParty)) {
                return OAuth2TokenValidatorResult.success();
            }
            return OAuth2TokenValidatorResult.failure(
                    new OAuth2Error("invalid_token", "Clerk token came from an untrusted origin", null));
        };
        decoder.setJwtValidator(new DelegatingOAuth2TokenValidator<>(
                JwtValidators.createDefaultWithIssuer(issuer),
                authorizedPartyValidator
        ));
        return decoder;
    }
}
