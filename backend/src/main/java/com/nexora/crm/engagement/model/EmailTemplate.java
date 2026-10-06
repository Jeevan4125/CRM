package com.nexora.crm.engagement.model;

import jakarta.persistence.*;
import lombok.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "email_templates", indexes = {
        @Index(name = "idx_email_templates_org", columnList = "organization_name,created_at")
})
@Getter @Setter @Builder @NoArgsConstructor @AllArgsConstructor
public class EmailTemplate {
    @Id @GeneratedValue(strategy = GenerationType.UUID) private UUID id;
    @Column(name = "organization_name", nullable = false, length = 120) private String organizationName;
    @Column(name = "created_by", nullable = false, length = 160) private String createdBy;
    @Column(nullable = false, length = 120) private String name;
    @Column(nullable = false, length = 255) private String subject;
    @Column(nullable = false, columnDefinition = "text") private String body;
    @Column(name = "created_at", nullable = false) private Instant createdAt;
    @PrePersist void created() { if (createdAt == null) createdAt = Instant.now(); }
}
