package com.nexora.crm.config;

import com.nexora.crm.auth.service.CustomUserDetailsService;
import com.nexora.crm.security.JwtAuthenticationFilter;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.web.cors.CorsConfiguration;

import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.mock;

class SecurityConfigTest {
    @Test
    void allowsConfiguredFrontendOrigin() {
        String frontendUrl = "https://crm-frontend.example.workers.dev";
        SecurityConfig securityConfig = new SecurityConfig(
                mock(JwtAuthenticationFilter.class),
                mock(CustomUserDetailsService.class)
        );

        CorsConfiguration cors = securityConfig.corsConfigurationSource(frontendUrl)
                .getCorsConfiguration(new MockHttpServletRequest("GET", "/api/test"));

        assertNotNull(cors);
        assertTrue(cors.getAllowedOrigins().contains(frontendUrl));
    }
}
