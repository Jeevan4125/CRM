package com.nexora.crm.documents.repository;

import com.nexora.crm.documents.model.Document;
import org.springframework.data.domain.*;
import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.query.Param;

import java.util.*;

public interface DocumentRepository extends JpaRepository<Document, UUID> {
    @Query("""
        select d from Document d left join d.folder f
        where d.organizationName = :org
          and d.deleted = :deleted
          and (:folderId is null or f.id = :folderId)
          and (:favorite = false or d.favorite = true)
          and (:type = 'all' or (:type = 'documents' and d.extension in ('pdf','doc','docx','xls','xlsx','csv','txt','ppt','pptx','zip')) or (:type = 'pictures' and d.extension in ('jpg','jpeg','png','gif','webp')) or (:type = 'music' and d.mimeType like 'audio/%') or (:type = 'videos' and d.mimeType like 'video/%'))
          and (:search = '' or lower(d.name) like lower(concat('%', :search, '%')) or lower(d.originalName) like lower(concat('%', :search, '%')) or lower(d.mimeType) like lower(concat('%', :search, '%')) or lower(concat(d.author.firstName, ' ', d.author.lastName)) like lower(concat('%', :search, '%')) or lower(coalesce(f.name, '')) like lower(concat('%', :search, '%')))
        """)
    Page<Document> search(@Param("org") String organization, @Param("deleted") boolean deleted, @Param("folderId") UUID folderId, @Param("favorite") boolean favorite, @Param("type") String type, @Param("search") String search, Pageable pageable);

    Optional<Document> findByIdAndOrganizationName(UUID id, String organizationName);

    List<Document> findAllByOrganizationName(String organizationName);

    long countByFolderIdAndOrganizationName(UUID folderId, String organizationName);
}
