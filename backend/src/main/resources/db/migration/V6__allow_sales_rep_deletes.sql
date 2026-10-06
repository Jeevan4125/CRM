INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
CROSS JOIN permissions p
WHERE r.name = 'SALES_REP'
  AND p.name IN ('LEAD_DELETE', 'CONTACT_DELETE', 'DEAL_DELETE')
ON CONFLICT DO NOTHING;
