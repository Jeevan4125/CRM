package com.nexora.crm.subscription.service;

import com.nexora.crm.auth.model.User;
import com.nexora.crm.auth.repository.UserRepository;
import com.nexora.crm.subscription.dto.SubscriptionStatus;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentMatchers;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;

import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.contains;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class SubscriptionServiceTest {
    private static final String SUBSCRIPTION_QUERY =
            "SELECT current_plan, pending_plan, status, requested_at FROM user_subscriptions WHERE user_id = ?";

    @Test
    void paidPlanSelectionRecordsRequestWithoutActivatingPaidPlan() {
        JdbcTemplate jdbc = mock(JdbcTemplate.class);
        UserRepository users = mock(UserRepository.class);
        SubscriptionService service = new SubscriptionService(jdbc, users);
        UUID userId = UUID.randomUUID();
        when(users.findByEmail("person@example.test"))
                .thenReturn(Optional.of(User.builder().id(userId).email("person@example.test").build()));
        SubscriptionStatus expected = new SubscriptionStatus("FREE", "STARTER", "UPGRADE_REQUESTED", null);
        when(jdbc.queryForObject(
                eq(SUBSCRIPTION_QUERY),
                ArgumentMatchers.<RowMapper<SubscriptionStatus>>any(),
                eq(userId))).thenReturn(expected);

        SubscriptionStatus result = service.selectPlan("person@example.test", " starter ");

        assertEquals(expected, result);
        verify(jdbc).update(
                contains("VALUES (?, 'FREE', ?, 'UPGRADE_REQUESTED'"),
                eq(userId),
                eq("STARTER"));
    }

    @Test
    void freePlanActivatesImmediatelyAndClearsPendingRequest() {
        JdbcTemplate jdbc = mock(JdbcTemplate.class);
        UserRepository users = mock(UserRepository.class);
        SubscriptionService service = new SubscriptionService(jdbc, users);
        UUID userId = UUID.randomUUID();
        when(users.findByEmail("person@example.test"))
                .thenReturn(Optional.of(User.builder().id(userId).email("person@example.test").build()));
        SubscriptionStatus expected = new SubscriptionStatus("FREE", null, "ACTIVE", null);
        when(jdbc.queryForObject(
                eq(SUBSCRIPTION_QUERY),
                ArgumentMatchers.<RowMapper<SubscriptionStatus>>any(),
                eq(userId))).thenReturn(expected);

        SubscriptionStatus result = service.selectPlan("person@example.test", "FREE");

        assertEquals(expected, result);
        verify(jdbc).update(contains("pending_plan = NULL"), eq(userId));
    }

    @Test
    void rejectsUnknownPlanWithoutLookingUpUser() {
        JdbcTemplate jdbc = mock(JdbcTemplate.class);
        UserRepository users = mock(UserRepository.class);
        SubscriptionService service = new SubscriptionService(jdbc, users);

        assertThrows(IllegalArgumentException.class,
                () -> service.selectPlan("person@example.test", "ENTERPRISE"));

        verify(users, never()).findByEmail(any());
        verifyNoInteractions(jdbc);
    }
}
