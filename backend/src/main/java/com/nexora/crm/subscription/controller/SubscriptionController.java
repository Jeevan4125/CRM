package com.nexora.crm.subscription.controller;

import com.nexora.crm.common.dto.ApiResponse;
import com.nexora.crm.subscription.dto.SelectSubscriptionPlanRequest;
import com.nexora.crm.subscription.dto.SubscriptionStatus;
import com.nexora.crm.subscription.service.SubscriptionService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.security.Principal;

@RestController
@RequestMapping("/api/subscription")
@RequiredArgsConstructor
public class SubscriptionController {

    private final SubscriptionService subscriptionService;

    @GetMapping
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<ApiResponse<SubscriptionStatus>> getSubscription(Principal principal) {
        return ResponseEntity.ok(ApiResponse.<SubscriptionStatus>builder()
                .success(true)
                .message("Subscription retrieved")
                .data(subscriptionService.getSubscription(principal.getName()))
                .build());
    }

    @PostMapping
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<ApiResponse<SubscriptionStatus>> selectPlan(
            @Valid @RequestBody SelectSubscriptionPlanRequest request,
            Principal principal
    ) {
        return ResponseEntity.ok(ApiResponse.<SubscriptionStatus>builder()
                .success(true)
                .message("Plan selection recorded")
                .data(subscriptionService.selectPlan(principal.getName(), request.planCode()))
                .build());
    }
}
