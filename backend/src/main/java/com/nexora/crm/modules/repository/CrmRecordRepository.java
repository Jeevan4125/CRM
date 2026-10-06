package com.nexora.crm.modules.repository;

import com.nexora.crm.modules.model.CrmRecord;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.List;
import java.util.UUID;

public interface CrmRecordRepository extends JpaRepository<CrmRecord, UUID> {

    @Query(value = "SELECT * FROM crm_records WHERE organization_name = :organizationName AND (:query = '' OR record_data::text ILIKE CONCAT('%', :query, '%')) ORDER BY updated_at DESC LIMIT 50", nativeQuery = true)
    List<CrmRecord> globalSearch(@Param("organizationName") String organizationName, @Param("query") String query, Pageable pageable);

        @Query("SELECT record FROM CrmRecord record WHERE record.module = :module AND record.organizationName = :organizationName ORDER BY record.updatedAt DESC")
        Page<CrmRecord> findByModuleAndOrganizationName(@Param("module") String module, @Param("organizationName") String organizationName, Pageable pageable);

        @Query(value = "SELECT * FROM crm_records WHERE module = :module AND organization_name = :organizationName AND record_data::text ILIKE CONCAT('%', :query, '%') ORDER BY updated_at DESC",
            countQuery = "SELECT count(*) FROM crm_records WHERE module = :module AND organization_name = :organizationName AND record_data::text ILIKE CONCAT('%', :query, '%')",
            nativeQuery = true)
    Page<CrmRecord> searchByModule(@Param("module") String module, @Param("organizationName") String organizationName, @Param("query") String query, Pageable pageable);

        @Query(value = "SELECT * FROM crm_records WHERE module = 'tasks' AND organization_name = :organizationName AND (:status IS NULL OR upper(COALESCE(record_data ->> 'status', '')) = upper(:status)) AND (:priority IS NULL OR upper(COALESCE(record_data ->> 'priority', '')) = upper(:priority)) AND (:overdue = false OR ((record_data ->> 'dueDate') IS NOT NULL AND record_data ->> 'dueDate' < CURRENT_DATE::text AND upper(COALESCE(record_data ->> 'status', '')) <> 'COMPLETED')) ORDER BY updated_at DESC",
            countQuery = "SELECT count(*) FROM crm_records WHERE module = 'tasks' AND organization_name = :organizationName AND (:status IS NULL OR upper(COALESCE(record_data ->> 'status', '')) = upper(:status)) AND (:priority IS NULL OR upper(COALESCE(record_data ->> 'priority', '')) = upper(:priority)) AND (:overdue = false OR ((record_data ->> 'dueDate') IS NOT NULL AND record_data ->> 'dueDate' < CURRENT_DATE::text AND upper(COALESCE(record_data ->> 'status', '')) <> 'COMPLETED'))",
            nativeQuery = true)
        Page<CrmRecord> findTasks(@Param("organizationName") String organizationName, @Param("status") String status, @Param("priority") String priority, @Param("overdue") boolean overdue, Pageable pageable);

            @Query(value = "SELECT * FROM crm_records WHERE module = 'tasks' AND organization_name = :organizationName AND record_data::text ILIKE CONCAT('%', :query, '%') AND (:status IS NULL OR upper(COALESCE(record_data ->> 'status', '')) = upper(:status)) AND (:priority IS NULL OR upper(COALESCE(record_data ->> 'priority', '')) = upper(:priority)) AND (:overdue = false OR ((record_data ->> 'dueDate') IS NOT NULL AND record_data ->> 'dueDate' < CURRENT_DATE::text AND upper(COALESCE(record_data ->> 'status', '')) <> 'COMPLETED')) ORDER BY updated_at DESC",
                countQuery = "SELECT count(*) FROM crm_records WHERE module = 'tasks' AND organization_name = :organizationName AND record_data::text ILIKE CONCAT('%', :query, '%') AND (:status IS NULL OR upper(COALESCE(record_data ->> 'status', '')) = upper(:status)) AND (:priority IS NULL OR upper(COALESCE(record_data ->> 'priority', '')) = upper(:priority)) AND (:overdue = false OR ((record_data ->> 'dueDate') IS NOT NULL AND record_data ->> 'dueDate' < CURRENT_DATE::text AND upper(COALESCE(record_data ->> 'status', '')) <> 'COMPLETED'))",
                nativeQuery = true)
            Page<CrmRecord> searchTasks(@Param("organizationName") String organizationName, @Param("query") String query, @Param("status") String status, @Param("priority") String priority, @Param("overdue") boolean overdue, Pageable pageable);

    Optional<CrmRecord> findByIdAndModuleAndOrganizationName(UUID id, String module, String organizationName);

    @Query(value = "SELECT * FROM crm_records WHERE module = :module AND organization_name = :organizationName AND lower(record_data ->> :field) = lower(:value) ORDER BY updated_at DESC LIMIT 1", nativeQuery = true)
    Optional<CrmRecord> findFirstByModuleOrganizationAndField(@Param("module") String module,
                                                               @Param("organizationName") String organizationName,
                                                               @Param("field") String field,
                                                               @Param("value") String value);

    @Query(value = "SELECT * FROM crm_records WHERE module = :module AND organization_name = :organizationName AND lower(record_data ->> :field) = lower(:value) AND id <> :excludedId ORDER BY updated_at DESC LIMIT 1", nativeQuery = true)
    Optional<CrmRecord> findFirstByModuleOrganizationAndFieldExcludingId(@Param("module") String module,
                                                                           @Param("organizationName") String organizationName,
                                                                           @Param("field") String field,
                                                                           @Param("value") String value,
                                                                           @Param("excludedId") UUID excludedId);

                                                        @Query(value = "SELECT * FROM crm_records WHERE module = 'contacts' AND organization_name = :organizationName AND record_data ->> 'companyId' = :companyId ORDER BY updated_at DESC", nativeQuery = true)
                                                        List<CrmRecord> findContactsByCompany(@Param("organizationName") String organizationName, @Param("companyId") String companyId);

                                                        @Query(value = "SELECT * FROM crm_records WHERE module = :module AND organization_name = :organizationName AND record_data ->> 'dealId' = :dealId ORDER BY created_at DESC", nativeQuery = true)
                                                        List<CrmRecord> findByRelatedDeal(@Param("module") String module, @Param("organizationName") String organizationName, @Param("dealId") String dealId);

                                                        @Query(value = "SELECT * FROM crm_records WHERE module = 'deals' AND organization_name = :organizationName AND record_data ->> :field = :value ORDER BY updated_at DESC", nativeQuery = true)
                                                        List<CrmRecord> findDealsByRelation(@Param("organizationName") String organizationName, @Param("field") String field, @Param("value") String value);

                                                        @Query(value = "SELECT * FROM crm_records WHERE module IN ('tasks', 'calls', 'meetings') AND organization_name = :organizationName ORDER BY updated_at DESC", nativeQuery = true)
                                                        List<CrmRecord> findActivities(@Param("organizationName") String organizationName);

                                                        @Query(value = "SELECT * FROM crm_records WHERE module IN ('tasks', 'calls', 'meetings') AND organization_name = :organizationName AND ((module = 'tasks' AND record_data ->> 'dueDate' BETWEEN :startDate AND :endDate) OR (module = 'meetings' AND left(record_data ->> 'startDateTime', 10) BETWEEN :startDate AND :endDate) OR (module = 'calls' AND left(COALESCE(record_data ->> 'callDate', record_data ->> 'date'), 10) BETWEEN :startDate AND :endDate)) ORDER BY updated_at DESC", nativeQuery = true)
                                                        List<CrmRecord> findActivitiesBetween(@Param("organizationName") String organizationName, @Param("startDate") String startDate, @Param("endDate") String endDate);

                                                        @Query(value = "SELECT * FROM crm_records WHERE module IN ('tasks', 'calls', 'meetings') AND organization_name = :organizationName AND record_data ->> 'relatedEntityType' = :entityType AND record_data ->> 'relatedEntityId' = :entityId ORDER BY updated_at DESC", nativeQuery = true)
                                                        List<CrmRecord> findActivitiesByRelatedEntity(@Param("organizationName") String organizationName, @Param("entityType") String entityType, @Param("entityId") String entityId);

                                                        @Query(value = "SELECT * FROM crm_records WHERE module = :module AND organization_name = :organizationName AND record_data ->> :field = :value ORDER BY created_at DESC", nativeQuery = true)
                                                        List<CrmRecord> findByModuleAndField(@Param("module") String module, @Param("organizationName") String organizationName, @Param("field") String field, @Param("value") String value);

                                                        @Query(value = "SELECT COUNT(*) FROM crm_records WHERE module = 'deals' AND organization_name = :organizationName AND upper(COALESCE(record_data ->> 'status', 'OPEN')) NOT IN ('WON', 'LOST')", nativeQuery = true)
                                                        long countOpenDeals(@Param("organizationName") String organizationName);

                                                        @Query(value = "SELECT COUNT(*) FROM crm_records WHERE module = 'deals' AND organization_name = :organizationName AND upper(COALESCE(record_data ->> 'status', 'OPEN')) IN ('WON', 'LOST')", nativeQuery = true)
                                                        long countClosedDeals(@Param("organizationName") String organizationName);

    long countByModule(String module);

    long countByModuleAndOrganizationName(String module, String organizationName);

    @Query(value = "SELECT COALESCE(SUM(NULLIF(regexp_replace(record_data ->> :field, '[^0-9.-]', '', 'g'), '')::numeric), 0) FROM crm_records WHERE module = :module AND organization_name = :organizationName", nativeQuery = true)
    java.math.BigDecimal sumJsonNumber(@Param("module") String module, @Param("field") String field, @Param("organizationName") String organizationName);

    @Query(value = "SELECT COALESCE(SUM(NULLIF(regexp_replace(record_data ->> :field, '[^0-9.-]', '', 'g'), '')::numeric), 0) FROM crm_records WHERE module = :module AND organization_name = :organizationName AND upper(COALESCE(record_data ->> 'status', '')) = upper(:status)", nativeQuery = true)
    java.math.BigDecimal sumJsonNumberByStatus(@Param("module") String module, @Param("field") String field, @Param("organizationName") String organizationName, @Param("status") String status);

    @Query(value = "SELECT COALESCE(SUM(NULLIF(regexp_replace(record_data ->> :field, '[^0-9.-]', '', 'g'), '')::numeric), 0) FROM crm_records WHERE module = :module AND organization_name = :organizationName AND upper(COALESCE(record_data ->> 'status', 'OPEN')) NOT IN ('WON', 'LOST')", nativeQuery = true)
    java.math.BigDecimal sumJsonNumberExcludingClosed(@Param("module") String module, @Param("field") String field, @Param("organizationName") String organizationName);

    @Query(value = "SELECT COALESCE(SUM(NULLIF(regexp_replace(record_data ->> :field, '[^0-9.-]', '', 'g'), '')::numeric), 0) FROM crm_records WHERE module = :module AND organization_name = :organizationName AND (:year = 0 OR EXTRACT(YEAR FROM created_at) = :year) AND (:month = 0 OR EXTRACT(MONTH FROM created_at) = :month) AND upper(COALESCE(record_data ->> 'status', 'OPEN')) NOT IN ('WON', 'LOST')", nativeQuery = true)
    java.math.BigDecimal sumJsonNumberExcludingClosedByPeriod(@Param("module") String module, @Param("field") String field, @Param("organizationName") String organizationName, @Param("year") int year, @Param("month") int month);

    @Query(value = "SELECT COALESCE(SUM(NULLIF(regexp_replace(record_data ->> :field, '[^0-9.-]', '', 'g'), '')::numeric), 0) FROM crm_records WHERE module = :module AND organization_name = :organizationName AND (:year = 0 OR EXTRACT(YEAR FROM created_at) = :year) AND (:month = 0 OR EXTRACT(MONTH FROM created_at) = :month) AND upper(COALESCE(record_data ->> 'status', '')) = upper(:status)", nativeQuery = true)
    java.math.BigDecimal sumJsonNumberByStatusAndPeriod(@Param("module") String module, @Param("field") String field, @Param("organizationName") String organizationName, @Param("status") String status, @Param("year") int year, @Param("month") int month);

    @Query(value = "SELECT COUNT(*) FROM crm_records WHERE module = :module AND organization_name = :organizationName AND (:year = 0 OR EXTRACT(YEAR FROM created_at) = :year) AND (:month = 0 OR EXTRACT(MONTH FROM created_at) = :month) AND upper(COALESCE(record_data ->> 'status', '')) = upper(:status)", nativeQuery = true)
    long countByModuleStatusAndPeriod(@Param("module") String module, @Param("organizationName") String organizationName, @Param("status") String status, @Param("year") int year, @Param("month") int month);

    @Query(value = "SELECT COUNT(*) FROM crm_records WHERE module = :module AND organization_name = :organizationName AND (:year = 0 OR EXTRACT(YEAR FROM created_at) = :year) AND (:month = 0 OR EXTRACT(MONTH FROM created_at) = :month)", nativeQuery = true)
    long countByModuleAndPeriod(@Param("module") String module, @Param("organizationName") String organizationName, @Param("year") int year, @Param("month") int month);

    @Query(value = "SELECT COALESCE(SUM(NULLIF(regexp_replace(record_data ->> :field, '[^0-9.-]', '', 'g'), '')::numeric), 0) FROM crm_records WHERE module = :module AND organization_name = :organizationName AND (:year = 0 OR EXTRACT(YEAR FROM created_at) = :year) AND (:month = 0 OR EXTRACT(MONTH FROM created_at) = :month)", nativeQuery = true)
    java.math.BigDecimal sumJsonNumberByPeriod(@Param("module") String module, @Param("field") String field, @Param("organizationName") String organizationName, @Param("year") int year, @Param("month") int month);

    @Query(value = "SELECT COUNT(*) FROM crm_records WHERE module = 'deals' AND organization_name = :organizationName AND (:year = 0 OR EXTRACT(YEAR FROM created_at) = :year) AND (:month = 0 OR EXTRACT(MONTH FROM created_at) = :month) AND upper(COALESCE(record_data ->> 'status', 'OPEN')) NOT IN ('WON', 'LOST')", nativeQuery = true)
    long countOpenDealsByPeriod(@Param("organizationName") String organizationName, @Param("year") int year, @Param("month") int month);

    @Query(value = "SELECT record_data ->> 'status' AS status, COUNT(*) FROM crm_records WHERE module = :module AND organization_name = :organizationName GROUP BY record_data ->> 'status' ORDER BY COUNT(*) DESC", nativeQuery = true)
    List<Object[]> countStatuses(@Param("module") String module, @Param("organizationName") String organizationName);

    @Query(value = "SELECT COALESCE(SUM(NULLIF(regexp_replace(record_data ->> 'amount', '[^0-9.-]', '', 'g'), '')::numeric), 0) FROM crm_records WHERE module = 'deals' AND organization_name = :organizationName", nativeQuery = true)
    java.math.BigDecimal sumDealAmounts(@Param("organizationName") String organizationName);

    @Query(value = "SELECT COALESCE(SUM(NULLIF(regexp_replace(record_data ->> 'total', '[^0-9.-]', '', 'g'), '')::numeric), 0) FROM crm_records WHERE module = 'invoices' AND organization_name = :organizationName", nativeQuery = true)
    java.math.BigDecimal sumInvoiceTotals(@Param("organizationName") String organizationName);

    @Query(value = "SELECT COALESCE(SUM(GREATEST(COALESCE(NULLIF(regexp_replace(invoice.record_data ->> 'grandTotal', '[^0-9.-]', '', 'g'), '')::numeric, NULLIF(regexp_replace(invoice.record_data ->> 'total', '[^0-9.-]', '', 'g'), '')::numeric, 0) - COALESCE((SELECT SUM(NULLIF(regexp_replace(payment.record_data ->> 'amount', '[^0-9.-]', '', 'g'), '')::numeric) FROM crm_records payment WHERE payment.module = 'payments' AND payment.organization_name = :organizationName AND payment.record_data ->> 'invoiceId' = invoice.id::text), 0), 0)), 0) FROM crm_records invoice WHERE invoice.module = 'invoices' AND invoice.organization_name = :organizationName AND (:year = 0 OR EXTRACT(YEAR FROM invoice.created_at) = :year) AND (:month = 0 OR EXTRACT(MONTH FROM invoice.created_at) = :month)", nativeQuery = true)
    java.math.BigDecimal sumOutstandingByPeriod(@Param("organizationName") String organizationName, @Param("year") int year, @Param("month") int month);

    @Query(value = "SELECT COALESCE(SUM(GREATEST(COALESCE(NULLIF(regexp_replace(invoice.record_data ->> 'grandTotal', '[^0-9.-]', '', 'g'), '')::numeric, NULLIF(regexp_replace(invoice.record_data ->> 'total', '[^0-9.-]', '', 'g'), '')::numeric, 0) - COALESCE((SELECT SUM(NULLIF(regexp_replace(payment.record_data ->> 'amount', '[^0-9.-]', '', 'g'), '')::numeric) FROM crm_records payment WHERE payment.module = 'payments' AND payment.organization_name = :organizationName AND payment.record_data ->> 'invoiceId' = invoice.id::text), 0), 0)), 0) FROM crm_records invoice WHERE invoice.module = 'invoices' AND invoice.organization_name = :organizationName AND COALESCE(invoice.record_data ->> 'dueDate', '') <> '' AND invoice.record_data ->> 'dueDate' < CURRENT_DATE::text AND (:year = 0 OR EXTRACT(YEAR FROM invoice.created_at) = :year) AND (:month = 0 OR EXTRACT(MONTH FROM invoice.created_at) = :month)", nativeQuery = true)
    java.math.BigDecimal sumOverdueByPeriod(@Param("organizationName") String organizationName, @Param("year") int year, @Param("month") int month);

    @Query(value = "SELECT to_char(date_trunc('month', created_at), 'YYYY-MM') AS month, COUNT(*) FROM crm_records WHERE organization_name = :organizationName AND created_at >= CURRENT_DATE - INTERVAL '12 months' GROUP BY date_trunc('month', created_at) ORDER BY date_trunc('month', created_at)", nativeQuery = true)
    List<Object[]> monthlyRecordTrend(@Param("organizationName") String organizationName);

    @Query(value = "SELECT to_char(date_trunc('month', created_at), 'YYYY-MM') AS month, COALESCE(SUM(NULLIF(regexp_replace(record_data ->> 'amount', '[^0-9.-]', '', 'g'), '')::numeric), 0) FROM crm_records WHERE module = 'deals' AND organization_name = :organizationName AND lower(record_data ->> 'stage') IN ('won', 'closed won') AND created_at >= CURRENT_DATE - INTERVAL '12 months' GROUP BY date_trunc('month', created_at) ORDER BY date_trunc('month', created_at)", nativeQuery = true)
    List<Object[]> monthlyClosedWonRevenue(@Param("organizationName") String organizationName);

    @Query(value = "SELECT to_char(date_trunc('month', created_at), 'YYYY-MM') AS month, COALESCE(SUM(NULLIF(regexp_replace(record_data ->> 'amount', '[^0-9.-]', '', 'g'), '')::numeric), 0) FROM crm_records WHERE module = 'deals' AND organization_name = :organizationName AND lower(record_data ->> 'stage') IN ('won', 'closed won') AND EXTRACT(YEAR FROM created_at) = :year AND (:month = 0 OR EXTRACT(MONTH FROM created_at) = :month) GROUP BY date_trunc('month', created_at) ORDER BY date_trunc('month', created_at)", nativeQuery = true)
    List<Object[]> filteredClosedWonRevenue(@Param("organizationName") String organizationName, @Param("year") int year, @Param("month") int month);

    @Query(value = "SELECT to_char(date_trunc('month', created_at), 'YYYY-MM') AS month, COALESCE(SUM(NULLIF(regexp_replace(record_data ->> 'amount', '[^0-9.-]', '', 'g'), '')::numeric), 0) FROM crm_records WHERE module = 'deals' AND organization_name = :organizationName AND created_at >= CURRENT_DATE - INTERVAL '12 months' GROUP BY date_trunc('month', created_at) ORDER BY date_trunc('month', created_at)", nativeQuery = true)
    List<Object[]> monthlyDealRevenue(@Param("organizationName") String organizationName);

    @Query(value = "SELECT to_char(date_trunc('month', created_at), 'YYYY-MM') AS month, COALESCE(SUM(NULLIF(regexp_replace(record_data ->> 'amount', '[^0-9.-]', '', 'g'), '')::numeric), 0) FROM crm_records WHERE module = 'deals' AND organization_name = :organizationName AND EXTRACT(YEAR FROM created_at) = :year AND (:month = 0 OR EXTRACT(MONTH FROM created_at) = :month) GROUP BY date_trunc('month', created_at) ORDER BY date_trunc('month', created_at)", nativeQuery = true)
    List<Object[]> filteredDealRevenue(@Param("organizationName") String organizationName, @Param("year") int year, @Param("month") int month);

    @Query(value = "SELECT COALESCE(record_data ->> 'stage', 'Unspecified') AS stage, COUNT(*), COALESCE(SUM(NULLIF(regexp_replace(record_data ->> 'amount', '[^0-9.-]', '', 'g'), '')::numeric), 0) FROM crm_records WHERE module = 'deals' AND organization_name = :organizationName GROUP BY record_data ->> 'stage' ORDER BY COUNT(*) DESC", nativeQuery = true)
    List<Object[]> dealStageSummary(@Param("organizationName") String organizationName);

    @Query(value = "SELECT COALESCE(record_data ->> 'stage', 'Unspecified') AS stage, COUNT(*), COALESCE(SUM(NULLIF(regexp_replace(record_data ->> 'amount', '[^0-9.-]', '', 'g'), '')::numeric), 0) FROM crm_records WHERE module = 'deals' AND organization_name = :organizationName AND EXTRACT(YEAR FROM created_at) = :year AND (:month = 0 OR EXTRACT(MONTH FROM created_at) = :month) GROUP BY record_data ->> 'stage' ORDER BY COUNT(*) DESC", nativeQuery = true)
    List<Object[]> filteredDealStageSummary(@Param("organizationName") String organizationName, @Param("year") int year, @Param("month") int month);

    @Query(value = "SELECT id, module, COALESCE(record_data ->> 'name', record_data ->> 'title', record_data ->> 'subject', 'Record'), COALESCE(record_data ->> 'status', record_data ->> 'stage', ''), updated_at FROM crm_records WHERE organization_name = :organizationName AND created_by IS NOT NULL ORDER BY updated_at DESC LIMIT 5", nativeQuery = true)
    List<Object[]> recentActivity(@Param("organizationName") String organizationName);

    @Query(value = "SELECT COALESCE(record_data ->> 'title', 'Task'), COALESCE(record_data ->> 'dueDate', ''), COALESCE(record_data ->> 'priority', ''), COALESCE(record_data ->> 'status', '') FROM crm_records WHERE module = 'tasks' AND organization_name = :organizationName AND lower(COALESCE(record_data ->> 'status', '')) NOT IN ('completed', 'closed', 'done') ORDER BY updated_at DESC LIMIT 3", nativeQuery = true)
    List<Object[]> focusTasks(@Param("organizationName") String organizationName);
}
