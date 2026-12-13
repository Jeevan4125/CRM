package com.nexora.crm.subscription.dto;

import java.time.Instant;

public record SubscriptionStatus(
        String currentPlan,
        String pendingPlan,
        String status,
        Instant requestedAt
) {}
