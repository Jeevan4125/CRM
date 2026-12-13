package com.nexora.crm.documents.service;

import com.nexora.crm.auth.model.User;
import com.nexora.crm.auth.repository.UserRepository;
import com.nexora.crm.common.exception.ResourceNotFoundException;
import com.nexora.crm.documents.model.*;
import com.nexora.crm.documents.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.Resource;
import org.springframework.core.io.UrlResource;
import org.springframework.data.domain.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.io.InputStream;
import java.nio.file.*;
import java.time.Instant;
import java.util.*;

@Service
@RequiredArgsConstructor
public class DocumentService {
    private static final long MAX_FILE_SIZE = 25L * 1024 * 1024;
    private static final Set<String> ALLOWED_EXTENSIONS = Set.of("pdf", "doc", "docx", "xls", "xlsx", "csv", "txt", "ppt", "pptx", "jpg", "jpeg", "png", "gif", "webp", "zip");
    private static final Set<String> ALLOWED_MIME_PREFIXES = Set.of("application/", "image/");
    private final DocumentRepository documentRepository;
    private final DocumentFolderRepository folderRepository;
    private final DocumentPermissionRepository permissionRepository;
    private final UserRepository userRepository;
    @Value("${documents.storage-dir:./storage/documents}") private String storageDirectory;

    @Transactional(readOnly = true)
    public Page<Map<String, Object>> list(String username, UUID folderId, String search, String type, boolean favorite, boolean deleted, String sort, String direction, int page, int size) {
        User user = user(username);
        String normalizedType = Set.of("documents", "pictures", "music", "videos").contains(type) ? type : "all";
        String property = switch (sort == null ? "createdAt" : sort) {
            case "name" -> "name";
            case "fileSize" -> "fileSize";
            case "fileType" -> "extension";
            case "author" -> "author.lastName";
            default -> "createdAt";
        };
        Sort.Order order = new Sort.Order("desc".equalsIgnoreCase(direction) ? Sort.Direction.DESC : Sort.Direction.ASC, property);
        Pageable pageable = PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 100), Sort.by(order));
        return documentRepository.search(organization(user), deleted, folderId, favorite, normalizedType, text(search), pageable).map(this::toMap);
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> folders(String username, UUID parentId) {
        User user = user(username);
        return folderRepository.findByOrganizationNameAndParentIdOrderByNameAsc(organization(user), parentId).stream().map(this::folderMap).toList();
    }

    @Transactional
    public Map<String, Object> createFolder(String username, String name, UUID parentId) {
        User owner = user(username);
        String cleanName = text(name);
        if (cleanName.isBlank() || cleanName.length() > 180 || cleanName.contains("/") || cleanName.contains("\\")) throw new IllegalArgumentException("Folder name is invalid");
        DocumentFolder parent = parentId == null ? null : folder(parentId, organization(owner));
        if (folderRepository.existsByOrganizationNameAndParentIdAndNameIgnoreCase(organization(owner), parentId, cleanName)) throw new IllegalArgumentException("A folder with this name already exists");
        return folderMap(folderRepository.save(DocumentFolder.builder().organizationName(organization(owner)).name(cleanName).parent(parent).owner(owner).build()));
    }

    @Transactional
    public List<Map<String, Object>> upload(String username, MultipartFile[] files, UUID folderId) {
        User owner = user(username);
        DocumentFolder folder = folderId == null ? null : folder(folderId, organization(owner));
        if (files == null || files.length == 0) throw new IllegalArgumentException("Select at least one file");
        List<Path> written = new ArrayList<>();
        try {
            Path root = rootPath();
            Files.createDirectories(root);
            List<Map<String, Object>> result = new ArrayList<>();
            for (MultipartFile file : files) {
                validateFile(file);
                String original = safeOriginalName(file.getOriginalFilename());
                String extension = extension(original);
                String stored = UUID.randomUUID() + "." + extension;
                Path target = root.resolve(stored).normalize();
                if (!target.getParent().equals(root)) throw new IllegalArgumentException("Invalid storage path");
                try (InputStream input = file.getInputStream()) { Files.copy(input, target); }
                written.add(target);
                Document document = Document.builder().organizationName(organization(owner)).name(original).originalName(original).storedName(stored).storageKey(stored).mimeType(detectMime(file, extension)).extension(extension).fileSize(file.getSize()).folder(folder).owner(owner).author(owner).build();
                result.add(toMap(documentRepository.save(document)));
            }
            return result;
        } catch (IOException | RuntimeException error) {
            written.forEach(path -> { try { Files.deleteIfExists(path); } catch (IOException ignored) { } });
            throw error instanceof RuntimeException runtime ? runtime : new IllegalStateException("Unable to store uploaded files", error);
        }
    }

    @Transactional
    public Map<String, Object> rename(String username, UUID id, String name) {
        Document document = editable(id, username);
        String cleanName = safeOriginalName(name);
        if (cleanName.isBlank()) throw new IllegalArgumentException("File name is required");
        document.setName(cleanName);
        return toMap(documentRepository.save(document));
    }

    @Transactional
    public Map<String, Object> move(String username, UUID id, UUID folderId) {
        Document document = editable(id, username);
        User owner = user(username);
        document.setFolder(folderId == null ? null : folder(folderId, organization(owner)));
        return toMap(documentRepository.save(document));
    }

    @Transactional
    public Map<String, Object> favorite(String username, UUID id, boolean value) {
        Document document = editable(id, username);
        document.setFavorite(value);
        return toMap(documentRepository.save(document));
    }

    @Transactional
    public Map<String, Object> trash(String username, UUID id) {
        Document document = editable(id, username);
        document.setDeleted(true);
        document.setDeletedAt(Instant.now());
        return toMap(documentRepository.save(document));
    }

    @Transactional
    public Map<String, Object> restore(String username, UUID id) {
        Document document = editableDeleted(id, username);
        document.setDeleted(false);
        document.setDeletedAt(null);
        return toMap(documentRepository.save(document));
    }

    @Transactional
    public void permanentlyDelete(String username, UUID id) {
        Document document = editableDeleted(id, username);
        Path path = rootPath().resolve(document.getStorageKey()).normalize();
        if (!path.getParent().equals(rootPath().normalize())) throw new IllegalArgumentException("Invalid storage path");
        try { Files.deleteIfExists(path); } catch (IOException error) { throw new IllegalStateException("Unable to remove stored file", error); }
        documentRepository.delete(document);
    }

    @Transactional
    public void permanentlyDeleteWorkspaceDocuments(String organizationName) {
        List<Document> documents = documentRepository.findAllByOrganizationName(organizationName);
        Path root = rootPath();
        List<Path> paths = documents.stream()
                .map(document -> root.resolve(document.getStorageKey()).normalize())
                .toList();
        for (Path path : paths) {
            if (!path.getParent().equals(root)) throw new IllegalArgumentException("Invalid storage path");
        }
        for (Path path : paths) {
            try {
                Files.deleteIfExists(path);
            } catch (IOException error) {
                throw new IllegalStateException("Unable to remove workspace document files", error);
            }
        }
        documentRepository.deleteAll(documents);
        documentRepository.flush();
    }

    @Transactional(readOnly = true)
    public Resource download(String username, UUID id) {
        Document document = accessible(id, username);
        if (document.isDeleted()) throw new ResourceNotFoundException("Document is in trash");
        try {
            Path path = rootPath().resolve(document.getStorageKey()).normalize();
            if (!path.getParent().equals(rootPath().normalize()) || !Files.exists(path)) throw new ResourceNotFoundException("Stored file not found");
            return new UrlResource(path.toUri());
        } catch (IOException error) { throw new IllegalStateException("Unable to read stored file", error); }
    }

    @Transactional(readOnly = true)
    public String contentType(String username, UUID id) {
        return accessible(id, username).getMimeType();
    }

    @Transactional
    public Map<String, Object> share(String username, UUID id, String email, String permission) {
        Document document = editable(id, username);
        User target = userRepository.findByEmail(text(email)).orElseThrow(() -> new ResourceNotFoundException("User not found"));
        if (!Objects.equals(organization(target), document.getOrganizationName())) throw new IllegalArgumentException("User is outside this workspace");
        String value = permission == null ? "VIEWER" : permission.trim().toUpperCase(Locale.ROOT);
        if (!Set.of("VIEWER", "EDITOR").contains(value)) throw new IllegalArgumentException("Unsupported document permission");
        DocumentPermission sharing = permissionRepository.findByDocumentIdAndUserId(id, target.getId()).orElse(DocumentPermission.builder().document(document).user(target).build());
        sharing.setPermission(value);
        permissionRepository.save(sharing);
        return Map.of("documentId", id, "userId", target.getId(), "email", target.getEmail(), "permission", value);
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> users(String username, String query) {
        String organization = organization(user(username));
        String needle = text(query).toLowerCase(Locale.ROOT);
        return userRepository.findAll().stream().filter(item -> organization.equals(organization(item))).filter(item -> needle.isBlank() || item.getEmail().toLowerCase(Locale.ROOT).contains(needle) || (item.getFirstName() + " " + item.getLastName()).toLowerCase(Locale.ROOT).contains(needle)).limit(20).map(item -> { Map<String, Object> data = new LinkedHashMap<>(); data.put("id", item.getId()); data.put("email", item.getEmail()); data.put("name", item.getFirstName() + " " + item.getLastName()); return data; }).toList();
    }

    private Document editable(UUID id, String username) { Document document = accessible(id, username); if (document.isDeleted()) throw new ResourceNotFoundException("Document is in trash"); requireEditor(document, username); return document; }
    private Document editableDeleted(UUID id, String username) { Document document = accessible(id, username); requireEditor(document, username); return document; }
    private Document accessible(UUID id, String username) { User current = user(username); Document document = documentRepository.findByIdAndOrganizationName(id, organization(current)).orElseThrow(() -> new ResourceNotFoundException("Document not found")); if (!document.getOwner().getId().equals(current.getId()) && permissionRepository.findByDocumentIdAndUserId(id, current.getId()).isEmpty()) throw new org.springframework.security.access.AccessDeniedException("Document access denied"); return document; }
    private void requireEditor(Document document, String username) { User current = user(username); if (document.getOwner().getId().equals(current.getId())) return; DocumentPermission permission = permissionRepository.findByDocumentIdAndUserId(document.getId(), current.getId()).orElseThrow(() -> new org.springframework.security.access.AccessDeniedException("Document access denied")); if (!"EDITOR".equals(permission.getPermission())) throw new org.springframework.security.access.AccessDeniedException("Editor permission is required"); }
    private DocumentFolder folder(UUID id, String organization) { return folderRepository.findByIdAndOrganizationName(id, organization).orElseThrow(() -> new ResourceNotFoundException("Folder not found")); }
    private User user(String username) { return userRepository.findByEmail(username).orElseThrow(() -> new ResourceNotFoundException("User not found")); }
    private String organization(User user) { return user.getOrganizationName() == null || user.getOrganizationName().isBlank() ? "default" : user.getOrganizationName(); }
    private Path rootPath() { return Paths.get(storageDirectory).toAbsolutePath().normalize(); }
    private String text(String value) { return value == null ? "" : value.trim(); }
    private String safeOriginalName(String name) { String clean = StringUtils.getFilename(text(name)); if (clean == null || clean.isBlank() || clean.length() > 255 || clean.contains("\u0000")) throw new IllegalArgumentException("Filename is invalid"); return clean; }
    private String extension(String name) { int dot = name.lastIndexOf('.'); if (dot <= 0 || dot == name.length() - 1) throw new IllegalArgumentException("File extension is required"); String extension = name.substring(dot + 1).toLowerCase(Locale.ROOT); if (!ALLOWED_EXTENSIONS.contains(extension)) throw new IllegalArgumentException("This file type is not supported"); return extension; }
    private void validateFile(MultipartFile file) { if (file == null || file.isEmpty() || file.getSize() > MAX_FILE_SIZE) throw new IllegalArgumentException("Files must be between 1 byte and 25MB"); String extension = extension(safeOriginalName(file.getOriginalFilename())); String contentType = file.getContentType() == null ? "" : file.getContentType().toLowerCase(Locale.ROOT); if (!ALLOWED_MIME_PREFIXES.stream().anyMatch(contentType::startsWith) && !Set.of("text/plain", "text/csv", "application/zip", "application/pdf").contains(contentType)) throw new IllegalArgumentException("This MIME type is not supported"); if ("pdf".equals(extension) && !contentType.contains("pdf")) throw new IllegalArgumentException("PDF MIME type does not match the filename"); }
    private String detectMime(MultipartFile file, String extension) { return file.getContentType() == null || file.getContentType().isBlank() ? switch (extension) { case "pdf" -> "application/pdf"; case "txt" -> "text/plain"; case "csv" -> "text/csv"; default -> "application/octet-stream"; } : file.getContentType(); }
    private Map<String, Object> folderMap(DocumentFolder folder) { Map<String, Object> data = new LinkedHashMap<>(); data.put("id", folder.getId()); data.put("name", folder.getName()); data.put("parentId", folder.getParent() == null ? null : folder.getParent().getId()); data.put("createdAt", folder.getCreatedAt()); data.put("updatedAt", folder.getUpdatedAt()); return data; }
    private Map<String, Object> toMap(Document document) { Map<String, Object> data = new LinkedHashMap<>(); data.put("id", document.getId()); data.put("name", document.getName()); data.put("originalName", document.getOriginalName()); data.put("mimeType", document.getMimeType()); data.put("extension", document.getExtension()); data.put("fileSize", document.getFileSize()); data.put("folderId", document.getFolder() == null ? null : document.getFolder().getId()); data.put("folderName", document.getFolder() == null ? null : document.getFolder().getName()); data.put("author", document.getAuthor().getFirstName() + " " + document.getAuthor().getLastName()); data.put("authorId", document.getAuthor().getId()); data.put("favorite", document.isFavorite()); data.put("deleted", document.isDeleted()); data.put("createdAt", document.getCreatedAt()); data.put("updatedAt", document.getUpdatedAt()); data.put("deletedAt", document.getDeletedAt()); return data; }
}
