package com.nexora.crm.engagement.repository;

import com.nexora.crm.engagement.model.Notification;
import org.springframework.data.domain.*;
import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.query.Param;
import java.util.*;

public interface NotificationRepository extends JpaRepository<Notification, UUID> {
    Page<Notification> findByUserIdOrderByCreatedAtDesc(UUID userId, Pageable pageable);
    long countByUserIdAndReadFalse(UUID userId);
    Optional<Notification> findByIdAndUserId(UUID id, UUID userId);
    @Modifying @Query("update Notification n set n.read = true, n.readAt = CURRENT_TIMESTAMP where n.userId = :userId and n.read = false")
    int markAllRead(@Param("userId") UUID userId);
}
