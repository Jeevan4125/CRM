package com.nexora.crm.auth.controller;

import com.nexora.crm.auth.service.RolePermissionService;
import com.nexora.crm.common.dto.ApiResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/rbac")
@RequiredArgsConstructor
public class RolePermissionController {
    private final RolePermissionService rolePermissionService;

    @GetMapping("/roles")
    @PreAuthorize("@rbacService.hasPermission('roles', 'MANAGE')")
    public ResponseEntity<ApiResponse<Map<String, Object>>> catalog() {
        return ResponseEntity.ok(ApiResponse.<Map<String, Object>>builder()
                .success(true).message("RBAC catalog retrieved")
                .data(rolePermissionService.catalog()).build());
    }

    @PostMapping("/roles")
    @PreAuthorize("@rbacService.hasPermission('roles', 'MANAGE')")
    public ResponseEntity<ApiResponse<Map<String, Object>>> createRole(@RequestBody Map<String, Object> payload) {
        return ResponseEntity.status(201).body(ApiResponse.<Map<String, Object>>builder()
                .success(true).message("Role created")
                .data(rolePermissionService.createRole(payload)).build());
    }

    @PutMapping("/roles/{roleName}")
    @PreAuthorize("@rbacService.hasPermission('roles', 'MANAGE')")
    public ResponseEntity<ApiResponse<Map<String, Object>>> updateRole(
            @PathVariable String roleName,
            @RequestBody Map<String, Object> payload) {
        return ResponseEntity.ok(ApiResponse.<Map<String, Object>>builder()
                .success(true).message("Role updated")
                .data(rolePermissionService.updateRole(roleName, payload)).build());
    }

    @PutMapping("/roles/{roleName}/permissions")
    @PreAuthorize("@rbacService.hasPermission('roles', 'MANAGE')")
    public ResponseEntity<ApiResponse<Map<String, Object>>> updatePermissions(
            @PathVariable String roleName,
            @RequestBody Map<String, Object> payload) {
        Object value = payload.get("permissions");
        if (!(value instanceof List<?> names)) {
            throw new IllegalArgumentException("Permissions list is required");
        }
        List<String> permissionNames = names.stream().map(String::valueOf).toList();
        return ResponseEntity.ok(ApiResponse.<Map<String, Object>>builder()
                .success(true).message("Role permissions updated")
                .data(rolePermissionService.updatePermissions(roleName, permissionNames)).build());
    }
}
