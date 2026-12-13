package com.nexora.crm.engagement.model;

import jakarta.persistence.*;
import lombok.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "email_messages", indexes = {
        @Index(name = "idx_email_org_created", columnList = "organization_name,created_at")
})
@Getter @Setter @Builder @NoArgsConstructor @AllArgsConstructor
public class EmailMessage {
    @Id @GeneratedValue(strategy = GenerationType.UUID) private UUID id;
    @Column(name = "organization_name", nullable = false, length = 120) private String organizationName;
    @Column(name = "sender_email", nullable = false, length = 160) private String senderEmail;
    @Column(nullable = false, length = 2000) private String recipients;
    @Column(length = 2000) private String cc;
    @Column(length = 2000) private String bcc;
    @Column(nullable = false, length = 255) private String subject;
    @Column(nullable = false, columnDefinition = "text") private String body;
    @Column(nullable = false, length = 30) private String status;
    @Column(name = "entity_type", length = 60) private String entityType;
    @Column(name = "entity_id") private UUID entityId;
    @Column(name = "tracking_id", unique = true) private UUID trackingId;
    @Column(name = "opened_at") private Instant openedAt;
    @Column(name = "click_count", nullable = false) private int clickCount;
    @Column(name = "created_at", nullable = false) private Instant createdAt;
    @PrePersist void created() { if (createdAt == null) createdAt = Instant.now(); }
}
