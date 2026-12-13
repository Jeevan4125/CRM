ALTER TABLE roles
    ADD COLUMN IF NOT EXISTS description VARCHAR(255),
    ADD COLUMN IF NOT EXISTS data_scope VARCHAR(20) NOT NULL DEFAULT 'ASSIGNED',
    ADD COLUMN IF NOT EXISTS system_role BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE permissions
    ADD COLUMN IF NOT EXISTS module VARCHAR(80),
    ADD COLUMN IF NOT EXISTS action VARCHAR(40);

UPDATE roles SET data_scope = 'SYSTEM', system_role = TRUE
WHERE name IN ('SUPER_ADMIN', 'ADMIN');

UPDATE roles SET data_scope = 'TEAM'
WHERE name IN ('SALES_MANAGER', 'MARKETING_MANAGER', 'ACCOUNTANT');

UPDATE roles SET data_scope = 'ASSIGNED'
WHERE name IN ('SALES_REP', 'SUPPORT_AGENT', 'VIEWER');

UPDATE permissions
SET module = CASE
        WHEN name = 'IMPORT_DATA' THEN 'IMPORT'
        WHEN name = 'EXPORT_DATA' THEN 'EXPORT'
        WHEN name = 'ROLE_MANAGE' THEN 'ROLES'
        WHEN name = 'USER_MANAGE' THEN 'USERS'
        WHEN name = 'SETTINGS_MANAGE' THEN 'SETTINGS'
        WHEN name = 'SECURITY_MANAGE' THEN 'SECURITY'
        WHEN name = 'INTEGRATION_MANAGE' THEN 'INTEGRATIONS'
        ELSE split_part(name, '_', 1)
    END,
    action = CASE
        WHEN name = 'IMPORT_DATA' THEN 'IMPORT'
        WHEN name = 'EXPORT_DATA' THEN 'EXPORT'
        ELSE substring(name FROM position('_' IN name) + 1)
    END
WHERE module IS NULL OR action IS NULL;

INSERT INTO permissions (id, name, description, module, action)
SELECT gen_random_uuid(), permission_name, permission_name || ' access', module_name, action_name
FROM (
    VALUES
        ('LEAD_ASSIGN', 'Assign leads', 'LEADS', 'ASSIGN'),
        ('CONTACT_ASSIGN', 'Assign contacts', 'CONTACTS', 'ASSIGN'),
        ('DEAL_ASSIGN', 'Assign deals', 'DEALS', 'ASSIGN'),
        ('DEAL_APPROVE', 'Approve deals', 'DEALS', 'APPROVE'),
        ('TASK_ASSIGN', 'Assign tasks', 'TASKS', 'ASSIGN'),
        ('REPORT_EXPORT', 'Export reports', 'REPORTS', 'EXPORT'),
        ('EXPORT_DATA', 'Export CRM data', 'EXPORT', 'EXPORT'),
        ('WORKFLOW_MANAGE', 'Manage workflow automation', 'WORKFLOW', 'MANAGE'),
        ('ROLE_MANAGE', 'Manage roles and permissions', 'ROLES', 'MANAGE'),
        ('USER_MANAGE', 'Manage users', 'USERS', 'MANAGE'),
        ('SECURITY_MANAGE', 'Manage security settings', 'SECURITY', 'MANAGE'),
        ('INTEGRATION_MANAGE', 'Manage integrations', 'INTEGRATIONS', 'MANAGE')
) AS seed(permission_name, description, module_name, action_name)
WHERE NOT EXISTS (SELECT 1 FROM permissions p WHERE p.name = seed.permission_name);

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
JOIN permissions p ON p.name IN (
    'LEAD_VIEW', 'LEAD_CREATE', 'LEAD_UPDATE', 'LEAD_DELETE', 'LEAD_ASSIGN',
    'CONTACT_VIEW', 'CONTACT_CREATE', 'CONTACT_UPDATE', 'CONTACT_DELETE', 'CONTACT_ASSIGN',
    'DEAL_VIEW', 'DEAL_CREATE', 'DEAL_UPDATE', 'DEAL_DELETE', 'DEAL_ASSIGN', 'DEAL_APPROVE',
    'TASK_VIEW', 'TASK_CREATE', 'TASK_UPDATE', 'TASK_DELETE', 'TASK_ASSIGN',
    'CALL_VIEW', 'CALL_CREATE', 'CALL_UPDATE', 'CALL_DELETE',
    'MEETING_VIEW', 'MEETING_CREATE', 'MEETING_UPDATE', 'MEETING_DELETE',
    'CAMPAIGN_VIEW', 'CAMPAIGN_CREATE', 'CAMPAIGN_UPDATE', 'CAMPAIGN_DELETE',
    'REPORT_VIEW', 'REPORT_EXPORT', 'EXPORT_DATA', 'IMPORT_DATA', 'WORKFLOW_MANAGE'
)
WHERE r.name = 'SALES_MANAGER'
ON CONFLICT DO NOTHING;

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
JOIN permissions p ON p.name IN (
    'LEAD_VIEW', 'LEAD_CREATE', 'LEAD_UPDATE', 'LEAD_ASSIGN',
    'CONTACT_VIEW', 'CONTACT_CREATE', 'CONTACT_UPDATE',
    'DEAL_VIEW', 'DEAL_CREATE', 'DEAL_UPDATE',
    'TASK_VIEW', 'TASK_CREATE', 'TASK_UPDATE',
    'CALL_VIEW', 'CALL_CREATE', 'CALL_UPDATE',
    'MEETING_VIEW', 'MEETING_CREATE', 'MEETING_UPDATE',
    'CAMPAIGN_VIEW', 'CAMPAIGN_CREATE', 'CAMPAIGN_UPDATE',
    'REPORT_VIEW'
)
WHERE r.name = 'SALES_REP'
ON CONFLICT DO NOTHING;

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
JOIN permissions p ON p.name IN (
    'USER_MANAGE', 'ROLE_MANAGE', 'SETTINGS_MANAGE', 'SECURITY_MANAGE', 'INTEGRATION_MANAGE'
)
WHERE r.name IN ('SUPER_ADMIN', 'ADMIN')
ON CONFLICT DO NOTHING;
