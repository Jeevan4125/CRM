INSERT INTO crm_records (module, organization_name, record_data, created_by)
SELECT 'companies',
       w.name,
       jsonb_build_object('name', btrim(w.name), 'status', 'New'),
       w.owner_email
FROM workspaces w
WHERE w.onboarding_completed = TRUE
  AND btrim(w.name) <> ''
  AND NOT EXISTS (
      SELECT 1
      FROM crm_records c
      WHERE c.module = 'companies'
        AND c.organization_name = w.name
        AND lower(btrim(c.record_data ->> 'name')) = lower(btrim(w.name))
  );
