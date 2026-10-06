package com.nexora.crm.documents.repository;

import com.nexora.crm.documents.model.DocumentPermission;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.*;

public interface DocumentPermissionRepository extends JpaRepository<DocumentPermission, UUID> {
    Optional<DocumentPermission> findByDocumentIdAndUserId(UUID documentId, UUID userId);
    List<DocumentPermission> findByDocumentId(UUID documentId);
}
