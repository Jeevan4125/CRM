package com.nexora.crm.workspace.controller;

import com.nexora.crm.common.dto.ApiResponse;
import com.nexora.crm.workspace.service.WorkspaceService;
import com.nexora.crm.workspace.service.WorkspaceOnboardingService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.security.Principal;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/workspace")
@RequiredArgsConstructor
public class WorkspaceController {

    private final WorkspaceService workspaceService;
    private final WorkspaceOnboardingService onboardingService;

    @GetMapping
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<ApiResponse<Map<String, Object>>> workspace(Principal principal) {
        return ResponseEntity.ok(ApiResponse.<Map<String, Object>>builder()
                .success(true).message("Workspace retrieved").data(workspaceService.currentWorkspace(principal.getName())).build());
    }

    @GetMapping("/memberships")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<ApiResponse<List<Map<String, Object>>>> workspaces(Principal principal) {
        return ResponseEntity.ok(ApiResponse.<List<Map<String, Object>>>builder()
                .success(true).message("Workspaces retrieved").data(workspaceService.workspacesFor(principal.getName())).build());
    }

    @PostMapping
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<ApiResponse<Map<String, Object>>> createWorkspace(
            @RequestBody Map<String, Object> payload, Principal principal) {
        return ResponseEntity.ok(ApiResponse.<Map<String, Object>>builder()
                .success(true).message("Workspace created")
                .data(workspaceService.createWorkspaceFor(principal.getName(), text(payload.get("name"))))
                .build());
    }

    @PatchMapping
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<ApiResponse<Map<String, Object>>> renameWorkspace(
            @RequestBody Map<String, Object> payload, Principal principal) {
        workspaceService.renameWorkspace(principal.getName(), text(payload.get("name")));
        return ResponseEntity.ok(ApiResponse.<Map<String, Object>>builder()
                .success(true).message("Workspace renamed").data(workspaceService.currentWorkspace(principal.getName())).build());
    }

    @PatchMapping("/active")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<ApiResponse<Map<String, Object>>> switchWorkspace(
            @RequestBody Map<String, Object> payload, Principal principal) {
        Object workspaceId = payload.get("workspaceId");
        if (workspaceId == null) throw new IllegalArgumentException("Workspace is required");
        return ResponseEntity.ok(ApiResponse.<Map<String, Object>>builder()
                .success(true).message("Workspace switched")
                .data(workspaceService.switchWorkspace(principal.getName(), UUID.fromString(workspaceId.toString())))
                .build());
    }

    @DeleteMapping("/{workspaceId}")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<ApiResponse<Map<String, Object>>> deleteWorkspace(
            @PathVariable UUID workspaceId, Principal principal) {
        return ResponseEntity.ok(ApiResponse.<Map<String, Object>>builder()
                .success(true).message("Teamspace deleted")
                .data(workspaceService.deleteWorkspace(principal.getName(), workspaceId))
                .build());
    }

    private String text(Object value) {
        return value instanceof String text ? text : "";
    }

    @GetMapping("/onboarding")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<ApiResponse<Map<String, Object>>> onboarding(Principal principal) {
        return ResponseEntity.ok(ApiResponse.<Map<String, Object>>builder()
                .success(true).message("Workspace setup retrieved").data(onboardingService.getSetup(principal.getName())).build());
    }

    @PutMapping("/onboarding")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<ApiResponse<Map<String, Object>>> completeOnboarding(
            @RequestBody Map<String, Object> payload, Principal principal) {
        return ResponseEntity.ok(ApiResponse.<Map<String, Object>>builder()
                .success(true).message("Workspace setup completed").data(onboardingService.complete(principal.getName(), payload)).build());
    }

    @GetMapping("/members")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<ApiResponse<List<Map<String, Object>>>> members(Principal principal) {
        return ResponseEntity.ok(ApiResponse.<List<Map<String, Object>>>builder()
                .success(true).message("Workspace members retrieved").data(workspaceService.members(principal.getName())).build());
    }

    @PostMapping("/invitations")
    @PreAuthorize("@rbacService.hasPermission('users', 'MANAGE')")
    public ResponseEntity<ApiResponse<Map<String, Object>>> invite(@RequestBody Map<String, Object> payload, Principal principal) {
        String email = String.valueOf(payload.getOrDefault("email", ""));
        String role = String.valueOf(payload.getOrDefault("role", "VIEWER"));
        return ResponseEntity.ok(ApiResponse.<Map<String, Object>>builder()
                .success(true).message("Invitation created").data(workspaceService.invite(email, role, principal.getName())).build());
    }

    @GetMapping("/invitations")
    @PreAuthorize("@rbacService.hasPermission('users', 'MANAGE')")
    public ResponseEntity<ApiResponse<List<Map<String, Object>>>> invitations(Principal principal) {
        return ResponseEntity.ok(ApiResponse.<List<Map<String, Object>>>builder()
                .success(true).message("Invitations retrieved").data(workspaceService.invitations(principal.getName())).build());
    }

    @PostMapping("/invitations/{invitationId}/resend")
    @PreAuthorize("@rbacService.hasPermission('users', 'MANAGE')")
    public ResponseEntity<ApiResponse<Map<String, Object>>> resendInvitation(
            @PathVariable UUID invitationId, Principal principal) {
        return ResponseEntity.ok(ApiResponse.<Map<String, Object>>builder()
                .success(true).message("Invitation resent").data(workspaceService.resendInvitation(principal.getName(), invitationId)).build());
    }

    @DeleteMapping("/invitations/{invitationId}")
    @PreAuthorize("@rbacService.hasPermission('users', 'MANAGE')")
    public ResponseEntity<ApiResponse<Void>> revokeInvitation(
            @PathVariable UUID invitationId, Principal principal) {
        workspaceService.revokeInvitation(principal.getName(), invitationId);
        return ResponseEntity.ok(ApiResponse.<Void>builder()
                .success(true).message("Invitation revoked").build());
    }

    @PatchMapping("/members/{memberId}/role")
    @PreAuthorize("@rbacService.hasPermission('users', 'MANAGE')")
    public ResponseEntity<ApiResponse<Void>> updateRole(
            @PathVariable UUID memberId,
            @RequestBody Map<String, Object> payload,
            Principal principal) {
        workspaceService.updateMemberRole(principal.getName(), memberId, String.valueOf(payload.getOrDefault("role", "")));
        return ResponseEntity.ok(ApiResponse.<Void>builder().success(true).message("Member role updated").build());
    }

    @DeleteMapping("/members/{memberId}")
    @PreAuthorize("@rbacService.hasPermission('users', 'MANAGE')")
    public ResponseEntity<ApiResponse<Void>> removeMember(@PathVariable UUID memberId, Principal principal) {
        workspaceService.removeMember(principal.getName(), memberId);
        return ResponseEntity.ok(ApiResponse.<Void>builder().success(true).message("Member removed").build());
    }
}
