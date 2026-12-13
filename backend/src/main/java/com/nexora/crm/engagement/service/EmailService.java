package com.nexora.crm.engagement.service;

import com.nexora.crm.auth.model.User;
import com.nexora.crm.auth.repository.UserRepository;
import com.nexora.crm.common.security.MessageEncryptionService;
import com.nexora.crm.engagement.model.*;
import com.nexora.crm.engagement.repository.*;
import jakarta.mail.internet.InternetAddress;
import jakarta.mail.internet.MimeMessage;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.annotation.Propagation;
import java.util.*;

@Service
@RequiredArgsConstructor
public class EmailService {
    private final JavaMailSender javaMailSender;
    private final EmailMessageRepository emailMessages;
    private final EmailTemplateRepository templates;
    private final UserRepository users;
    private final MessageEncryptionService messageEncryption;
    @Value("${spring.mail.host:localhost}") private String host;
    @Value("${spring.mail.port:1025}") private Integer port;
    @Value("${spring.mail.username:}") private String username;

    private String org(String email) {
        User user = users.findByEmail(email).orElseThrow(() -> new IllegalArgumentException("User not found"));
        return user.getOrganizationName() == null || user.getOrganizationName().isBlank() ? "default" : user.getOrganizationName();
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public Map<String,Object> send(String email, Map<String,Object> payload) {
        if (javaMailSender == null || ("localhost".equalsIgnoreCase(host) && (port == null || port == 1025) && (username == null || username.isBlank()))) {
            throw new IllegalStateException("Email service is not configured. Set MAIL_HOST, MAIL_PORT, MAIL_USERNAME, and MAIL_PASSWORD in the backend environment.");
        }
        String to = String.valueOf(payload.getOrDefault("to", ""));
        if (to.isBlank()) throw new IllegalArgumentException("Email recipient is required");
        String subject = String.valueOf(payload.getOrDefault("subject", ""));
        String body = String.valueOf(payload.getOrDefault("body", ""));
        if (subject.isBlank() || body.isBlank()) throw new IllegalArgumentException("Subject and message are required");
        EmailMessage msg = EmailMessage.builder()
                .organizationName(org(email))
                .senderEmail(email)
                .recipients(to)
                .cc(payload.get("cc") == null ? "" : String.valueOf(payload.get("cc")))
                .bcc(payload.get("bcc") == null ? "" : String.valueOf(payload.get("bcc")))
                .subject(subject)
                .body(messageEncryption.encrypt(body))
                .status("SENT")
                .trackingId(UUID.randomUUID())
                .build();
        try {
            MimeMessage mime = javaMailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(mime, true, "UTF-8");
            InternetAddress sender = new InternetAddress(email);
            helper.setFrom(sender);
            helper.setReplyTo(sender);
            mime.setSender(sender);
            helper.setTo(InternetAddress.parse(to));
            if (payload.get("cc") != null && !String.valueOf(payload.get("cc")).isBlank()) helper.setCc(InternetAddress.parse(String.valueOf(payload.get("cc"))));
            if (payload.get("bcc") != null && !String.valueOf(payload.get("bcc")).isBlank()) helper.setBcc(InternetAddress.parse(String.valueOf(payload.get("bcc"))));
            helper.setSubject(subject);
            helper.setText(body, true);
            Object attachments = payload.get("attachments");
            if (attachments instanceof List<?> attachmentList) {
                for (Object attachment : attachmentList) {
                    if (!(attachment instanceof Map<?, ?> attachmentMap)) continue;
                    String name = Objects.toString(attachmentMap.get("name"), "attachment");
                    String base64 = Objects.toString(attachmentMap.get("base64"), "");
                    if (base64.isBlank()) continue;
                    helper.addAttachment(name, new ByteArrayResource(Base64.getDecoder().decode(base64)));
                }
            }
            javaMailSender.send(mime);
            msg = emailMessages.save(msg);
            return Map.of(
                    "id", msg.getId(),
                    "status", msg.getStatus(),
                    "subject", msg.getSubject(),
                    "senderEmail", msg.getSenderEmail(),
                    "recipient", msg.getRecipients(),
                    "sentAt", msg.getCreatedAt(),
                    "trackingId", msg.getTrackingId()
            );
        } catch (Exception ex) {
            msg.setStatus("FAILED");
            emailMessages.save(msg);
            throw new IllegalStateException("Email could not be sent. Please check the provider configuration.", ex);
        }
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> templates(String email) {
        List<Map<String, Object>> result = new ArrayList<>();
        for (EmailTemplate template : templates.findByOrganizationNameOrderByCreatedAtDesc(org(email))) {
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("id", template.getId());
            item.put("name", template.getName());
            item.put("subject", template.getSubject());
            item.put("body", template.getBody());
            result.add(item);
        }
        return result;
    }

    @Transactional
    public Map<String, Object> saveTemplate(String email, Map<String, Object> payload) {
        EmailTemplate t = EmailTemplate.builder().organizationName(org(email)).createdBy(email).name(String.valueOf(payload.getOrDefault("name", "Template"))).subject(String.valueOf(payload.getOrDefault("subject", ""))).body(String.valueOf(payload.getOrDefault("body", ""))).build();
        EmailTemplate saved = templates.save(t);
        Map<String, Object> item = new LinkedHashMap<>();
        item.put("id", saved.getId());
        item.put("name", saved.getName());
        item.put("subject", saved.getSubject());
        item.put("body", saved.getBody());
        return item;
    }
}
