package com.nexora.crm.engagement.repository;

import com.nexora.crm.engagement.model.Activity;
import org.springframework.data.domain.*;
import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.query.Param;
import java.util.*;

public interface ActivityRepository extends JpaRepository<Activity, UUID> {
    Page<Activity> findByOrganizationNameOrderByCreatedAtDesc(String organizationName, Pageable pageable);
    Page<Activity> findByOrganizationNameAndEntityTypeAndEntityIdOrderByCreatedAtDesc(String organizationName, String entityType, UUID entityId, Pageable pageable);
    @Query("select a from Activity a where a.organizationName = :org and a.userEmail = :email and (:type is null or a.type = :type) order by a.createdAt desc")
    Page<Activity> searchAssigned(@Param("org") String org, @Param("email") String email, @Param("type") String type, Pageable pageable);
    @Query("select a from Activity a where a.organizationName = :org and (:type is null or a.type = :type) order by a.createdAt desc")
    Page<Activity> search(@Param("org") String org, @Param("type") String type, Pageable pageable);
}
