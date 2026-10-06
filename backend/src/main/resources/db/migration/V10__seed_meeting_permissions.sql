INSERT INTO permissions (id, name, description)
SELECT gen_random_uuid(), permission_name, permission_name || ' access'
FROM unnest(ARRAY['MEETING_VIEW', 'MEETING_CREATE', 'MEETING_UPDATE', 'MEETING_DELETE']) AS permission_name
WHERE NOT EXISTS (SELECT 1 FROM permissions p WHERE p.name = permission_name);

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r CROSS JOIN permissions p
WHERE r.name IN ('SUPER_ADMIN', 'ADMIN') OR (r.name = 'SALES_REP' AND p.name LIKE 'MEETING_%')
ON CONFLICT DO NOTHING;