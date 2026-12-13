package com.nexora.crm.engagement.controller;

import com.nexora.crm.common.dto.ApiResponse;
import com.nexora.crm.engagement.service.EngagementService;
import com.nexora.crm.engagement.service.SearchService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import java.security.Principal;
import java.util.*;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class EngagementController {
    private final EngagementService engagementService;
    private final SearchService searchService;

    @GetMapping("/notifications")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<ApiResponse<List<Map<String, Object>>>> notifications(@RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "20") int size, Principal principal) {
        var result = engagementService.notifications(principal.getName(), PageRequest.of(page, size));
        return ResponseEntity.ok(ApiResponse.<List<Map<String, Object>>>builder().success(true).message("Notifications retrieved").data(result.getContent()).build());
    }

    @GetMapping("/notifications/unread-count")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<ApiResponse<Map<String,Object>>> unreadCount(Principal principal) {
        return ResponseEntity.ok(ApiResponse.<Map<String,Object>>builder().success(true).message("Unread count retrieved").data(Map.of("count", engagementService.unreadCount(principal.getName()))).build());
    }

    @PatchMapping("/notifications/{id}/read")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<ApiResponse<Map<String, Object>>> markRead(@PathVariable UUID id, Principal principal) {
        return ResponseEntity.ok(ApiResponse.<Map<String, Object>>builder().success(true).message("Notification marked as read").data(engagementService.read(principal.getName(), id, true)).build());
    }

    @PatchMapping("/notifications/{id}/unread")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<ApiResponse<Map<String, Object>>> markUnread(@PathVariable UUID id, Principal principal) {
        return ResponseEntity.ok(ApiResponse.<Map<String, Object>>builder().success(true).message("Notification marked as unread").data(engagementService.read(principal.getName(), id, false)).build());
    }

    @PatchMapping("/notifications/read-all")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<ApiResponse<Map<String,Object>>> readAll(Principal principal) {
        return ResponseEntity.ok(ApiResponse.<Map<String,Object>>builder().success(true).message("All notifications marked as read").data(Map.of("updated", engagementService.readAll(principal.getName()))).build());
    }

    @DeleteMapping("/notifications/{id}")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<ApiResponse<Void>> deleteNotification(@PathVariable UUID id, Principal principal) {
        engagementService.delete(principal.getName(), id);
        return ResponseEntity.ok(ApiResponse.<Void>builder().success(true).message("Notification deleted").build());
    }

    @GetMapping("/search")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<ApiResponse<Map<String, Object>>> search(@RequestParam String q, Principal principal) {
        return ResponseEntity.ok(ApiResponse.<Map<String, Object>>builder().success(true).message("Search completed").data(searchService.search(principal.getName(), q)).build());
    }

    @GetMapping("/timeline")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<ApiResponse<List<Map<String, Object>>>> timeline(@RequestParam(required = false) String entityType, @RequestParam(required = false) UUID entityId, @RequestParam(required = false) String type, @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "30") int size, Principal principal) {
        var result = engagementService.timeline(principal.getName(), entityType, entityId, type, PageRequest.of(page, size));
        return ResponseEntity.ok(ApiResponse.<List<Map<String, Object>>>builder().success(true).message("Timeline retrieved").data(result.getContent()).build());
    }

    @PostMapping("/activities")
    @PreAuthorize("@rbacService.hasPermission(#payload['entityType'] != null ? #payload['entityType'] : 'tasks', 'CREATE')")
    public ResponseEntity<ApiResponse<Map<String, Object>>> addActivity(@RequestBody Map<String,Object> payload, Principal principal) {
        Map<String,Object> item = engagementService.addActivity(principal.getName(), String.valueOf(payload.getOrDefault("type", "NOTE")), String.valueOf(payload.getOrDefault("title", "Activity")), payload.get("description") == null ? null : String.valueOf(payload.get("description")), payload.get("entityType") == null ? null : String.valueOf(payload.get("entityType")), payload.get("entityId") == null ? null : UUID.fromString(String.valueOf(payload.get("entityId"))), payload.get("metadata") instanceof Map ? (Map<String,Object>) payload.get("metadata") : new HashMap<>());
        return ResponseEntity.status(201).body(ApiResponse.<Map<String, Object>>builder().success(true).message("Activity created").data(item).build());
    }
}
