package com.nexora.crm.documents.model;

import com.nexora.crm.auth.model.User;
import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "documents", indexes = {
        @Index(name = "idx_documents_org_folder_deleted", columnList = "organization_name,folder_id,is_deleted"),
        @Index(name = "idx_documents_org_created", columnList = "organization_name,created_at")
})
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class Document {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "organization_name", nullable = false, length = 120)
    private String organizationName;
    @Column(nullable = false, length = 255) private String name;
    @Column(name = "original_name", nullable = false, length = 255) private String originalName;
    @Column(name = "stored_name", nullable = false, unique = true, length = 120) private String storedName;
    @Column(name = "storage_key", nullable = false, unique = true, length = 500) private String storageKey;
    @Column(name = "mime_type", nullable = false, length = 160) private String mimeType;
    @Column(nullable = false, length = 20) private String extension;
    @Column(name = "file_size", nullable = false) private long fileSize;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "folder_id")
    private DocumentFolder folder;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "owner_id", nullable = false)
    private User owner;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "author_id", nullable = false)
    private User author;

    @Column(name = "is_favorite", nullable = false) private boolean favorite;
    @Column(name = "is_deleted", nullable = false) private boolean deleted;
    @Column(name = "created_at", nullable = false, updatable = false) private Instant createdAt;
    @Column(name = "updated_at", nullable = false) private Instant updatedAt;
    @Column(name = "deleted_at") private Instant deletedAt;

    @PrePersist
    void createTimestamps() { createdAt = Instant.now(); updatedAt = createdAt; }
    @PreUpdate
    void updateTimestamp() { updatedAt = Instant.now(); }
}
