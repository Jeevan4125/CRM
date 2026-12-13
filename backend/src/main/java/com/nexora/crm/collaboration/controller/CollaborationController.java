package com.nexora.crm.collaboration.controller;

import com.nexora.crm.collaboration.service.CollaborationService;
import com.nexora.crm.common.dto.ApiResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.security.Principal;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/collaboration")
@RequiredArgsConstructor
public class CollaborationController {

    private final CollaborationService collaborationService;

    @GetMapping("/comments")
    @PreAuthorize("@rbacService.hasPermission(#entityType, 'VIEW')")
    public ResponseEntity<ApiResponse<List<Map<String, Object>>>> comments(
            @RequestParam String entityType,
            @RequestParam UUID entityId,
            Principal principal) {
        return ResponseEntity.ok(ApiResponse.<List<Map<String, Object>>>builder()
                .success(true).message("Comments retrieved")
                .data(collaborationService.comments(principal.getName(), entityType, entityId)).build());
    }

    @PostMapping("/comments")
    @PreAuthorize("@rbacService.hasPermission(#payload['entityType'], 'CREATE')")
    public ResponseEntity<ApiResponse<Map<String, Object>>> createComment(
            @RequestBody Map<String, Object> payload,
            Principal principal) {
        UUID entityId = UUID.fromString(String.valueOf(payload.get("entityId")));
        String entityType = String.valueOf(payload.get("entityType"));
        return ResponseEntity.ok(ApiResponse.<Map<String, Object>>builder()
                .success(true).message("Comment created")
                .data(collaborationService.createComment(principal.getName(), entityType, entityId, payload)).build());
    }

    @PutMapping("/comments/{id}")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<ApiResponse<Map<String, Object>>> updateComment(
            @PathVariable UUID id,
            @RequestBody Map<String, Object> payload,
            Principal principal) {
        return ResponseEntity.ok(ApiResponse.<Map<String, Object>>builder()
                .success(true).message("Comment updated")
                .data(collaborationService.updateComment(principal.getName(), id, String.valueOf(payload.getOrDefault("body", "")))).build());
    }

    @DeleteMapping("/comments/{id}")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<ApiResponse<Void>> deleteComment(@PathVariable UUID id, Principal principal) {
        collaborationService.deleteComment(principal.getName(), id);
        return ResponseEntity.ok(ApiResponse.<Void>builder().success(true).message("Comment deleted").build());
    }

    @GetMapping("/audit")
    @PreAuthorize("@rbacService.hasPermission(#entityType, 'VIEW')")
    public ResponseEntity<ApiResponse<List<Map<String, Object>>>> audit(
            @RequestParam String entityType,
            @RequestParam(required = false) UUID entityId,
            Principal principal) {
        return ResponseEntity.ok(ApiResponse.<List<Map<String, Object>>>builder()
                .success(true).message("Audit history retrieved")
                .data(collaborationService.audit(principal.getName(), entityType, entityId)).build());
    }
}
