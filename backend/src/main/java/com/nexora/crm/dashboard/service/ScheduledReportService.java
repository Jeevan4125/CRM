package com.nexora.crm.dashboard.service;

import com.nexora.crm.auth.model.User;
import com.nexora.crm.auth.repository.UserRepository;
import com.nexora.crm.common.exception.ResourceNotFoundException;
import com.nexora.crm.engagement.service.EmailService;
import com.nexora.crm.modules.repository.CrmRecordRepository;
import com.nexora.crm.workspace.service.WorkspaceService;
import lombok.RequiredArgsConstructor;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.common.PDRectangle;
import org.apache.pdfbox.pdmodel.font.PDType1Font;
import org.apache.pdfbox.pdmodel.font.Standard14Fonts;
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.ss.usermodel.Sheet;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.io.ByteArrayOutputStream;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import java.util.regex.Pattern;

@Service
@RequiredArgsConstructor
public class ScheduledReportService {

    private final JdbcTemplate jdbc;
    private final WorkspaceService workspaceService;
    private final UserRepository users;
    private final CrmRecordRepository records;
    private final EmailService emailService;

    private static final Pattern EMAIL = Pattern.compile("^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}$");

    @Transactional(readOnly = true)
    public List<Map<String, Object>> schedules(String email) {
        UUID workspaceId = workspaceService.workspaceIdFor(email);
        return jdbc.query(
                "SELECT id, name, format, frequency, recipients, enabled, next_run_at, last_run_at, last_status, last_error, created_at " +
                        "FROM scheduled_reports WHERE workspace_id = ? ORDER BY created_at DESC",
                (row, index) -> {
                    Map<String, Object> result = new LinkedHashMap<>();
                    result.put("id", row.getObject("id"));
                    result.put("name", row.getString("name"));
                    result.put("format", row.getString("format"));
                    result.put("frequency", row.getString("frequency"));
                    result.put("recipients", row.getString("recipients"));
                    result.put("enabled", row.getBoolean("enabled"));
                    result.put("nextRunAt", row.getTimestamp("next_run_at").toInstant());
                    result.put("lastRunAt", row.getTimestamp("last_run_at") == null ? null : row.getTimestamp("last_run_at").toInstant());
                    result.put("lastStatus", row.getString("last_status"));
                    result.put("lastError", row.getString("last_error"));
                    result.put("createdAt", row.getTimestamp("created_at").toInstant());
                    return result;
                },
                workspaceId
        );
    }

    @Transactional
    public Map<String, Object> create(String email, Map<String, Object> payload) {
        UUID workspaceId = workspaceService.workspaceIdFor(email);
        String name = text(payload.get("name"));
        String format = text(payload.get("format")).toUpperCase(Locale.ROOT);
        String frequency = text(payload.get("frequency")).toUpperCase(Locale.ROOT);
        String recipients = validateRecipients(payload.get("recipients"));
        if (name.isBlank()) throw new IllegalArgumentException("Schedule name is required");
        if (!List.of("PDF", "XLSX").contains(format)) throw new IllegalArgumentException("Format must be PDF or XLSX");
        if (!List.of("DAILY", "WEEKLY", "MONTHLY").contains(frequency)) {
            throw new IllegalArgumentException("Frequency must be DAILY, WEEKLY, or MONTHLY");
        }
        UUID id = UUID.randomUUID();
        jdbc.update(
                "INSERT INTO scheduled_reports (id, workspace_id, name, format, frequency, recipients, enabled, next_run_at, created_by) " +
                        "VALUES (?, ?, ?, ?, ?, ?, TRUE, ?, ?)",
                id, workspaceId, name, format, frequency, recipients, java.sql.Timestamp.from(nextRun(frequency)), email
        );
        return schedule(id);
    }

    @Transactional
    public Map<String, Object> update(String email, UUID id, Map<String, Object> payload) {
        UUID workspaceId = workspaceService.workspaceIdFor(email);
        String format = text(payload.get("format")).toUpperCase(Locale.ROOT);
        String frequency = text(payload.get("frequency")).toUpperCase(Locale.ROOT);
        if (!format.isBlank() && !List.of("PDF", "XLSX").contains(format)) {
            throw new IllegalArgumentException("Format must be PDF or XLSX");
        }
        if (!frequency.isBlank() && !List.of("DAILY", "WEEKLY", "MONTHLY").contains(frequency)) {
            throw new IllegalArgumentException("Frequency must be DAILY, WEEKLY, or MONTHLY");
        }
        String recipients = payload.containsKey("recipients") ? validateRecipients(payload.get("recipients")) : null;
        int updated = jdbc.update(
                "UPDATE scheduled_reports SET name = COALESCE(?, name), format = COALESCE(NULLIF(?, ''), format), " +
                        "frequency = COALESCE(NULLIF(?, ''), frequency), recipients = COALESCE(?, recipients), " +
                        "enabled = COALESCE(?, enabled), next_run_at = CASE WHEN ? <> '' THEN ? ELSE next_run_at END, updated_at = NOW() " +
                        "WHERE id = ? AND workspace_id = ?",
                blankToNull(payload.get("name")),
                format,
                frequency,
                recipients,
                payload.get("enabled"),
                frequency,
                frequency.isBlank() ? null : java.sql.Timestamp.from(nextRun(frequency)),
                id,
                workspaceId
        );
        if (updated == 0) throw new ResourceNotFoundException("Scheduled report not found");
        return schedule(id);
    }

    @Transactional
    public void delete(String email, UUID id) {
        UUID workspaceId = workspaceService.workspaceIdFor(email);
        int deleted = jdbc.update("DELETE FROM scheduled_reports WHERE id = ? AND workspace_id = ?", id, workspaceId);
        if (deleted == 0) throw new ResourceNotFoundException("Scheduled report not found");
    }

    public Map<String, Object> runNow(String email, UUID id) {
        UUID workspaceId = workspaceService.workspaceIdFor(email);
        Schedule schedule = scheduleRow(id, workspaceId);
        execute(schedule);
        return schedule(id);
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> runs(String email, UUID id) {
        UUID workspaceId = workspaceService.workspaceIdFor(email);
        Integer exists = jdbc.queryForObject(
                "SELECT COUNT(*) FROM scheduled_reports WHERE id = ? AND workspace_id = ?", Integer.class, id, workspaceId
        );
        if (exists == null || exists == 0) throw new ResourceNotFoundException("Scheduled report not found");
        return jdbc.query(
                "SELECT id, status, recipients, format, error_message, created_at FROM scheduled_report_runs " +
                        "WHERE scheduled_report_id = ? AND workspace_id = ? ORDER BY created_at DESC",
                (row, index) -> {
                    Map<String, Object> result = new LinkedHashMap<>();
                    result.put("id", row.getObject("id"));
                    result.put("status", row.getString("status"));
                    result.put("recipients", row.getString("recipients"));
                    result.put("format", row.getString("format"));
                    result.put("errorMessage", row.getString("error_message"));
                    result.put("createdAt", row.getTimestamp("created_at").toInstant());
                    return result;
                },
                id, workspaceId
        );
    }

    @Scheduled(fixedDelay = 60000)
    public void runDueSchedules() {
        List<UUID> ids = jdbc.query(
                "SELECT id FROM scheduled_reports WHERE enabled = TRUE AND next_run_at <= NOW() ORDER BY next_run_at",
                (row, index) -> row.getObject("id", UUID.class)
        );
        for (UUID id : ids) {
            try {
                Schedule schedule = jdbc.query(
                        "SELECT id, workspace_id, name, format, frequency, recipients, created_by " +
                                "FROM scheduled_reports WHERE id = ?",
                        (row, index) -> schedule(row),
                        id
                ).stream().findFirst().orElseThrow(() -> new ResourceNotFoundException("Scheduled report not found"));
                execute(schedule);
            } catch (Exception exception) {
                jdbc.update(
                        "UPDATE scheduled_reports SET last_status = 'FAILED', last_error = ?, last_run_at = NOW(), " +
                                "next_run_at = next_run_at + INTERVAL '1 day', updated_at = NOW() WHERE id = ?",
                        exception.getMessage(), id
                );
            }
        }
    }

    private void execute(Schedule schedule) {
        try {
            byte[] report = "PDF".equals(schedule.format()) ? pdf(schedule) : excel(schedule);
            String fileName = "nexora-sales-report-" + LocalDate.now() + ("PDF".equals(schedule.format()) ? ".pdf" : ".xlsx");
            emailService.send(schedule.createdBy(), Map.of(
                    "to", schedule.recipients(),
                    "subject", schedule.name(),
                    "body", "Your scheduled Nexora CRM sales report is attached.",
                    "attachments", List.of(Map.of(
                            "name", fileName,
                            "base64", Base64.getEncoder().encodeToString(report)
                    ))
            ));
            jdbc.update(
                    "UPDATE scheduled_reports SET last_status = 'SUCCESS', last_error = NULL, last_run_at = NOW(), " +
                            "next_run_at = ?, updated_at = NOW() WHERE id = ?",
                    java.sql.Timestamp.from(nextRun(schedule.frequency())), schedule.id()
            );
            recordRun(schedule, "SUCCESS", null);
        } catch (Exception exception) {
            jdbc.update(
                    "UPDATE scheduled_reports SET last_status = 'FAILED', last_error = ?, last_run_at = NOW(), " +
                            "next_run_at = ?, updated_at = NOW() WHERE id = ?",
                    exception.getMessage(), java.sql.Timestamp.from(nextRun(schedule.frequency())), schedule.id()
            );
            recordRun(schedule, "FAILED", exception.getMessage());
        }
    }

    private byte[] pdf(Schedule schedule) throws Exception {
        User user = users.findByEmail(schedule.createdBy()).orElseThrow(() -> new ResourceNotFoundException("User not found"));
        String organizationName = organization(user);
        Map<String, Object> metrics = reportMetrics(organizationName);
        try (PDDocument document = new PDDocument(); ByteArrayOutputStream output = new ByteArrayOutputStream()) {
            PDPage page = new PDPage(PDRectangle.A4);
            document.addPage(page);
            try (PDPageContentStream stream = new PDPageContentStream(document, page)) {
                stream.beginText();
                stream.setFont(new PDType1Font(Standard14Fonts.FontName.HELVETICA_BOLD), 18);
                stream.newLineAtOffset(50, 790);
                stream.showText("NEXORA CRM SALES REPORT");
                stream.setFont(new PDType1Font(Standard14Fonts.FontName.HELVETICA), 11);
                stream.newLineAtOffset(0, -35);
                stream.showText("Generated: " + DateTimeFormatter.ISO_INSTANT.format(Instant.now()));
                stream.newLineAtOffset(0, -28);
                stream.showText("Schedule: " + schedule.name());
                int y = -28;
                for (Map.Entry<String, Object> metric : metrics.entrySet()) {
                    stream.newLineAtOffset(0, y);
                    stream.showText(metric.getKey() + ": " + metric.getValue());
                    y = -22;
                }
                stream.endText();
            }
            document.save(output);
            return output.toByteArray();
        }
    }

    private byte[] excel(Schedule schedule) throws Exception {
        User user = users.findByEmail(schedule.createdBy()).orElseThrow(() -> new ResourceNotFoundException("User not found"));
        Map<String, Object> metrics = reportMetrics(organization(user));
        try (XSSFWorkbook workbook = new XSSFWorkbook(); ByteArrayOutputStream output = new ByteArrayOutputStream()) {
            Sheet sheet = workbook.createSheet("Sales Report");
            Row header = sheet.createRow(0);
            header.createCell(0).setCellValue("Metric");
            header.createCell(1).setCellValue("Value");
            int rowIndex = 1;
            for (Map.Entry<String, Object> metric : metrics.entrySet()) {
                Row row = sheet.createRow(rowIndex++);
                row.createCell(0).setCellValue(metric.getKey());
                row.createCell(1).setCellValue(String.valueOf(metric.getValue()));
            }
            sheet.autoSizeColumn(0);
            sheet.autoSizeColumn(1);
            workbook.write(output);
            return output.toByteArray();
        }
    }

    private Map<String, Object> reportMetrics(String organizationName) {
        LocalDate today = LocalDate.now(ZoneOffset.UTC);
        Map<String, Object> metrics = new LinkedHashMap<>();
        metrics.put("Total Leads", records.countByModuleAndOrganizationName("leads", organizationName));
        metrics.put("Converted Leads", records.countByModuleStatusAndPeriod("leads", organizationName, "Converted", today.getYear(), today.getMonthValue()));
        metrics.put("Total Deals", records.countByModuleAndOrganizationName("deals", organizationName));
        metrics.put("Won Deals", records.countWonDealsByPeriod(organizationName, today.getYear(), today.getMonthValue()));
        metrics.put("Open Pipeline", records.sumJsonNumberExcludingClosed("deals", "amount", organizationName));
        metrics.put("Won Revenue", records.sumWonDealsByPeriod(organizationName, today.getYear(), today.getMonthValue()));
        metrics.put("Forecast", records.salesForecastSummary(organizationName).stream().findFirst().map(row -> row[1]).orElse(0));
        return metrics;
    }

    private void recordRun(Schedule schedule, String status, String error) {
        jdbc.update(
                "INSERT INTO scheduled_report_runs (scheduled_report_id, workspace_id, status, recipients, format, error_message) " +
                        "VALUES (?, ?, ?, ?, ?, ?)",
                schedule.id(), schedule.workspaceId(), status, schedule.recipients(), schedule.format(), error
        );
    }

    private Map<String, Object> schedule(UUID id) {
        return jdbc.queryForObject(
                "SELECT id, name, format, frequency, recipients, enabled, next_run_at, last_run_at, last_status, last_error, created_at " +
                        "FROM scheduled_reports WHERE id = ?",
                (row, index) -> {
                    Map<String, Object> result = new LinkedHashMap<>();
                    result.put("id", row.getObject("id"));
                    result.put("name", row.getString("name"));
                    result.put("format", row.getString("format"));
                    result.put("frequency", row.getString("frequency"));
                    result.put("recipients", row.getString("recipients"));
                    result.put("enabled", row.getBoolean("enabled"));
                    result.put("nextRunAt", row.getTimestamp("next_run_at").toInstant());
                    result.put("lastRunAt", row.getTimestamp("last_run_at") == null ? null : row.getTimestamp("last_run_at").toInstant());
                    result.put("lastStatus", row.getString("last_status"));
                    result.put("lastError", row.getString("last_error"));
                    result.put("createdAt", row.getTimestamp("created_at").toInstant());
                    return result;
                },
                id
        );
    }

    private Schedule scheduleRow(UUID id, UUID workspaceId) {
        return jdbc.query(
                "SELECT id, workspace_id, name, format, frequency, recipients, created_by FROM scheduled_reports " +
                        "WHERE id = ? AND workspace_id = ?",
                (row, index) -> schedule(row),
                id, workspaceId
        ).stream().findFirst().orElseThrow(() -> new ResourceNotFoundException("Scheduled report not found"));
    }

    private Schedule schedule(java.sql.ResultSet row) throws java.sql.SQLException {
        return new Schedule(
                row.getObject("id", UUID.class),
                row.getObject("workspace_id", UUID.class),
                row.getString("name"),
                row.getString("format"),
                row.getString("frequency"),
                row.getString("recipients"),
                row.getString("created_by")
        );
    }

    private String validateRecipients(Object value) {
        String recipients = text(value);
        List<String> valid = new ArrayList<>();
        for (String recipient : recipients.split(",")) {
            String email = recipient.trim();
            if (!EMAIL.matcher(email).matches()) throw new IllegalArgumentException("Recipient email is invalid: " + email);
            valid.add(email);
        }
        if (valid.isEmpty()) throw new IllegalArgumentException("At least one recipient is required");
        return String.join(",", valid);
    }

    private Instant nextRun(String frequency) {
        Instant now = Instant.now();
        return switch (frequency) {
            case "DAILY" -> now.plusSeconds(86400);
            case "WEEKLY" -> now.plusSeconds(604800);
            case "MONTHLY" -> now.plusSeconds(2592000);
            default -> throw new IllegalArgumentException("Unsupported frequency");
        };
    }

    private String organization(User user) {
        return user.getOrganizationName() == null || user.getOrganizationName().isBlank() ? "default" : user.getOrganizationName();
    }

    private String text(Object value) {
        return value == null ? "" : String.valueOf(value).trim();
    }

    private String blankToNull(Object value) {
        String text = text(value);
        return text.isBlank() ? null : text;
    }

    private record Schedule(UUID id, UUID workspaceId, String name, String format, String frequency, String recipients, String createdBy) {}
}
