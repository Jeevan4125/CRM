package com.nexora.crm.engagement.service;

import com.nexora.crm.auth.model.User;
import com.nexora.crm.auth.repository.UserRepository;
import com.nexora.crm.auth.service.RbacService;
import com.nexora.crm.modules.model.CrmRecord;
import com.nexora.crm.modules.repository.CrmRecordRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import java.util.*;

@Service
@RequiredArgsConstructor
public class SearchService {
    private final CrmRecordRepository records;
    private final UserRepository users;
    private final RbacService rbacService;

    public Map<String, Object> search(String email, String query) {
        String trimmedQuery = query == null ? "" : query.trim();
        if (trimmedQuery.isBlank()) {
            return Map.of("query", "", "results", Map.of());
        }

        User user = users.findByEmail(email).orElse(null);
        String org = user == null || user.getOrganizationName() == null || user.getOrganizationName().isBlank()
                ? "default"
                : user.getOrganizationName();

        List<CrmRecord> found = records.globalSearch(
                org, rbacService.dataScope(email), email, trimmedQuery, PageRequest.of(0, 50));
        Map<String, List<Map<String, Object>>> grouped = new LinkedHashMap<>();
        for (CrmRecord record : found) {
            grouped.computeIfAbsent(record.getModule(), ignored -> new ArrayList<>())
                    .add(Map.of("id", record.getId(), "module", record.getModule(), "label", label(record), "data", record.getData()));
        }
        return Map.of("query", trimmedQuery, "results", grouped);
    }

    private String label(CrmRecord record) {
        Map<String, Object> data = record.getData() == null ? Map.of() : record.getData();
        return String.valueOf(data.getOrDefault("name",
                data.getOrDefault("title",
                        data.getOrDefault("subject",
                                data.getOrDefault("invoiceNumber", record.getId())))));
    }
}
