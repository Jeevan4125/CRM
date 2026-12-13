package com.nexora.crm.imports.controller;

import com.nexora.crm.common.dto.ApiResponse;
import com.nexora.crm.imports.service.ImportService;
import com.nexora.crm.modules.service.CrmModuleService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.security.Principal;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/imports")
@RequiredArgsConstructor
public class ImportController {

    private final ImportService importService;
    private final CrmModuleService crmModuleService;

    @GetMapping("/modules")
    @PreAuthorize("@crmModuleService.hasPermission('imports', 'IMPORT')")
    public ResponseEntity<ApiResponse<List<Map<String, Object>>>> getModules() {
        return ResponseEntity.ok(ApiResponse.<List<Map<String, Object>>>builder()
                .success(true)
                .message("Import modules retrieved")
                .data(importService.getSupportedModules())
                .build());
    }

    @GetMapping("/templates/{module}")
    @PreAuthorize("@crmModuleService.hasPermission('imports', 'IMPORT')")
    public ResponseEntity<byte[]> downloadTemplate(@PathVariable String module, Principal principal) {
        byte[] csv = importService.downloadTemplate(module, principal.getName());
        HttpHeaders headers = new HttpHeaders();
        headers.add(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + module + "-template.csv\"");
        headers.add(HttpHeaders.CONTENT_TYPE, "text/csv;charset=utf-8");
        return new ResponseEntity<>(csv, headers, HttpStatus.OK);
    }

    @PostMapping("/jobs")
    @PreAuthorize("@crmModuleService.hasPermission('imports', 'IMPORT')")
    public ResponseEntity<ApiResponse<Map<String, Object>>> createImportJob(@RequestBody Map<String, Object> payload, Principal principal) {
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.<Map<String, Object>>builder()
                .success(true)
                .message("Import job created")
                .data(importService.createImportJob(payload, principal.getName()))
                .build());
    }

    @GetMapping("/jobs")
    @PreAuthorize("@crmModuleService.hasPermission('imports', 'IMPORT')")
    public ResponseEntity<ApiResponse<List<Map<String, Object>>>> getJobs(Principal principal) {
        return ResponseEntity.ok(ApiResponse.<List<Map<String, Object>>>builder()
                .success(true)
                .message("Import jobs retrieved")
                .data(importService.listJobs(principal.getName()))
                .build());
    }

    @GetMapping("/jobs/{id}")
    @PreAuthorize("@crmModuleService.hasPermission('imports', 'IMPORT')")
    public ResponseEntity<ApiResponse<Map<String, Object>>> getJob(@PathVariable UUID id, Principal principal) {
        return ResponseEntity.ok(ApiResponse.<Map<String, Object>>builder()
                .success(true)
                .message("Import job retrieved")
                .data(importService.getJob(id, principal.getName()))
                .build());
    }

    @DeleteMapping("/jobs/{id}")
    @PreAuthorize("@crmModuleService.hasPermission('imports', 'IMPORT')")
    public ResponseEntity<ApiResponse<Map<String, Object>>> deleteJob(@PathVariable UUID id, Principal principal) {
        return ResponseEntity.ok(ApiResponse.<Map<String, Object>>builder()
                .success(true)
                .message("Import job deleted")
                .data(importService.deleteJob(id, principal.getName()))
                .build());
    }

    @PostMapping("/jobs/{id}/execute")
    @PreAuthorize("@crmModuleService.hasPermission('imports', 'IMPORT')")
    public ResponseEntity<ApiResponse<Map<String, Object>>> executeJob(@PathVariable UUID id, Principal principal) {
        return ResponseEntity.ok(ApiResponse.<Map<String, Object>>builder()
                .success(true)
                .message("Import job executed")
                .data(importService.executeImportJob(id, principal.getName()))
                .build());
    }
}
