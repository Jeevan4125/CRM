CREATE TABLE IF NOT EXISTS import_jobs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    module VARCHAR(40) NOT NULL,
    organization_name VARCHAR(120) NOT NULL,
    created_by VARCHAR(160) NOT NULL,
    file_name VARCHAR(255),
    status VARCHAR(30) NOT NULL DEFAULT 'QUEUED',
    total_rows INTEGER NOT NULL DEFAULT 0,
    valid_rows INTEGER NOT NULL DEFAULT 0,
    invalid_rows INTEGER NOT NULL DEFAULT 0,
    config_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    summary_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    error_summary TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    completed_at TIMESTAMP WITH TIME ZONE
);

CREATE INDEX IF NOT EXISTS idx_import_jobs_org_created ON import_jobs (organization_name, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_import_jobs_status ON import_jobs (status);

INSERT INTO permissions (id, name, description)
SELECT gen_random_uuid(), permission_name, permission_name || ' access'
FROM unnest(ARRAY[
  'IMPORT_DATA'
]) AS permission_name
WHERE NOT EXISTS (SELECT 1 FROM permissions p WHERE p.name = permission_name);

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
CROSS JOIN permissions p
WHERE p.name = 'IMPORT_DATA'
  AND r.name IN ('SUPER_ADMIN', 'ADMIN', 'SALES_MANAGER', 'SALES_REP')
ON CONFLICT DO NOTHING;
