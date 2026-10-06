package com.nexora.crm.documents.model;

import com.nexora.crm.auth.model.User;
import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "document_permissions", uniqueConstraints = @UniqueConstraint(name = "uq_document_permission", columnNames = {"document_id", "user_id"}))
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class DocumentPermission {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "document_id", nullable = false) private Document document;
    @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "user_id", nullable = false) private User user;
    @Column(nullable = false, length = 20) private String permission;
    @Column(name = "created_at", nullable = false, updatable = false) private Instant createdAt;
    @PrePersist void createTimestamp() { createdAt = Instant.now(); }
}
