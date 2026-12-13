package com.nexora.crm.auth.service;

import com.nexora.crm.auth.model.User;
import com.nexora.crm.auth.repository.UserRepository;
import com.nexora.crm.common.exception.ResourceNotFoundException;
import com.nexora.crm.engagement.service.EmailService;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class AccountSecurityService {

    private final JdbcTemplate jdbc;
    private final UserRepository users;
    private final PasswordEncoder passwordEncoder;
    private final EmailService emailService;

    @Value("${app.frontend-url:http://localhost:5173}")
    private String frontendUrl;

    @Transactional
    public void requestEmailVerification(String email) {
        User user = users.findByEmail(email).orElseThrow(() -> new ResourceNotFoundException("User not found"));
        if (user.isEmailVerified()) return;
        String token = UUID.randomUUID().toString();
        jdbc.update(
                "INSERT INTO email_verification_tokens (user_id, token_hash, expires_at) VALUES (?, ?, NOW() + INTERVAL '24 hours')",
                user.getId(), hash(token)
        );
        emailService.send(email, Map.of(
                "to", email,
                "subject", "Verify your Nexora CRM email",
                "body", "Verify your email by opening this link: " + frontendUrl + "/verify-email?token=" + token
        ));
    }

    @Transactional
    public void verifyEmail(String token) {
        UUID userId = tokenUser("email_verification_tokens", token);
        jdbc.update("UPDATE users SET email_verified = TRUE, updated_at = NOW() WHERE id = ?", userId);
        jdbc.update("UPDATE email_verification_tokens SET used_at = NOW() WHERE token_hash = ?", hash(token));
    }

    @Transactional
    public void requestPasswordReset(String email) {
        users.findByEmail(email).ifPresent(user -> {
            String token = UUID.randomUUID().toString();
            jdbc.update(
                    "INSERT INTO password_reset_tokens (user_id, token_hash, expires_at) VALUES (?, ?, NOW() + INTERVAL '1 hour')",
                    user.getId(), hash(token)
            );
            emailService.send(email, Map.of(
                    "to", email,
                    "subject", "Reset your Nexora CRM password",
                    "body", "Reset your password by opening this link: " + frontendUrl + "/reset-password?token=" + token
            ));
        });
    }

    @Transactional
    public void resetPassword(String token, String newPassword) {
        if (newPassword == null || newPassword.length() < 8) {
            throw new IllegalArgumentException("Password must be at least 8 characters");
        }
        UUID userId = tokenUser("password_reset_tokens", token);
        jdbc.update("UPDATE users SET password = ?, updated_at = NOW() WHERE id = ?", passwordEncoder.encode(newPassword), userId);
        jdbc.update("UPDATE password_reset_tokens SET used_at = NOW() WHERE token_hash = ?", hash(token));
        jdbc.update("UPDATE refresh_sessions SET revoked_at = NOW() WHERE user_id = ? AND revoked_at IS NULL", userId);
    }

    @Transactional
    public void changePassword(String email, String currentPassword, String newPassword) {
        User user = users.findByEmail(email).orElseThrow(() -> new ResourceNotFoundException("User not found"));
        if (!passwordEncoder.matches(currentPassword, user.getPassword())) {
            throw new IllegalArgumentException("Current password is incorrect");
        }
        if (newPassword == null || newPassword.length() < 8) {
            throw new IllegalArgumentException("Password must be at least 8 characters");
        }
        user.setPassword(passwordEncoder.encode(newPassword));
        users.save(user);
        jdbc.update("UPDATE refresh_sessions SET revoked_at = NOW() WHERE user_id = ? AND revoked_at IS NULL", user.getId());
    }

    @Transactional(readOnly = true)
    public void checkLoginAllowed(String email) {
        Integer failures = jdbc.queryForObject(
                "SELECT COUNT(*) FROM login_attempts WHERE email = ? AND successful = FALSE AND attempted_at > NOW() - INTERVAL '15 minutes'",
                Integer.class, email
        );
        if (failures != null && failures >= 5) {
            throw new IllegalArgumentException("Too many failed login attempts. Try again in 15 minutes.");
        }
    }

    @Transactional
    public void recordLogin(String email, boolean successful, String ipAddress) {
        jdbc.update(
                "INSERT INTO login_attempts (email, successful, ip_address) VALUES (?, ?, ?)",
                email, successful, ipAddress
        );
    }

    @Transactional
    public void storeRefreshSession(UUID userId, String refreshToken, Instant expiresAt) {
        jdbc.update(
                "INSERT INTO refresh_sessions (user_id, token_hash, expires_at) VALUES (?, ?, ?) " +
                        "ON CONFLICT (token_hash) DO UPDATE SET expires_at = EXCLUDED.expires_at, revoked_at = NULL",
                userId, hash(refreshToken), java.sql.Timestamp.from(expiresAt)
        );
    }

    @Transactional
    public boolean validateRefreshSession(String refreshToken) {
        Integer count = jdbc.queryForObject(
                "SELECT COUNT(*) FROM refresh_sessions WHERE token_hash = ? AND revoked_at IS NULL AND expires_at > NOW()",
                Integer.class, hash(refreshToken)
        );
        return count != null && count > 0;
    }

    @Transactional
    public void rotateRefreshSession(String oldToken, UUID userId, String newToken, Instant expiresAt) {
        if (!validateRefreshSession(oldToken)) throw new IllegalArgumentException("Refresh session is invalid");
        jdbc.update("UPDATE refresh_sessions SET revoked_at = NOW() WHERE token_hash = ?", hash(oldToken));
        storeRefreshSession(userId, newToken, expiresAt);
    }

    @Transactional
    public void revokeRefreshSession(String refreshToken) {
        jdbc.update("UPDATE refresh_sessions SET revoked_at = NOW() WHERE token_hash = ?", hash(refreshToken));
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> sessions(String email) {
        User user = users.findByEmail(email).orElseThrow(() -> new ResourceNotFoundException("User not found"));
        return jdbc.query(
                "SELECT id, created_at, expires_at, revoked_at FROM refresh_sessions WHERE user_id = ? ORDER BY created_at DESC",
                (row, index) -> {
                    Map<String, Object> result = new LinkedHashMap<>();
                    result.put("id", row.getObject("id"));
                    result.put("createdAt", row.getTimestamp("created_at").toInstant());
                    result.put("expiresAt", row.getTimestamp("expires_at").toInstant());
                    result.put("revokedAt", row.getTimestamp("revoked_at") == null ? null : row.getTimestamp("revoked_at").toInstant());
                    return result;
                },
                user.getId()
        );
    }

    @Transactional
    public Map<String, Object> setupMfa(String email) {
        User user = users.findByEmail(email).orElseThrow(() -> new ResourceNotFoundException("User not found"));
        String secret = generateSecret();
        jdbc.update(
                "INSERT INTO mfa_secrets (user_id, secret, enabled) VALUES (?, ?, FALSE) " +
                        "ON CONFLICT (user_id) DO UPDATE SET secret = EXCLUDED.secret, enabled = FALSE, updated_at = NOW()",
                user.getId(), secret
        );
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("secret", secret);
        result.put("uri", "otpauth://totp/Nexora:" + email + "?secret=" + secret + "&issuer=Nexora");
        return result;
    }

    @Transactional
    public void enableMfa(String email, String code) {
        User user = users.findByEmail(email).orElseThrow(() -> new ResourceNotFoundException("User not found"));
        String secret = jdbc.queryForObject("SELECT secret FROM mfa_secrets WHERE user_id = ?", String.class, user.getId());
        if (!verifyTotp(secret, code)) throw new IllegalArgumentException("Invalid MFA code");
        jdbc.update("UPDATE mfa_secrets SET enabled = TRUE, updated_at = NOW() WHERE user_id = ?", user.getId());
    }

    @Transactional
    public void disableMfa(String email, String code) {
        User user = users.findByEmail(email).orElseThrow(() -> new ResourceNotFoundException("User not found"));
        String secret = jdbc.queryForObject("SELECT secret FROM mfa_secrets WHERE user_id = ?", String.class, user.getId());
        if (!verifyTotp(secret, code)) throw new IllegalArgumentException("Invalid MFA code");
        jdbc.update("UPDATE mfa_secrets SET enabled = FALSE, updated_at = NOW() WHERE user_id = ?", user.getId());
    }

    @Transactional(readOnly = true)
    public boolean mfaRequired(String email) {
        Integer enabled = jdbc.queryForObject(
                "SELECT COUNT(*) FROM mfa_secrets ms JOIN users u ON u.id = ms.user_id WHERE u.email = ? AND ms.enabled = TRUE",
                Integer.class, email
        );
        return enabled != null && enabled > 0;
    }

    @Transactional(readOnly = true)
    public Map<String, Object> securityStatus(String email) {
        User user = users.findByEmail(email).orElseThrow(() -> new ResourceNotFoundException("User not found"));
        Integer failures = jdbc.queryForObject(
                "SELECT COUNT(*) FROM login_attempts WHERE email = ? AND successful = FALSE AND attempted_at > NOW() - INTERVAL '15 minutes'",
                Integer.class, email
        );
        int failedAttempts = failures == null ? 0 : failures;
        Instant lockUntil = null;
        if (failedAttempts >= 5) {
            java.sql.Timestamp latestFailure = jdbc.queryForObject(
                    "SELECT MAX(attempted_at) + INTERVAL '15 minutes' FROM login_attempts " +
                            "WHERE email = ? AND successful = FALSE AND attempted_at > NOW() - INTERVAL '15 minutes'",
                    java.sql.Timestamp.class, email
            );
            lockUntil = latestFailure == null ? null : latestFailure.toInstant();
        }
        Map<String, Object> status = new LinkedHashMap<>();
        status.put("emailVerified", user.isEmailVerified());
        status.put("mfaEnabled", mfaRequired(email));
        status.put("failedAttempts", failedAttempts);
        status.put("maxFailedAttempts", 5);
        status.put("windowMinutes", 15);
        status.put("locked", lockUntil != null && lockUntil.isAfter(Instant.now()));
        status.put("lockUntil", lockUntil);
        return status;
    }

    @Transactional(readOnly = true)
    public void verifyMfa(String email, String code) {
        User user = users.findByEmail(email).orElseThrow(() -> new ResourceNotFoundException("User not found"));
        String secret = jdbc.queryForObject("SELECT secret FROM mfa_secrets WHERE user_id = ? AND enabled = TRUE", String.class, user.getId());
        if (!verifyTotp(secret, code)) throw new IllegalArgumentException("Invalid MFA code");
    }

    private UUID tokenUser(String table, String token) {
        if (token == null || token.isBlank()) throw new IllegalArgumentException("Token is required");
        List<UUID> ids = jdbc.query(
                "SELECT user_id FROM " + table + " WHERE token_hash = ? AND used_at IS NULL AND expires_at > NOW()",
                (row, index) -> row.getObject("user_id", UUID.class),
                hash(token)
        );
        if (ids.isEmpty()) throw new IllegalArgumentException("Token is invalid or expired");
        return ids.get(0);
    }

    private String generateSecret() {
        byte[] bytes = new byte[20];
        new SecureRandom().nextBytes(bytes);
        return base32(bytes);
    }

    private boolean verifyTotp(String secret, String code) {
        if (secret == null || code == null || !code.matches("\\d{6}")) return false;
        long counter = Instant.now().getEpochSecond() / 30;
        for (long offset = -1; offset <= 1; offset++) {
            if (totp(secret, counter + offset).equals(code)) return true;
        }
        return false;
    }

    private String totp(String secret, long counter) {
        try {
            byte[] key = decodeBase32(secret);
            byte[] data = ByteBuffer.allocate(8).putLong(counter).array();
            Mac mac = Mac.getInstance("HmacSHA1");
            mac.init(new SecretKeySpec(key, "HmacSHA1"));
            byte[] digest = mac.doFinal(data);
            int offset = digest[digest.length - 1] & 0xf;
            int binary = ((digest[offset] & 0x7f) << 24)
                    | ((digest[offset + 1] & 0xff) << 16)
                    | ((digest[offset + 2] & 0xff) << 8)
                    | (digest[offset + 3] & 0xff);
            return String.format("%06d", binary % 1_000_000);
        } catch (Exception exception) {
            throw new IllegalStateException("Unable to verify MFA code", exception);
        }
    }

    private String base32(byte[] bytes) {
        final String alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
        StringBuilder result = new StringBuilder();
        int buffer = 0;
        int bits = 0;
        for (byte value : bytes) {
            buffer = (buffer << 8) | (value & 0xff);
            bits += 8;
            while (bits >= 5) {
                result.append(alphabet.charAt((buffer >>> (bits - 5)) & 31));
                bits -= 5;
            }
        }
        if (bits > 0) result.append(alphabet.charAt((buffer << (5 - bits)) & 31));
        return result.toString();
    }

    private byte[] decodeBase32(String value) {
        final String alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
        int buffer = 0;
        int bits = 0;
        java.io.ByteArrayOutputStream output = new java.io.ByteArrayOutputStream();
        for (char character : value.toUpperCase().toCharArray()) {
            int index = alphabet.indexOf(character);
            if (index < 0) continue;
            buffer = (buffer << 5) | index;
            bits += 5;
            if (bits >= 8) {
                output.write((buffer >>> (bits - 8)) & 0xff);
                bits -= 8;
            }
        }
        return output.toByteArray();
    }

    private String hash(String value) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] bytes = digest.digest(value.getBytes(StandardCharsets.UTF_8));
            StringBuilder builder = new StringBuilder();
            for (byte b : bytes) builder.append(String.format("%02x", b));
            return builder.toString();
        } catch (NoSuchAlgorithmException exception) {
            throw new IllegalStateException("SHA-256 unavailable", exception);
        }
    }
}
