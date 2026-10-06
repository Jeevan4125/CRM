package com.nexora.crm.engagement.repository;

import com.nexora.crm.engagement.model.EmailTemplate;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.*;

public interface EmailTemplateRepository extends JpaRepository<EmailTemplate, UUID> {
    List<EmailTemplate> findByOrganizationNameOrderByCreatedAtDesc(String organizationName);
}
