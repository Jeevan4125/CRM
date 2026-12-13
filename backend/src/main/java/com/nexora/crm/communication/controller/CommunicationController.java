package com.nexora.crm.communication.controller;

import com.nexora.crm.common.dto.ApiResponse;
import com.nexora.crm.communication.service.CommunicationService;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.security.Principal;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/communication")
@RequiredArgsConstructor
public class CommunicationController {

    private final CommunicationService communicationService;

    @Value("${app.webhook-secret:change-me}")
    private String webhookSecret;

    @GetMapping("/channels")
    @PreAuthorize("@rbacService.hasPermission('communication', 'VIEW')")
    public ResponseEntity<ApiResponse<List<Map<String, Object>>>> channels(Principal principal) {
        return ResponseEntity.ok(ApiResponse.<List<Map<String, Object>>>builder()
                .success(true).message("Channels retrieved").data(communicationService.channels(principal.getName())).build());
    }

    @PostMapping("/channels")
    @PreAuthorize("@rbacService.hasPermission('communication', 'MANAGE')")
    public ResponseEntity<ApiResponse<Map<String, Object>>> createChannel(@RequestBody Map<String, Object> payload, Principal principal) {
        return ResponseEntity.ok(ApiResponse.<Map<String, Object>>builder()
                .success(true).message("Channel configured").data(communicationService.createChannel(principal.getName(), payload)).build());
    }

    @PostMapping("/send")
    @PreAuthorize("@rbacService.hasPermission('communication', 'CREATE')")
    public ResponseEntity<ApiResponse<Map<String, Object>>> send(@RequestBody Map<String, Object> payload, Principal principal) {
        String channelType = String.valueOf(payload.getOrDefault("channelType", "EMAIL")).toUpperCase();
        Map<String, Object> result = "EMAIL".equals(channelType)
                ? communicationService.sendEmail(principal.getName(), payload)
                : communicationService.sendChannel(principal.getName(), payload);
        return ResponseEntity.ok(ApiResponse.<Map<String, Object>>builder()
                .success(true).message("Message sent").data(result).build());
    }

    @GetMapping("/messages")
    @PreAuthorize("@rbacService.hasPermission('communication', 'VIEW')")
    public ResponseEntity<ApiResponse<List<Map<String, Object>>>> messages(Principal principal) {
        return ResponseEntity.ok(ApiResponse.<List<Map<String, Object>>>builder()
                .success(true).message("Messages retrieved").data(communicationService.messages(principal.getName())).build());
    }

    @PostMapping("/inbound")
    public ResponseEntity<ApiResponse<Void>> inbound(
            @RequestHeader(value = "X-Nexora-Webhook-Secret", required = false) String secret,
            @RequestBody Map<String, Object> payload) {
        if (!webhookSecret.equals(secret)) {
            return ResponseEntity.status(401).build();
        }
        communicationService.ingestInbound(String.valueOf(payload.get("workspaceEmail")), payload);
        return ResponseEntity.ok(ApiResponse.<Void>builder().success(true).message("Inbound message stored").build());
    }

    @GetMapping("/track/{trackingId}")
    public ResponseEntity<byte[]> track(@PathVariable UUID trackingId) {
        communicationService.trackEmail(trackingId);
        byte[] gif = new byte[] {
                71, 73, 70, 56, 57, 97, 1, 0, 1, 0, (byte) 128, 0, 0, 0, 0, 0,
                (byte) 255, (byte) 255, (byte) 255, 33, (byte) 249, 4, 1, 0, 0, 0, 0,
                44, 0, 0, 0, 0, 1, 0, 1, 0, 0, 2, 2, 68, 1, 0, 59
        };
        return ResponseEntity.ok()
                .header(HttpHeaders.CACHE_CONTROL, "no-store")
                .contentType(MediaType.IMAGE_GIF)
                .body(gif);
    }
}
