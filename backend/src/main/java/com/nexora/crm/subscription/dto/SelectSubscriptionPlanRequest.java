package com.nexora.crm.subscription.dto;

import jakarta.validation.constraints.NotBlank;

public record SelectSubscriptionPlanRequest(@NotBlank String planCode) {}
