package com.nexora.crm.auth.service;

import com.nexora.crm.auth.model.Permission;
import com.nexora.crm.auth.model.Role;
import com.nexora.crm.auth.model.User;
import com.nexora.crm.auth.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;

import java.util.Locale;
import java.util.HashSet;
import java.util.Set;

@Service("rbacService")
@RequiredArgsConstructor
public class RbacService {
    private final UserRepository users;

    public boolean hasPermission(String module, String action) {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null || !authentication.isAuthenticated()) return false;
        User user = users.findByEmail(authentication.getName()).orElse(null);
        if (user == null) return false;
        if (isSuperAdmin(user)) return true;
        String normalizedModule = module == null ? "" : module.trim().toLowerCase(Locale.ROOT);
        if (Set.of("settings", "security", "integrations").contains(normalizedModule)) return false;
        if ("reports".equalsIgnoreCase(module) && "VIEW".equalsIgnoreCase(action)
                && "ASSIGNED".equals(dataScope(user))) return false;
        Set<String> permissionNames = permissionNames(module, action);
        return user.getRoles().stream()
                .flatMap(role -> role.getPermissions().stream())
                .map(Permission::getName)
                .anyMatch(permissionNames::contains);
    }

    public boolean hasDashboardPermission() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null || !authentication.isAuthenticated()) return false;
        User user = users.findByEmail(authentication.getName()).orElse(null);
        if (user == null) return false;
        if (isSuperAdmin(user)) return true;
        Set<String> dashboardPermissions = permissionNames("reports", "VIEW");
        return user.getRoles().stream()
                .flatMap(role -> role.getPermissions().stream())
                .map(Permission::getName)
                .anyMatch(dashboardPermissions::contains);
    }

    public String dataScope(String email) {
        User user = users.findByEmail(email).orElse(null);
        return user == null ? "ASSIGNED" : dataScope(user);
    }

    public boolean isSuperAdmin() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null || !authentication.isAuthenticated()) return false;
        return users.findByEmail(authentication.getName()).map(this::isSuperAdmin).orElse(false);
    }

    private String dataScope(User user) {
        if (isSuperAdmin(user)) return "SYSTEM";
        String scope = "ASSIGNED";
        for (Role role : user.getRoles()) {
            String roleScope = role.getDataScope();
            if ("SYSTEM".equals(roleScope)) return "TEAM";
            if ("TEAM".equals(roleScope)) scope = "TEAM";
        }
        return scope;
    }

    private boolean isSuperAdmin(User user) {
        return user.getRoles().stream().anyMatch(role -> "SUPER_ADMIN".equals(role.getName()));
    }

    private Set<String> permissionNames(String module, String action) {
        String normalizedModule = module == null ? "" : module.trim().toLowerCase(Locale.ROOT);
        String normalizedAction = action == null ? "" : action.trim().toUpperCase(Locale.ROOT);
        if ("imports".equals(normalizedModule) && "IMPORT".equals(normalizedAction)) {
            return Set.of("IMPORT_DATA");
        }
        if ("roles".equals(normalizedModule) && "MANAGE".equals(normalizedAction)) {
            return Set.of("ROLE_MANAGE");
        }
        if ("users".equals(normalizedModule) && "MANAGE".equals(normalizedAction)) {
            return Set.of("USER_MANAGE");
        }
        if ("settings".equals(normalizedModule) && "MANAGE".equals(normalizedAction)) {
            return Set.of("SETTINGS_MANAGE");
        }
        if ("security".equals(normalizedModule) && "MANAGE".equals(normalizedAction)) {
            return Set.of("SECURITY_MANAGE");
        }
        if ("integrations".equals(normalizedModule) && "MANAGE".equals(normalizedAction)) {
            return Set.of("INTEGRATION_MANAGE");
        }
        if ("workflow".equals(normalizedModule) && "MANAGE".equals(normalizedAction)) {
            return Set.of("WORKFLOW_MANAGE");
        }
        String moduleName = switch (normalizedModule) {
            case "companies" -> "COMPANY";
            case "contacts" -> "CONTACT";
            case "deals" -> "DEAL";
            case "leads" -> "LEAD";
            case "invoices" -> "INVOICE";
            case "tasks" -> "TASK";
            case "calls" -> "CALL";
            case "meetings" -> "MEETING";
            case "products" -> "PRODUCT";
            case "quotes" -> "QUOTE";
            case "payments" -> "PAYMENT";
            case "tickets" -> "TICKET";
            case "campaigns" -> "CAMPAIGN";
            case "reports" -> "REPORT";
            default -> normalizedModule.toUpperCase(Locale.ROOT);
        };
        String canonicalAction = "UPDATE".equals(normalizedAction) ? "EDIT" : normalizedAction;
        Set<String> names = new HashSet<>();
        names.add(moduleName + "_" + canonicalAction);
        names.add(moduleName + "_" + normalizedAction);
        if ("UPDATE".equals(normalizedAction) || "EDIT".equals(normalizedAction)) {
            names.add(moduleName + "_UPDATE");
        }
        return names;
    }
}
