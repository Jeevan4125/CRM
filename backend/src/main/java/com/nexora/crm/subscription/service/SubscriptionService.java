package com.nexora.crm.subscription.service;

import com.nexora.crm.auth.model.User;
import com.nexora.crm.auth.repository.UserRepository;
import com.nexora.crm.common.exception.ResourceNotFoundException;
import com.nexora.crm.subscription.dto.SubscriptionStatus;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.sql.Timestamp;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class SubscriptionService {

    private static final Set<String> PLAN_CODES = Set.of("FREE", "STARTER", "PROFESSIONAL");
    private static final String SUBSCRIPTION_QUERY =
            "SELECT current_plan, pending_plan, status, requested_at FROM user_subscriptions WHERE user_id = ?";

    private final JdbcTemplate jdbc;
    private final UserRepository users;

    @Transactional
    public SubscriptionStatus getSubscription(String email) {
        User user = findUser(email);
        jdbc.update(
                "INSERT INTO user_subscriptions (user_id) VALUES (?) ON CONFLICT (user_id) DO NOTHING",
                user.getId()
        );
        return readSubscription(user.getId());
    }

    @Transactional
    public SubscriptionStatus selectPlan(String email, String planCode) {
        String normalizedPlan = planCode == null ? "" : planCode.trim().toUpperCase(Locale.ROOT);
        if (!PLAN_CODES.contains(normalizedPlan)) {
            throw new IllegalArgumentException("Choose a valid Enzo CRM plan");
        }

        User user = findUser(email);
        UUID userId = user.getId();
        if ("FREE".equals(normalizedPlan)) {
            jdbc.update(
                    "INSERT INTO user_subscriptions (user_id, current_plan, status, updated_at) " +
                            "VALUES (?, 'FREE', 'ACTIVE', NOW()) " +
                            "ON CONFLICT (user_id) DO UPDATE SET current_plan = 'FREE', pending_plan = NULL, " +
                            "status = 'ACTIVE', requested_at = NULL, updated_at = NOW()",
                    userId
            );
        } else {
            jdbc.update(
                    "INSERT INTO user_subscriptions (user_id, current_plan, pending_plan, status, requested_at, updated_at) " +
                            "VALUES (?, 'FREE', ?, 'UPGRADE_REQUESTED', NOW(), NOW()) " +
                            "ON CONFLICT (user_id) DO UPDATE SET pending_plan = EXCLUDED.pending_plan, " +
                            "status = 'UPGRADE_REQUESTED', requested_at = NOW(), updated_at = NOW()",
                    userId, normalizedPlan
            );
        }
        return readSubscription(userId);
    }

    private User findUser(String email) {
        return users.findByEmail(email).orElseThrow(() -> new ResourceNotFoundException("User not found"));
    }

    private SubscriptionStatus readSubscription(UUID userId) {
        return jdbc.queryForObject(SUBSCRIPTION_QUERY, (row, index) -> {
            Timestamp requestedAt = row.getTimestamp("requested_at");
            return new SubscriptionStatus(
                    row.getString("current_plan"),
                    row.getString("pending_plan"),
                    row.getString("status"),
                    requestedAt == null ? null : requestedAt.toInstant()
            );
        }, userId);
    }
}
