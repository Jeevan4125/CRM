CREATE INDEX IF NOT EXISTS idx_crm_records_data_gin
    ON crm_records USING GIN (record_data jsonb_path_ops);

CREATE INDEX IF NOT EXISTS idx_crm_records_org_module_created
    ON crm_records (organization_name, module, created_at DESC);
