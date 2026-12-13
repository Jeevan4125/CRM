package com.nexora.crm.documents.controller;

import com.nexora.crm.common.dto.ApiResponse;
import com.nexora.crm.documents.service.DocumentService;
import lombok.RequiredArgsConstructor;
import org.springframework.core.io.Resource;
import org.springframework.http.*;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.security.Principal;
import java.util.*;

@RestController
@RequestMapping("/api/documents")
@RequiredArgsConstructor
public class DocumentController {
    private final DocumentService service;

    @GetMapping
    @PreAuthorize("@rbacService.hasPermission('documents', 'VIEW')")
    public ApiResponse<List<Map<String, Object>>> list(Principal principal, @RequestParam(required = false) UUID folderId, @RequestParam(defaultValue = "") String search, @RequestParam(defaultValue = "all") String type, @RequestParam(defaultValue = "false") boolean favorite, @RequestParam(defaultValue = "false") boolean deleted, @RequestParam(defaultValue = "createdAt") String sort, @RequestParam(defaultValue = "desc") String direction, @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "25") int size) {
        var result = service.list(principal.getName(), folderId, search, type, favorite, deleted, sort, direction, page, size);
        return ApiResponse.<List<Map<String, Object>>>builder().success(true).message("Documents retrieved").data(result.getContent()).totalCount(result.getTotalElements()).totalPages(result.getTotalPages()).pageNumber(result.getNumber()).pageSize(result.getSize()).build();
    }

    @GetMapping("/folders")
    @PreAuthorize("@rbacService.hasPermission('documents', 'VIEW')")
    public ApiResponse<List<Map<String, Object>>> folders(Principal principal, @RequestParam(required = false) UUID parentId) { return ApiResponse.<List<Map<String, Object>>>builder().success(true).message("Folders retrieved").data(service.folders(principal.getName(), parentId)).build(); }

    @PostMapping("/folders")
    @PreAuthorize("@rbacService.hasPermission('documents', 'CREATE')")
    public ApiResponse<Map<String, Object>> createFolder(Principal principal, @RequestBody Map<String, Object> payload) { UUID parentId = payload.get("parentId") == null || String.valueOf(payload.get("parentId")).isBlank() ? null : UUID.fromString(String.valueOf(payload.get("parentId"))); return ApiResponse.<Map<String, Object>>builder().success(true).message("Folder created").data(service.createFolder(principal.getName(), String.valueOf(payload.get("name")), parentId)).build(); }

    @PostMapping(value = "/upload", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("@rbacService.hasPermission('documents', 'CREATE')")
    public ApiResponse<List<Map<String, Object>>> upload(Principal principal, @RequestPart("files") org.springframework.web.multipart.MultipartFile[] files, @RequestParam(required = false) UUID folderId) { return ApiResponse.<List<Map<String, Object>>>builder().success(true).message("Files uploaded").data(service.upload(principal.getName(), files, folderId)).build(); }

    @PatchMapping("/{id}")
    @PreAuthorize("@rbacService.hasPermission('documents', 'UPDATE')")
    public ApiResponse<Map<String, Object>> rename(Principal principal, @PathVariable UUID id, @RequestBody Map<String, Object> payload) { return ApiResponse.<Map<String, Object>>builder().success(true).message("Document renamed").data(service.rename(principal.getName(), id, String.valueOf(payload.get("name")))).build(); }
    @PatchMapping("/{id}/folder")
    @PreAuthorize("@rbacService.hasPermission('documents', 'UPDATE')")
    public ApiResponse<Map<String, Object>> move(Principal principal, @PathVariable UUID id, @RequestBody Map<String, Object> payload) { UUID folderId = payload.get("folderId") == null || String.valueOf(payload.get("folderId")).isBlank() ? null : UUID.fromString(String.valueOf(payload.get("folderId"))); return ApiResponse.<Map<String, Object>>builder().success(true).message("Document moved").data(service.move(principal.getName(), id, folderId)).build(); }
    @PatchMapping("/{id}/favorite")
    @PreAuthorize("@rbacService.hasPermission('documents', 'UPDATE')")
    public ApiResponse<Map<String, Object>> favorite(Principal principal, @PathVariable UUID id, @RequestBody Map<String, Object> payload) { return ApiResponse.<Map<String, Object>>builder().success(true).message("Favorite updated").data(service.favorite(principal.getName(), id, Boolean.parseBoolean(String.valueOf(payload.getOrDefault("favorite", false))))).build(); }
    @PostMapping("/{id}/restore")
    @PreAuthorize("@rbacService.hasPermission('documents', 'UPDATE')")
    public ApiResponse<Map<String, Object>> restore(Principal principal, @PathVariable UUID id) { return ApiResponse.<Map<String, Object>>builder().success(true).message("Document restored").data(service.restore(principal.getName(), id)).build(); }
    @DeleteMapping("/{id}")
    @PreAuthorize("@rbacService.hasPermission('documents', 'DELETE')")
    public ApiResponse<Map<String, Object>> trash(Principal principal, @PathVariable UUID id) { return ApiResponse.<Map<String, Object>>builder().success(true).message("Document moved to trash").data(service.trash(principal.getName(), id)).build(); }
    @DeleteMapping("/{id}/permanent")
    @PreAuthorize("@rbacService.hasPermission('documents', 'DELETE')")
    public ApiResponse<Void> permanent(Principal principal, @PathVariable UUID id) { service.permanentlyDelete(principal.getName(), id); return ApiResponse.<Void>builder().success(true).message("Document permanently deleted").build(); }
    @PostMapping("/{id}/share")
    @PreAuthorize("@rbacService.hasPermission('documents', 'UPDATE')")
    public ApiResponse<Map<String, Object>> share(Principal principal, @PathVariable UUID id, @RequestBody Map<String, Object> payload) { return ApiResponse.<Map<String, Object>>builder().success(true).message("Document shared").data(service.share(principal.getName(), id, String.valueOf(payload.get("email")), String.valueOf(payload.getOrDefault("permission", "VIEWER")))).build(); }
    @GetMapping("/users")
    @PreAuthorize("@rbacService.hasPermission('documents', 'VIEW')")
    public ApiResponse<List<Map<String, Object>>> users(Principal principal, @RequestParam(defaultValue = "") String q) { return ApiResponse.<List<Map<String, Object>>>builder().success(true).message("Users retrieved").data(service.users(principal.getName(), q)).build(); }

    @GetMapping("/{id}/download")
    @PreAuthorize("@rbacService.hasPermission('documents', 'VIEW')")
    public ResponseEntity<Resource> download(Principal principal, @PathVariable UUID id, @RequestParam(defaultValue = "false") boolean inline) { var resource = service.download(principal.getName(), id); MediaType mediaType; try { mediaType = MediaType.parseMediaType(service.contentType(principal.getName(), id)); } catch (IllegalArgumentException error) { mediaType = MediaType.APPLICATION_OCTET_STREAM; } ContentDisposition disposition = (inline ? ContentDisposition.inline() : ContentDisposition.attachment()).filename(resource.getFilename() == null ? "document" : resource.getFilename()).build(); return ResponseEntity.ok().contentType(mediaType).header(HttpHeaders.CONTENT_DISPOSITION, disposition.toString()).body(resource); }
}
