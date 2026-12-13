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

    @Query(value = "SELECT * FROM crm_records WHERE (:scope = 'SYSTEM' OR organization_name = :organizationName) AND (:query = '' OR record_data::text ILIKE CONCAT('%', :query, '%')) AND (:scope != 'ASSIGNED' OR created_by = :email OR record_data ->> 'owner' = :email OR record_data ->> 'ownerEmail' = :email OR record_data ->> 'assignedTo' = :email OR record_data ->> 'assignedToEmail' = :email) ORDER BY updated_at DESC LIMIT 50", nativeQuery = true)
    List<CrmRecord> globalSearch(@Param("organizationName") String organizationName,
                                 @Param("scope") String scope,
                                 @Param("email") String email,
                                 @Param("query") String query,
                                 Pageable pageable);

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

    Optional<CrmRecord> findByIdAndModule(UUID id, String module);

    @Query(value = "SELECT * FROM crm_records WHERE module = :module AND (:scope = 'SYSTEM' OR organization_name = :organizationName) AND (:scope != 'ASSIGNED' OR created_by = :email OR record_data ->> 'owner' = :email OR record_data ->> 'ownerEmail' = :email OR record_data ->> 'assignedTo' = :email OR record_data ->> 'assignedToEmail' = :email) ORDER BY updated_at DESC",
            countQuery = "SELECT COUNT(*) FROM crm_records WHERE module = :module AND (:scope = 'SYSTEM' OR organization_name = :organizationName) AND (:scope != 'ASSIGNED' OR created_by = :email OR record_data ->> 'owner' = :email OR record_data ->> 'ownerEmail' = :email OR record_data ->> 'assignedTo' = :email OR record_data ->> 'assignedToEmail' = :email)",
            nativeQuery = true)
    Page<CrmRecord> findByModuleAndScope(@Param("module") String module,
                                         @Param("organizationName") String organizationName,
                                         @Param("scope") String scope,
                                         @Param("email") String email,
                                         Pageable pageable);

    @Query(value = "SELECT * FROM crm_records WHERE module = :module AND (:scope = 'SYSTEM' OR organization_name = :organizationName) AND record_data::text ILIKE CONCAT('%', :query, '%') AND (:scope != 'ASSIGNED' OR created_by = :email OR record_data ->> 'owner' = :email OR record_data ->> 'ownerEmail' = :email OR record_data ->> 'assignedTo' = :email OR record_data ->> 'assignedToEmail' = :email) ORDER BY updated_at DESC",
            countQuery = "SELECT COUNT(*) FROM crm_records WHERE module = :module AND (:scope = 'SYSTEM' OR organization_name = :organizationName) AND record_data::text ILIKE CONCAT('%', :query, '%') AND (:scope != 'ASSIGNED' OR created_by = :email OR record_data ->> 'owner' = :email OR record_data ->> 'ownerEmail' = :email OR record_data ->> 'assignedTo' = :email OR record_data ->> 'assignedToEmail' = :email)",
            nativeQuery = true)
    Page<CrmRecord> searchByModuleAndScope(@Param("module") String module,
                                           @Param("organizationName") String organizationName,
                                           @Param("scope") String scope,
                                           @Param("email") String email,
                                           @Param("query") String query,
                                           Pageable pageable);

    @Query(value = "SELECT * FROM crm_records WHERE module = 'tasks' AND (:scope = 'SYSTEM' OR organization_name = :organizationName) AND (:scope != 'ASSIGNED' OR created_by = :email OR record_data ->> 'owner' = :email OR record_data ->> 'ownerEmail' = :email OR record_data ->> 'assignedTo' = :email OR record_data ->> 'assignedToEmail' = :email) AND (:status IS NULL OR upper(COALESCE(record_data ->> 'status', '')) = upper(:status)) AND (:priority IS NULL OR upper(COALESCE(record_data ->> 'priority', '')) = upper(:priority)) AND (:overdue = false OR ((record_data ->> 'dueDate') IS NOT NULL AND record_data ->> 'dueDate' < CURRENT_DATE::text AND upper(COALESCE(record_data ->> 'status', '')) <> 'COMPLETED')) ORDER BY updated_at DESC",
            countQuery = "SELECT COUNT(*) FROM crm_records WHERE module = 'tasks' AND (:scope = 'SYSTEM' OR organization_name = :organizationName) AND (:scope != 'ASSIGNED' OR created_by = :email OR record_data ->> 'owner' = :email OR record_data ->> 'ownerEmail' = :email OR record_data ->> 'assignedTo' = :email OR record_data ->> 'assignedToEmail' = :email) AND (:status IS NULL OR upper(COALESCE(record_data ->> 'status', '')) = upper(:status)) AND (:priority IS NULL OR upper(COALESCE(record_data ->> 'priority', '')) = upper(:priority)) AND (:overdue = false OR ((record_data ->> 'dueDate') IS NOT NULL AND record_data ->> 'dueDate' < CURRENT_DATE::text AND upper(COALESCE(record_data ->> 'status', '')) <> 'COMPLETED'))",
            nativeQuery = true)
    Page<CrmRecord> findTasksByScope(@Param("organizationName") String organizationName,
                                     @Param("scope") String scope,
                                     @Param("email") String email,
                                     @Param("status") String status,
                                     @Param("priority") String priority,
                                     @Param("overdue") boolean overdue,
                                     Pageable pageable);

    @Query(value = "SELECT * FROM crm_records WHERE module = 'tasks' AND (:scope = 'SYSTEM' OR organization_name = :organizationName) AND record_data::text ILIKE CONCAT('%', :query, '%') AND (:scope != 'ASSIGNED' OR created_by = :email OR record_data ->> 'owner' = :email OR record_data ->> 'ownerEmail' = :email OR record_data ->> 'assignedTo' = :email OR record_data ->> 'assignedToEmail' = :email) AND (:status IS NULL OR upper(COALESCE(record_data ->> 'status', '')) = upper(:status)) AND (:priority IS NULL OR upper(COALESCE(record_data ->> 'priority', '')) = upper(:priority)) AND (:overdue = false OR ((record_data ->> 'dueDate') IS NOT NULL AND record_data ->> 'dueDate' < CURRENT_DATE::text AND upper(COALESCE(record_data ->> 'status', '')) <> 'COMPLETED')) ORDER BY updated_at DESC",
            countQuery = "SELECT COUNT(*) FROM crm_records WHERE module = 'tasks' AND (:scope = 'SYSTEM' OR organization_name = :organizationName) AND record_data::text ILIKE CONCAT('%', :query, '%') AND (:scope != 'ASSIGNED' OR created_by = :email OR record_data ->> 'owner' = :email OR record_data ->> 'ownerEmail' = :email OR record_data ->> 'assignedTo' = :email OR record_data ->> 'assignedToEmail' = :email) AND (:status IS NULL OR upper(COALESCE(record_data ->> 'status', '')) = upper(:status)) AND (:priority IS NULL OR upper(COALESCE(record_data ->> 'priority', '')) = upper(:priority)) AND (:overdue = false OR ((record_data ->> 'dueDate') IS NOT NULL AND record_data ->> 'dueDate' < CURRENT_DATE::text AND upper(COALESCE(record_data ->> 'status', '')) <> 'COMPLETED'))",
            nativeQuery = true)
    Page<CrmRecord> searchTasksByScope(@Param("organizationName") String organizationName,
                                       @Param("scope") String scope,
                                       @Param("email") String email,
                                       @Param("query") String query,
                                       @Param("status") String status,
                                       @Param("priority") String priority,
                                       @Param("overdue") boolean overdue,
                                       Pageable pageable);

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

                                                        @Query(value = "SELECT * FROM crm_records WHERE module = 'contacts' AND (:scope = 'SYSTEM' OR organization_name = :organizationName) AND record_data ->> 'companyId' = :companyId AND (:scope != 'ASSIGNED' OR created_by = :email OR record_data ->> 'owner' = :email OR record_data ->> 'ownerEmail' = :email OR record_data ->> 'assignedTo' = :email OR record_data ->> 'assignedToEmail' = :email) ORDER BY updated_at DESC", nativeQuery = true)
                                                        List<CrmRecord> findContactsByCompany(@Param("organizationName") String organizationName, @Param("companyId") String companyId, @Param("scope") String scope, @Param("email") String email);

                                                        @Query(value = "SELECT * FROM crm_records WHERE module = :module AND organization_name = :organizationName AND record_data ->> 'dealId' = :dealId ORDER BY created_at DESC", nativeQuery = true)
                                                        List<CrmRecord> findByRelatedDeal(@Param("module") String module, @Param("organizationName") String organizationName, @Param("dealId") String dealId);

                                                        @Query(value = "SELECT * FROM crm_records WHERE module = 'deals' AND (:scope = 'SYSTEM' OR organization_name = :organizationName) AND record_data ->> :field = :value AND (:scope != 'ASSIGNED' OR created_by = :email OR record_data ->> 'owner' = :email OR record_data ->> 'ownerEmail' = :email OR record_data ->> 'assignedTo' = :email OR record_data ->> 'assignedToEmail' = :email) ORDER BY updated_at DESC", nativeQuery = true)
                                                        List<CrmRecord> findDealsByRelation(@Param("organizationName") String organizationName, @Param("field") String field, @Param("value") String value, @Param("scope") String scope, @Param("email") String email);

                                                        @Query(value = "SELECT * FROM crm_records WHERE module IN ('tasks', 'calls', 'meetings') AND (:scope = 'SYSTEM' OR organization_name = :organizationName) AND (:scope != 'ASSIGNED' OR created_by = :email OR record_data ->> 'owner' = :email OR record_data ->> 'ownerEmail' = :email OR record_data ->> 'assignedTo' = :email OR record_data ->> 'assignedToEmail' = :email) ORDER BY updated_at DESC", nativeQuery = true)
                                                        List<CrmRecord> findActivities(@Param("organizationName") String organizationName, @Param("scope") String scope, @Param("email") String email);

                                                        @Query(value = "SELECT * FROM crm_records WHERE module IN ('tasks', 'calls', 'meetings') AND (:scope = 'SYSTEM' OR organization_name = :organizationName) AND (:scope != 'ASSIGNED' OR created_by = :email OR record_data ->> 'owner' = :email OR record_data ->> 'ownerEmail' = :email OR record_data ->> 'assignedTo' = :email OR record_data ->> 'assignedToEmail' = :email) AND ((module = 'tasks' AND record_data ->> 'dueDate' BETWEEN :startDate AND :endDate) OR (module = 'meetings' AND left(record_data ->> 'startDateTime', 10) BETWEEN :startDate AND :endDate) OR (module = 'calls' AND left(COALESCE(record_data ->> 'callDate', record_data ->> 'date'), 10) BETWEEN :startDate AND :endDate)) ORDER BY updated_at DESC", nativeQuery = true)
                                                        List<CrmRecord> findActivitiesBetween(@Param("organizationName") String organizationName, @Param("startDate") String startDate, @Param("endDate") String endDate, @Param("scope") String scope, @Param("email") String email);

                                                        @Query(value = "SELECT * FROM crm_records WHERE module IN ('tasks', 'calls', 'meetings') AND (:scope = 'SYSTEM' OR organization_name = :organizationName) AND record_data ->> 'relatedEntityType' = :entityType AND record_data ->> 'relatedEntityId' = :entityId AND (:scope != 'ASSIGNED' OR created_by = :email OR record_data ->> 'owner' = :email OR record_data ->> 'ownerEmail' = :email OR record_data ->> 'assignedTo' = :email OR record_data ->> 'assignedToEmail' = :email) ORDER BY updated_at DESC", nativeQuery = true)
                                                        List<CrmRecord> findActivitiesByRelatedEntity(@Param("organizationName") String organizationName, @Param("entityType") String entityType, @Param("entityId") String entityId, @Param("scope") String scope, @Param("email") String email);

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

    @Query(value = """
        SELECT COALESCE(SUM(amount), 0) AS open_pipeline,
               COALESCE(SUM(amount * probability), 0) AS weighted_forecast,
               COALESCE(AVG(probability), 0) AS average_probability
        FROM (
            SELECT NULLIF(regexp_replace(record_data ->> 'amount', '[^0-9.-]', '', 'g'), '')::numeric AS amount,
                   CASE lower(COALESCE(record_data ->> 'stage', record_data ->> 'status', ''))
                       WHEN 'qualified' THEN 0.25
                       WHEN 'proposal' THEN 0.50
                       WHEN 'negotiation' THEN 0.75
                       WHEN 'new' THEN 0.10
                       ELSE 0.20
                   END AS probability
            FROM crm_records
            WHERE module = 'deals'
              AND organization_name = :organizationName
              AND lower(COALESCE(record_data ->> 'stage', record_data ->> 'status', 'open')) NOT IN ('won', 'lost', 'closed won', 'closed lost')
        ) open_deals
        """, nativeQuery = true)
    List<Object[]> salesForecastSummary(@Param("organizationName") String organizationName);

    @Query(value = """
        SELECT to_char(CASE
                         WHEN COALESCE(record_data ->> 'closeDate', record_data ->> 'close_date') ~ '^\\d{4}-\\d{2}-\\d{2}$'
                         THEN to_date(COALESCE(record_data ->> 'closeDate', record_data ->> 'close_date'), 'YYYY-MM-DD')
                         ELSE created_at::date
                       END, 'YYYY-MM') AS month,
               COALESCE(SUM(NULLIF(regexp_replace(record_data ->> 'amount', '[^0-9.-]', '', 'g'), '')::numeric), 0) AS open_amount,
               COALESCE(SUM(NULLIF(regexp_replace(record_data ->> 'amount', '[^0-9.-]', '', 'g'), '')::numeric *
                   CASE lower(COALESCE(record_data ->> 'stage', record_data ->> 'status', ''))
                       WHEN 'qualified' THEN 0.25
                       WHEN 'proposal' THEN 0.50
                       WHEN 'negotiation' THEN 0.75
                       WHEN 'new' THEN 0.10
                       ELSE 0.20
                   END), 0) AS weighted_forecast
        FROM crm_records
        WHERE module = 'deals'
          AND organization_name = :organizationName
          AND lower(COALESCE(record_data ->> 'stage', record_data ->> 'status', 'open')) NOT IN ('won', 'lost', 'closed won', 'closed lost')
        GROUP BY 1
        ORDER BY 1
        """, nativeQuery = true)
    List<Object[]> monthlySalesForecast(@Param("organizationName") String organizationName);

    @Query(value = """
        SELECT CASE lower(COALESCE(record_data ->> 'stage', record_data ->> 'status', ''))
                   WHEN 'won' THEN 'Won'
                   WHEN 'closed won' THEN 'Won'
                   ELSE 'Lost'
               END AS outcome,
               COUNT(*) AS deal_count,
               COALESCE(SUM(NULLIF(regexp_replace(record_data ->> 'amount', '[^0-9.-]', '', 'g'), '')::numeric), 0) AS deal_value
        FROM crm_records
        WHERE module = 'deals'
          AND organization_name = :organizationName
          AND lower(COALESCE(record_data ->> 'stage', record_data ->> 'status', '')) IN ('won', 'lost', 'closed won', 'closed lost')
        GROUP BY 1
        """, nativeQuery = true)
    List<Object[]> winLossSummary(@Param("organizationName") String organizationName);

    @Query(value = """
        SELECT COALESCE(record_data ->> 'source', record_data ->> 'leadSource', 'Unspecified') AS source,
               COUNT(*) AS lead_count,
               COUNT(*) FILTER (WHERE lower(COALESCE(record_data ->> 'status', '')) = 'converted') AS converted_count
        FROM crm_records
        WHERE module = 'leads' AND organization_name = :organizationName
        GROUP BY 1
        ORDER BY lead_count DESC
        """, nativeQuery = true)
    List<Object[]> leadSourceConversion(@Param("organizationName") String organizationName);

    @Query(value = """
        SELECT COALESCE(record_data ->> 'owner', 'Unassigned') AS owner,
               COUNT(*) AS deal_count,
               COUNT(*) FILTER (WHERE lower(COALESCE(record_data ->> 'stage', record_data ->> 'status', '')) IN ('won', 'closed won')) AS won_count,
               COUNT(*) FILTER (WHERE lower(COALESCE(record_data ->> 'stage', record_data ->> 'status', '')) IN ('lost', 'closed lost')) AS lost_count,
               COALESCE(SUM(CASE WHEN lower(COALESCE(record_data ->> 'stage', record_data ->> 'status', '')) IN ('won', 'closed won')
                                 THEN NULLIF(regexp_replace(record_data ->> 'amount', '[^0-9.-]', '', 'g'), '')::numeric ELSE 0 END), 0) AS won_value,
               COALESCE(SUM(CASE WHEN lower(COALESCE(record_data ->> 'stage', record_data ->> 'status', '')) NOT IN ('won', 'lost', 'closed won', 'closed lost')
                                 THEN NULLIF(regexp_replace(record_data ->> 'amount', '[^0-9.-]', '', 'g'), '')::numeric ELSE 0 END), 0) AS pipeline_value
        FROM crm_records
        WHERE module = 'deals' AND organization_name = :organizationName
        GROUP BY 1
        ORDER BY won_value DESC
        """, nativeQuery = true)
    List<Object[]> representativePerformance(@Param("organizationName") String organizationName);

    @Query(value = """
        SELECT CASE
                   WHEN CURRENT_DATE - created_at::date <= 30 THEN '0-30 days'
                   WHEN CURRENT_DATE - created_at::date <= 60 THEN '31-60 days'
                   WHEN CURRENT_DATE - created_at::date <= 90 THEN '61-90 days'
                   ELSE '90+ days'
               END AS age_bucket,
               COUNT(*) AS deal_count,
               COALESCE(SUM(NULLIF(regexp_replace(record_data ->> 'amount', '[^0-9.-]', '', 'g'), '')::numeric), 0) AS pipeline_value
        FROM crm_records
        WHERE module = 'deals'
          AND organization_name = :organizationName
          AND lower(COALESCE(record_data ->> 'stage', record_data ->> 'status', 'open')) NOT IN ('won', 'lost', 'closed won', 'closed lost')
        GROUP BY 1
        ORDER BY MIN(CASE
                        WHEN CURRENT_DATE - created_at::date <= 30 THEN 1
                        WHEN CURRENT_DATE - created_at::date <= 60 THEN 2
                        WHEN CURRENT_DATE - created_at::date <= 90 THEN 3
                        ELSE 4
                     END)
        """, nativeQuery = true)
    List<Object[]> pipelineAging(@Param("organizationName") String organizationName);

    @Query(value = "SELECT COALESCE(SUM(NULLIF(regexp_replace(record_data ->> 'amount', '[^0-9.-]', '', 'g'), '')::numeric), 0) FROM crm_records WHERE module = 'deals' AND organization_name = :organizationName AND lower(COALESCE(record_data ->> 'stage', record_data ->> 'status', '')) IN ('won', 'closed won') AND EXTRACT(YEAR FROM created_at) = :year AND EXTRACT(MONTH FROM created_at) = :month", nativeQuery = true)
    java.math.BigDecimal sumWonDealsByPeriod(@Param("organizationName") String organizationName, @Param("year") int year, @Param("month") int month);

    @Query(value = "SELECT COUNT(*) FROM crm_records WHERE module = 'deals' AND organization_name = :organizationName AND lower(COALESCE(record_data ->> 'stage', record_data ->> 'status', '')) IN ('won', 'closed won') AND EXTRACT(YEAR FROM created_at) = :year AND EXTRACT(MONTH FROM created_at) = :month", nativeQuery = true)
    long countWonDealsByPeriod(@Param("organizationName") String organizationName, @Param("year") int year, @Param("month") int month);

    @Query(value = "SELECT COALESCE(record_data ->> 'stage', 'Unspecified') AS stage, COUNT(*), COALESCE(SUM(NULLIF(regexp_replace(record_data ->> 'amount', '[^0-9.-]', '', 'g'), '')::numeric), 0) FROM crm_records WHERE module = 'deals' AND (:scope = 'SYSTEM' OR organization_name = :organizationName) AND (:scope != 'ASSIGNED' OR created_by = :email OR record_data ->> 'owner' = :email OR record_data ->> 'ownerEmail' = :email OR record_data ->> 'assignedTo' = :email OR record_data ->> 'assignedToEmail' = :email) GROUP BY record_data ->> 'stage' ORDER BY COUNT(*) DESC", nativeQuery = true)
    List<Object[]> dealStageSummary(@Param("organizationName") String organizationName, @Param("scope") String scope, @Param("email") String email);

    @Query(value = """
        WITH deals AS (
            SELECT cr.updated_at,
                   GREATEST(cr.updated_at, COALESCE(
                       (SELECT MAX(activity.created_at) FROM activities activity
                        WHERE activity.organization_name = cr.organization_name
                          AND activity.entity_type = upper(cr.module)
                          AND activity.entity_id = cr.id),
                       cr.updated_at
                   )) AS last_touched_at,
                   lower(COALESCE(cr.record_data ->> 'stage', cr.record_data ->> 'status', 'open')) AS stage,
                   COALESCE(NULLIF(regexp_replace(cr.record_data ->> 'amount', '[^0-9.-]', '', 'g'), '')::numeric, 0) AS amount,
                   COALESCE(
                       NULLIF(regexp_replace(cr.record_data ->> 'probability', '[^0-9.-]', '', 'g'), '')::numeric / 100,
                       CASE lower(COALESCE(cr.record_data ->> 'stage', cr.record_data ->> 'status', ''))
                           WHEN 'qualified' THEN 0.25
                           WHEN 'proposal' THEN 0.50
                           WHEN 'negotiation' THEN 0.75
                           WHEN 'new' THEN 0.10
                           ELSE 0.20
                       END
                   ) AS probability,
                   COALESCE(cr.record_data ->> 'expectedCloseDate', cr.record_data ->> 'closeDate', cr.record_data ->> 'close_date') AS close_date
            FROM crm_records cr
            WHERE cr.module = 'deals'
              AND (:scope = 'SYSTEM' OR cr.organization_name = :organizationName)
              AND (:scope != 'ASSIGNED' OR cr.created_by = :email
                   OR cr.record_data ->> 'owner' = :email
                   OR cr.record_data ->> 'ownerEmail' = :email
                   OR cr.record_data ->> 'assignedTo' = :email
                   OR cr.record_data ->> 'assignedToEmail' = :email)
        )
        SELECT COUNT(*) FILTER (WHERE stage NOT IN ('won', 'lost', 'closed won', 'closed lost')) AS open_count,
               COALESCE(SUM(amount) FILTER (WHERE stage NOT IN ('won', 'lost', 'closed won', 'closed lost')), 0) AS open_value,
               COALESCE(SUM(amount * LEAST(1, GREATEST(0, probability)))
                   FILTER (WHERE stage NOT IN ('won', 'lost', 'closed won', 'closed lost')), 0) AS weighted_forecast,
               COUNT(*) FILTER (WHERE stage IN ('won', 'closed won')) AS won_count,
               COUNT(*) FILTER (WHERE stage IN ('lost', 'closed lost')) AS lost_count,
               COUNT(*) FILTER (
                   WHERE stage NOT IN ('won', 'lost', 'closed won', 'closed lost')
                     AND last_touched_at <= NOW() - (:stalledDays * INTERVAL '1 day')
               ) AS stalled_count,
               COUNT(*) FILTER (
                   WHERE stage NOT IN ('won', 'lost', 'closed won', 'closed lost')
                     AND close_date ~ '^\\d{4}-\\d{2}-\\d{2}$'
                     AND close_date < CURRENT_DATE::text
               ) AS overdue_count
        FROM deals
        """, nativeQuery = true)
    List<Object[]> pipelineInsights(@Param("organizationName") String organizationName,
                                    @Param("scope") String scope,
                                    @Param("email") String email,
                                    @Param("stalledDays") int stalledDays);

    @Query(value = "SELECT COALESCE(record_data ->> 'stage', 'Unspecified') AS stage, COUNT(*), COALESCE(SUM(NULLIF(regexp_replace(record_data ->> 'amount', '[^0-9.-]', '', 'g'), '')::numeric), 0) FROM crm_records WHERE module = 'deals' AND organization_name = :organizationName AND EXTRACT(YEAR FROM created_at) = :year AND (:month = 0 OR EXTRACT(MONTH FROM created_at) = :month) GROUP BY record_data ->> 'stage' ORDER BY COUNT(*) DESC", nativeQuery = true)
    List<Object[]> filteredDealStageSummary(@Param("organizationName") String organizationName, @Param("year") int year, @Param("month") int month);

    @Query(value = "SELECT id, module, COALESCE(record_data ->> 'name', record_data ->> 'title', record_data ->> 'subject', 'Record'), COALESCE(record_data ->> 'status', record_data ->> 'stage', ''), updated_at FROM crm_records WHERE organization_name = :organizationName AND created_by IS NOT NULL ORDER BY updated_at DESC LIMIT 5", nativeQuery = true)
    List<Object[]> recentActivity(@Param("organizationName") String organizationName);

    @Query(value = "SELECT COALESCE(record_data ->> 'title', 'Task'), COALESCE(record_data ->> 'dueDate', ''), COALESCE(record_data ->> 'priority', ''), COALESCE(record_data ->> 'status', '') FROM crm_records WHERE module = 'tasks' AND organization_name = :organizationName AND lower(COALESCE(record_data ->> 'status', '')) NOT IN ('completed', 'closed', 'done') ORDER BY updated_at DESC LIMIT 3", nativeQuery = true)
    List<Object[]> focusTasks(@Param("organizationName") String organizationName);
}
