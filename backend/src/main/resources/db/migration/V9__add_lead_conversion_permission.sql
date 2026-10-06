INSERT INTO permissions (id, name, description)
SELECT gen_random_uuid(), 'LEAD_CONVERT', 'Convert leads'
WHERE NOT EXISTS (SELECT 1 FROM permissions WHERE name = 'LEAD_CONVERT');

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r CROSS JOIN permissions p
WHERE p.name = 'LEAD_CONVERT'
  AND r.name IN ('SUPER_ADMIN', 'ADMIN', 'SALES_MANAGER', 'SALES_REP')
ON CONFLICT DO NOTHING;

DELETE FROM crm_records
WHERE module = 'leads'
  AND created_by IS NULL
  AND organization_name = 'default'
  AND record_data ->> 'email' IN ('alex@northwind.com', 'priya@bluepeak.io');