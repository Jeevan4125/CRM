package com.nexora.crm.engagement.model;

import jakarta.persistence.*;
import lombok.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "notifications", indexes = {
        @Index(name = "idx_notifications_user_read", columnList = "user_id,is_read,created_at"),
        @Index(name = "idx_notifications_org", columnList = "organization_name,created_at")
})
@Getter @Setter @Builder @NoArgsConstructor @AllArgsConstructor
public class Notification {
    @Id @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;
    @Column(name = "user_id", nullable = false) private UUID userId;
    @Column(name = "organization_name", nullable = false, length = 120) private String organizationName;
    @Column(nullable = false, length = 60) private String type;
    @Column(nullable = false, length = 180) private String title;
    @Column(nullable = false, length = 1000) private String message;
    @Column(name = "entity_type", length = 60) private String entityType;
    @Column(name = "entity_id") private UUID entityId;
    @Column(name = "is_read", nullable = false) @Builder.Default private boolean read = false;
    @Column(name = "created_at", nullable = false) private Instant createdAt;
    @Column(name = "read_at") private Instant readAt;
    @PrePersist void created() { if (createdAt == null) createdAt = Instant.now(); }
}
