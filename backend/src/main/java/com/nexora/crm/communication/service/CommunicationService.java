package com.nexora.crm.communication.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.nexora.crm.common.security.MessageEncryptionService;
import com.nexora.crm.engagement.repository.EmailMessageRepository;
import com.nexora.crm.engagement.service.EmailService;
import com.nexora.crm.workspace.service.WorkspaceService;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class CommunicationService {

    private final JdbcTemplate jdbc;
    private final WorkspaceService workspaceService;
    private final EmailService emailService;
    private final EmailMessageRepository emailMessages;
    private final ObjectMapper objectMapper;
    private final MessageEncryptionService messageEncryption;

    @Value("${twilio.account-sid:}")
    private String twilioAccountSid;
    @Value("${twilio.auth-token:}")
    private String twilioAuthToken;
    @Value("${twilio.from-number:}")
    private String twilioFromNumber;
    @Value("${twilio.whatsapp-from:}")
    private String twilioWhatsappFrom;

    @Transactional(readOnly = true)
    public List<Map<String, Object>> channels(String email) {
        UUID workspaceId = workspaceService.workspaceIdFor(email);
        return jdbc.query(
                "SELECT id, channel_type, name, provider, configuration, enabled, created_at, updated_at " +
                        "FROM communication_channels WHERE workspace_id = ? ORDER BY created_at",
                (row, index) -> {
                    Map<String, Object> result = new LinkedHashMap<>();
                    result.put("id", row.getObject("id"));
                    result.put("channelType", row.getString("channel_type"));
                    result.put("name", row.getString("name"));
                    result.put("provider", row.getString("provider"));
                    result.put("configuration", readJson(row.getString("configuration")));
                    result.put("enabled", row.getBoolean("enabled"));
                    result.put("createdAt", row.getTimestamp("created_at").toInstant());
                    result.put("updatedAt", row.getTimestamp("updated_at").toInstant());
                    return result;
                },
                workspaceId
        );
    }

    @Transactional
    public Map<String, Object> createChannel(String email, Map<String, Object> payload) {
        UUID workspaceId = workspaceService.workspaceIdFor(email);
        String channelType = text(payload.get("channelType")).toUpperCase();
        if (!List.of("EMAIL", "SMS", "WHATSAPP").contains(channelType)) {
            throw new IllegalArgumentException("Unsupported channel type");
        }
        UUID id = UUID.randomUUID();
        jdbc.update(
                "INSERT INTO communication_channels (id, workspace_id, channel_type, name, provider, configuration, enabled) " +
                        "VALUES (?, ?, ?, ?, ?, CAST(? AS jsonb), ?)",
                id, workspaceId, channelType, text(payload.get("name")),
                text(payload.get("provider")), json(payload.get("configuration")),
                payload.get("enabled") == null || Boolean.TRUE.equals(payload.get("enabled"))
        );
        return Map.of("id", id, "channelType", channelType, "status", "CONFIGURED");
    }

    @Transactional
    public Map<String, Object> sendEmail(String email, Map<String, Object> payload) {
        Map<String, Object> result = emailService.send(email, payload);
        UUID workspaceId = workspaceService.workspaceIdFor(email);
        jdbc.update(
                "INSERT INTO communication_messages (workspace_id, channel_type, direction, sender, recipient, subject, body, status, provider_message_id, entity_type, entity_id, metadata) " +
                        "VALUES (?, 'EMAIL', 'OUTBOUND', ?, ?, ?, ?, 'SENT', ?, ?, ?, CAST(? AS jsonb))",
                workspaceId, email, text(payload.get("to")), text(payload.get("subject")),
                messageEncryption.encrypt(text(payload.get("body"))), String.valueOf(result.get("id")),
                text(payload.get("entityType")), entityId(payload.get("entityId")), json(Map.of("trackingId", result.get("trackingId")))
        );
        return result;
    }

    @Transactional
    public Map<String, Object> sendChannel(String email, Map<String, Object> payload) {
        String channelType = text(payload.get("channelType")).toUpperCase();
        if (!List.of("SMS", "WHATSAPP").contains(channelType)) {
            throw new IllegalArgumentException("Only SMS and WhatsApp channels can be sent here");
        }
        if (twilioAccountSid.isBlank() || twilioAuthToken.isBlank()) {
            throw new IllegalStateException("Twilio credentials are not configured");
        }
        String from = "WHATSAPP".equals(channelType) ? twilioWhatsappFrom : twilioFromNumber;
        String to = "WHATSAPP".equals(channelType) && !text(payload.get("to")).startsWith("whatsapp:")
                ? "whatsapp:" + text(payload.get("to"))
                : text(payload.get("to"));
        if (from.isBlank() || to.isBlank()) throw new IllegalArgumentException("From and recipient numbers are required");

        String form = "From=" + URLEncoder.encode(from, StandardCharsets.UTF_8)
                + "&To=" + URLEncoder.encode(to, StandardCharsets.UTF_8)
                + "&Body=" + URLEncoder.encode(text(payload.get("body")), StandardCharsets.UTF_8);
        String auth = Base64.getEncoder().encodeToString((twilioAccountSid + ":" + twilioAuthToken).getBytes(StandardCharsets.UTF_8));
        try {
            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create("https://api.twilio.com/2010-04-01/Accounts/" + twilioAccountSid + "/Messages.json"))
                    .header("Authorization", "Basic " + auth)
                    .header("Content-Type", "application/x-www-form-urlencoded")
                    .POST(HttpRequest.BodyPublishers.ofString(form))
                    .build();
            HttpResponse<String> response = HttpClient.newHttpClient().send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() < 200 || response.statusCode() >= 300) {
                throw new IllegalStateException("Twilio rejected the message: " + response.body());
            }
            String providerId = extractTwilioSid(response.body());
            UUID workspaceId = workspaceService.workspaceIdFor(email);
            jdbc.update(
                    "INSERT INTO communication_messages (workspace_id, channel_type, direction, sender, recipient, body, status, provider_message_id, entity_type, entity_id, metadata) " +
                            "VALUES (?, ?, 'OUTBOUND', ?, ?, ?, 'SENT', ?, ?, ?, CAST(? AS jsonb))",
                    workspaceId, channelType, from, to,
                    messageEncryption.encrypt(text(payload.get("body"))), providerId,
                    text(payload.get("entityType")), entityId(payload.get("entityId")), json(Map.of())
            );
            return Map.of("status", "SENT", "providerMessageId", providerId);
        } catch (Exception exception) {
            throw new IllegalStateException("Unable to send channel message", exception);
        }
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> messages(String email) {
        UUID workspaceId = workspaceService.workspaceIdFor(email);
        return jdbc.query(
                "SELECT id, channel_type, direction, sender, recipient, subject, body, status, provider_message_id, entity_type, entity_id, metadata, created_at " +
                        "FROM communication_messages WHERE workspace_id = ? ORDER BY created_at DESC",
                (row, index) -> {
                    Map<String, Object> result = new LinkedHashMap<>();
                    result.put("id", row.getObject("id"));
                    result.put("channelType", row.getString("channel_type"));
                    result.put("direction", row.getString("direction"));
                    result.put("sender", row.getString("sender"));
                    result.put("recipient", row.getString("recipient"));
                    result.put("subject", row.getString("subject"));
                    result.put("body", messageEncryption.decrypt(row.getString("body")));
                    result.put("status", row.getString("status"));
                    result.put("providerMessageId", row.getString("provider_message_id"));
                    result.put("entityType", row.getString("entity_type"));
                    result.put("entityId", row.getObject("entity_id"));
                    result.put("metadata", readJson(row.getString("metadata")));
                    result.put("createdAt", row.getTimestamp("created_at").toInstant());
                    return result;
                },
                workspaceId
        );
    }

    @Transactional
    public void ingestInbound(String email, Map<String, Object> payload) {
        UUID workspaceId = workspaceService.workspaceIdFor(email);
        jdbc.update(
                "INSERT INTO communication_messages (workspace_id, channel_type, direction, sender, recipient, subject, body, status, provider_message_id, metadata) " +
                        "VALUES (?, ?, 'INBOUND', ?, ?, ?, ?, 'RECEIVED', ?, CAST(? AS jsonb))",
                workspaceId, text(payload.get("channelType")).toUpperCase(),
                text(payload.get("sender")), text(payload.get("recipient")),
                text(payload.get("subject")), messageEncryption.encrypt(text(payload.get("body"))),
                text(payload.get("providerMessageId")), json(payload.get("metadata"))
        );
    }

    @Transactional
    public void trackEmail(UUID trackingId) {
        emailMessages.findByTrackingId(trackingId).ifPresent(message -> {
            message.setOpenedAt(Instant.now());
            message.setClickCount(message.getClickCount() + 1);
            emailMessages.save(message);
        });
    }

    private String extractTwilioSid(String body) {
        try {
            com.fasterxml.jackson.databind.JsonNode sid = objectMapper.readTree(body).get("sid");
            return sid == null ? "" : sid.asText();
        } catch (Exception exception) {
            return "";
        }
    }

    private Object readJson(String value) {
        try {
            return objectMapper.readValue(value, Object.class);
        } catch (Exception exception) {
            return Map.of();
        }
    }

    private String json(Object value) {
        try {
            return objectMapper.writeValueAsString(value == null ? Map.of() : value);
        } catch (Exception exception) {
            throw new IllegalStateException("Unable to serialize communication metadata", exception);
        }
    }

    private UUID entityId(Object value) {
        return value == null || String.valueOf(value).isBlank() ? null : UUID.fromString(String.valueOf(value));
    }

    private String text(Object value) {
        return value == null ? "" : String.valueOf(value).trim();
    }
}
