package com.nexora.crm.engagement.repository;

import com.nexora.crm.engagement.model.EmailMessage;
import org.springframework.data.domain.*;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.*;

public interface EmailMessageRepository extends JpaRepository<EmailMessage, UUID> {
    Page<EmailMessage> findByOrganizationNameOrderByCreatedAtDesc(String organizationName, Pageable pageable);
    Optional<EmailMessage> findByTrackingId(UUID trackingId);
}
