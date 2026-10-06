package com.nexora.crm.engagement.model;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;

@Entity
@Table(name = "activities", indexes = {
        @Index(name = "idx_activities_org_created", columnList = "organization_name,created_at"),
        @Index(name = "idx_activities_entity", columnList = "entity_type,entity_id")
})
@Getter @Setter @Builder @NoArgsConstructor @AllArgsConstructor
public class Activity {
    @Id @GeneratedValue(strategy = GenerationType.UUID) private UUID id;
    @Column(name = "organization_name", nullable = false, length = 120) private String organizationName;
    @Column(name = "user_email", nullable = false, length = 160) private String userEmail;
    @Column(nullable = false, length = 60) private String type;
    @Column(nullable = false, length = 180) private String title;
    @Column(length = 2000) private String description;
    @Column(name = "entity_type", length = 60) private String entityType;
    @Column(name = "entity_id") private UUID entityId;
    @JdbcTypeCode(SqlTypes.JSON) @Column(columnDefinition = "jsonb") @Builder.Default private Map<String,Object> metadata = new LinkedHashMap<>();
    @Column(name = "created_at", nullable = false) private Instant createdAt;
    @Column(name = "updated_at", nullable = false) private Instant updatedAt;
    @PrePersist void created() { Instant now = Instant.now(); if (createdAt == null) createdAt = now; updatedAt = now; }
    @PreUpdate void updated() { updatedAt = Instant.now(); }
}
