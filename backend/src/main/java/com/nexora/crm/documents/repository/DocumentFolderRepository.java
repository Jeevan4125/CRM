package com.nexora.crm.documents.repository;

import com.nexora.crm.documents.model.DocumentFolder;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.*;

public interface DocumentFolderRepository extends JpaRepository<DocumentFolder, UUID> {
    List<DocumentFolder> findByOrganizationNameAndParentIdOrderByNameAsc(String organizationName, UUID parentId);
    Optional<DocumentFolder> findByIdAndOrganizationName(UUID id, String organizationName);
    boolean existsByOrganizationNameAndParentIdAndNameIgnoreCase(String organizationName, UUID parentId, String name);
}
