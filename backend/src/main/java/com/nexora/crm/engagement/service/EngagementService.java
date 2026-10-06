package com.nexora.crm.engagement.service;

import com.nexora.crm.auth.model.User;
import com.nexora.crm.auth.repository.UserRepository;
import com.nexora.crm.engagement.model.*;
import com.nexora.crm.engagement.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.Instant;
import java.util.*;

@Service
@RequiredArgsConstructor
public class EngagementService {
    private final UserRepository users;
    private final NotificationRepository notifications;
    private final ActivityRepository activities;

    private User user(String email) { return users.findByEmail(email).orElseThrow(() -> new IllegalArgumentException("User not found")); }
    private String org(User user) { return user.getOrganizationName() == null || user.getOrganizationName().isBlank() ? "default" : user.getOrganizationName(); }
    public Map<String,Object> notification(Notification n) { return Map.of("id", n.getId(), "type", n.getType(), "title", n.getTitle(), "message", n.getMessage(), "entityType", n.getEntityType() == null ? "" : n.getEntityType(), "entityId", n.getEntityId() == null ? "" : n.getEntityId(), "read", n.isRead(), "createdAt", n.getCreatedAt()); }
    public Map<String,Object> activity(Activity a) { return Map.of("id", a.getId(), "type", a.getType(), "title", a.getTitle(), "description", a.getDescription() == null ? "" : a.getDescription(), "entityType", a.getEntityType() == null ? "" : a.getEntityType(), "entityId", a.getEntityId() == null ? "" : a.getEntityId(), "userEmail", a.getUserEmail(), "metadata", a.getMetadata(), "createdAt", a.getCreatedAt()); }

    @Transactional(readOnly = true)
    public Page<Map<String,Object>> notifications(String email, Pageable pageable) { User u = user(email); return notifications.findByUserIdOrderByCreatedAtDesc(u.getId(), pageable).map(this::notification); }
    @Transactional(readOnly = true)
    public long unreadCount(String email) { return notifications.countByUserIdAndReadFalse(user(email).getId()); }
    @Transactional
    public Map<String,Object> read(String email, UUID id, boolean read) { User u = user(email); Notification n = notifications.findByIdAndUserId(id, u.getId()).orElseThrow(() -> new NoSuchElementException("Notification not found")); n.setRead(read); n.setReadAt(read ? Instant.now() : null); return notification(notifications.save(n)); }
    @Transactional public int readAll(String email) { return notifications.markAllRead(user(email).getId()); }
    @Transactional public void delete(String email, UUID id) { User u = user(email); notifications.delete(notifications.findByIdAndUserId(id, u.getId()).orElseThrow(() -> new NoSuchElementException("Notification not found"))); }

    @Transactional(readOnly = true)
    public Page<Map<String,Object>> timeline(String email, String entityType, UUID entityId, String type, Pageable pageable) { User u = user(email); String organization = org(u); Page<Activity> page = entityType != null && entityId != null ? activities.findByOrganizationNameAndEntityTypeAndEntityIdOrderByCreatedAtDesc(organization, entityType.toUpperCase(Locale.ROOT), entityId, pageable) : activities.search(organization, type, pageable); return page.map(this::activity); }
    @Transactional public Map<String,Object> addActivity(String email, String type, String title, String description, String entityType, UUID entityId, Map<String,Object> metadata) { User u = user(email); Activity a = Activity.builder().organizationName(org(u)).userEmail(email).type(type).title(title).description(description).entityType(entityType == null ? null : entityType.toUpperCase(Locale.ROOT)).entityId(entityId).metadata(metadata == null ? new LinkedHashMap<>() : metadata).build(); return activity(activities.save(a)); }
    @Transactional public void notifyUser(String email, String type, String title, String message, String entityType, UUID entityId) { User u = user(email); notifications.save(Notification.builder().userId(u.getId()).organizationName(org(u)).type(type).title(title).message(message).entityType(entityType).entityId(entityId).build()); }

    @Transactional(readOnly = true)
    public List<Map<String,Object>> recentActivity(String email) {
        User u = user(email);
        return activities.findByOrganizationNameOrderByCreatedAtDesc(org(u), PageRequest.of(0, 10)).stream().map(this::activity).toList();
    }
}
