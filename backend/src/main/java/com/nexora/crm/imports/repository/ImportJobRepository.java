package com.nexora.crm.imports.repository;

import com.nexora.crm.imports.model.ImportJob;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ImportJobRepository extends JpaRepository<ImportJob, UUID> {

    @Query(value = "SELECT * FROM import_jobs WHERE organization_name = :organizationName ORDER BY created_at DESC", nativeQuery = true)
    List<ImportJob> findByOrganizationNameOrderByCreatedAtDesc(@Param("organizationName") String organizationName);

    @Query(value = "SELECT * FROM import_jobs WHERE id = :id AND organization_name = :organizationName", nativeQuery = true)
    Optional<ImportJob> findByIdAndOrganizationName(@Param("id") UUID id, @Param("organizationName") String organizationName);
}
