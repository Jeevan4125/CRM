INSERT INTO permissions (id, name, description, module, action)
SELECT gen_random_uuid(), permission_name, permission_name || ' access', module_name, action_name
FROM (
    VALUES
        ('COMMUNICATION_VIEW', 'View communication history', 'COMMUNICATION', 'VIEW'),
        ('COMMUNICATION_CREATE', 'Send messages', 'COMMUNICATION', 'CREATE'),
        ('COMMUNICATION_MANAGE', 'Manage communication channels', 'COMMUNICATION', 'MANAGE'),
        ('DOCUMENT_VIEW', 'View documents', 'DOCUMENT', 'VIEW'),
        ('DOCUMENT_CREATE', 'Create documents', 'DOCUMENT', 'CREATE'),
        ('DOCUMENT_UPDATE', 'Edit documents', 'DOCUMENT', 'UPDATE'),
        ('DOCUMENT_DELETE', 'Delete documents', 'DOCUMENT', 'DELETE'),
        ('WORKFLOW_VIEW', 'View workflow automation', 'WORKFLOW', 'VIEW'),
        ('REPORT_CREATE', 'Create reports', 'REPORT', 'CREATE'),
        ('REPORT_UPDATE', 'Edit reports', 'REPORT', 'UPDATE'),
        ('REPORT_DELETE', 'Delete reports', 'REPORT', 'DELETE')
) AS seed(permission_name, description, module_name, action_name)
WHERE NOT EXISTS (SELECT 1 FROM permissions p WHERE p.name = seed.permission_name);

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
JOIN permissions p ON p.name IN (
    'COMMUNICATION_VIEW', 'COMMUNICATION_CREATE', 'COMMUNICATION_MANAGE',
    'DOCUMENT_VIEW', 'DOCUMENT_CREATE', 'DOCUMENT_UPDATE', 'DOCUMENT_DELETE',
    'WORKFLOW_VIEW', 'REPORT_CREATE', 'REPORT_UPDATE', 'REPORT_DELETE'
)
WHERE r.name = 'SALES_MANAGER'
ON CONFLICT DO NOTHING;

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
JOIN permissions p ON p.name IN (
    'COMMUNICATION_VIEW', 'COMMUNICATION_CREATE', 'WORKFLOW_VIEW',
    'DOCUMENT_VIEW', 'DOCUMENT_CREATE', 'DOCUMENT_UPDATE'
)
WHERE r.name = 'SALES_REP'
ON CONFLICT DO NOTHING;
