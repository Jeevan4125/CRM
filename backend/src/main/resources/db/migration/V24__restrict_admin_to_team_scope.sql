UPDATE roles
SET data_scope = 'TEAM'
WHERE name = 'ADMIN';

DELETE FROM role_permissions rp
USING roles r, permissions p
WHERE rp.role_id = r.id
  AND rp.permission_id = p.id
  AND r.name = 'ADMIN'
  AND p.name IN ('SETTINGS_MANAGE', 'SECURITY_MANAGE', 'INTEGRATION_MANAGE');

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
JOIN permissions p ON p.name IN ('ROLE_MANAGE', 'USER_MANAGE')
WHERE r.name = 'ADMIN'
ON CONFLICT DO NOTHING;
