package com.nexora.crm.engagement.controller;

import com.nexora.crm.common.dto.ApiResponse;
import com.nexora.crm.engagement.service.EmailService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import java.security.Principal;
import java.util.*;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class EmailController {
    private final EmailService emailService;

    @PostMapping("/emails/send")
    @PreAuthorize("@rbacService.hasPermission('communication', 'CREATE')")
    public ResponseEntity<ApiResponse<Map<String, Object>>> send(@RequestBody Map<String, Object> payload, Principal principal) {
        return ResponseEntity.status(201).body(ApiResponse.<Map<String, Object>>builder().success(true).message("Email sent").data(emailService.send(principal.getName(), payload)).build());
    }

    @GetMapping("/email-templates")
    @PreAuthorize("@rbacService.hasPermission('communication', 'VIEW')")
    public ResponseEntity<ApiResponse<List<Map<String, Object>>>> templates(Principal principal) {
        return ResponseEntity.ok(ApiResponse.<List<Map<String, Object>>>builder().success(true).message("Email templates retrieved").data(emailService.templates(principal.getName())).build());
    }

    @PostMapping("/email-templates")
    @PreAuthorize("@rbacService.hasPermission('communication', 'MANAGE')")
    public ResponseEntity<ApiResponse<Map<String, Object>>> saveTemplate(@RequestBody Map<String, Object> payload, Principal principal) {
        return ResponseEntity.status(201).body(ApiResponse.<Map<String, Object>>builder().success(true).message("Email template saved").data(emailService.saveTemplate(principal.getName(), payload)).build());
    }
}
