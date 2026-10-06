INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r CROSS JOIN permissions p
WHERE r.name IN ('SUPER_ADMIN', 'ADMIN')
   OR (r.name = 'SALES_MANAGER' AND p.name LIKE ANY (ARRAY['LEAD_%', 'CONTACT_%', 'DEAL_%']))
   OR (r.name = 'SALES_REP' AND p.name IN ('LEAD_VIEW', 'LEAD_CREATE', 'LEAD_UPDATE', 'CONTACT_VIEW', 'CONTACT_CREATE', 'CONTACT_UPDATE', 'DEAL_VIEW', 'DEAL_CREATE', 'DEAL_UPDATE'))
   OR (r.name = 'VIEWER' AND p.name LIKE '%_VIEW')
ON CONFLICT DO NOTHING;
