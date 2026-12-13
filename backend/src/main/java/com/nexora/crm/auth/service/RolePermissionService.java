package com.nexora.crm.auth.service;

import com.nexora.crm.auth.model.Permission;
import com.nexora.crm.auth.model.Role;
import com.nexora.crm.auth.repository.PermissionRepository;
import com.nexora.crm.auth.repository.RoleRepository;
import com.nexora.crm.common.exception.ResourceNotFoundException;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class RolePermissionService {
    private static final Set<String> SUPER_ADMIN_ONLY_PERMISSIONS = Set.of(
            "SETTINGS_MANAGE", "SECURITY_MANAGE", "INTEGRATION_MANAGE");

    private final RoleRepository roles;
    private final PermissionRepository permissions;
    private final RbacService rbacService;

    @Transactional(readOnly = true)
    public Map<String, Object> catalog() {
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("roles", roles.findAll().stream()
                .sorted((left, right) -> left.getName().compareToIgnoreCase(right.getName()))
                .map(this::roleResponse)
                .toList());
        result.put("permissions", permissions.findAll().stream()
                .sorted((left, right) -> left.getName().compareToIgnoreCase(right.getName()))
                .map(permission -> {
                    Map<String, Object> item = new LinkedHashMap<>();
                    item.put("id", permission.getId());
                    item.put("name", permission.getName());
                    item.put("description", permission.getDescription());
                    item.put("module", permission.getModule());
                    item.put("action", permission.getAction());
                    return item;
                }).toList());
        return result;
    }

    @Transactional
    public Map<String, Object> createRole(Map<String, Object> payload) {
        String name = text(payload.get("name")).toUpperCase().replace(' ', '_');
        if (name.isBlank()) throw new IllegalArgumentException("Role name is required");
        if (roles.findByName(name).isPresent()) throw new IllegalArgumentException("Role already exists");
        String dataScope = text(payload.get("dataScope")).toUpperCase();
        if (!Set.of("SYSTEM", "TEAM", "ASSIGNED").contains(dataScope)) {
            throw new IllegalArgumentException("Data scope must be SYSTEM, TEAM, or ASSIGNED");
        }
        requireSuperAdminForSystemScope(dataScope);
        Role role = Role.builder()
                .name(name)
                .description(text(payload.get("description")))
                .dataScope(dataScope)
                .systemRole(false)
                .permissions(Set.of())
                .build();
        return roleResponse(roles.save(role));
    }

    @Transactional
    public Map<String, Object> updateRole(String roleName, Map<String, Object> payload) {
        Role role = roles.findByName(roleName).orElseThrow(() -> new ResourceNotFoundException("Role not found"));
        if (payload.containsKey("description")) role.setDescription(text(payload.get("description")));
        if (payload.containsKey("dataScope")) {
            String dataScope = text(payload.get("dataScope")).toUpperCase();
            if (!Set.of("SYSTEM", "TEAM", "ASSIGNED").contains(dataScope)) {
                throw new IllegalArgumentException("Data scope must be SYSTEM, TEAM, or ASSIGNED");
            }
            requireSuperAdminForSystemScope(dataScope);
            role.setDataScope(dataScope);
        }
        return roleResponse(roles.save(role));
    }

    @Transactional
    public Map<String, Object> updatePermissions(String roleName, List<String> permissionNames) {
        Role role = roles.findByName(roleName).orElseThrow(() -> new ResourceNotFoundException("Role not found"));
        if (role.isSystemRole()) {
            throw new IllegalArgumentException("System roles cannot have permissions removed");
        }
        Set<Permission> selected = permissionNames.stream()
                .map(name -> permissions.findByName(name)
                        .orElseThrow(() -> new IllegalArgumentException("Permission does not exist: " + name)))
                .collect(Collectors.toSet());
        if (!rbacService.isSuperAdmin() && selected.stream()
                .anyMatch(permission -> SUPER_ADMIN_ONLY_PERMISSIONS.contains(permission.getName()))) {
            throw new IllegalArgumentException("Only a Super Admin can grant system-level permissions");
        }
        role.setPermissions(selected);
        return roleResponse(roles.save(role));
    }

    private Map<String, Object> roleResponse(Role role) {
        Map<String, Object> item = new LinkedHashMap<>();
        item.put("id", role.getId());
        item.put("name", role.getName());
        item.put("description", role.getDescription());
        item.put("dataScope", role.getDataScope());
        item.put("systemRole", role.isSystemRole());
        item.put("permissions", role.getPermissions().stream()
                .map(Permission::getName)
                .sorted()
                .toList());
        return item;
    }

    private String text(Object value) {
        return value == null ? "" : value.toString().trim();
    }

    private void requireSuperAdminForSystemScope(String dataScope) {
        if ("SYSTEM".equals(dataScope) && !rbacService.isSuperAdmin()) {
            throw new IllegalArgumentException("Only a Super Admin can grant SYSTEM data scope");
        }
    }
}
