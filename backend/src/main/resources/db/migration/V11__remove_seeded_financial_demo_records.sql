DELETE FROM crm_records
WHERE organization_name = 'default'
  AND ((module = 'products' AND record_data ->> 'name' = 'Enterprise CRM')
    OR (module = 'quotes' AND record_data ->> 'customer' = 'Northwind')
    OR (module = 'invoices' AND record_data ->> 'customer' = 'Northwind')
    OR (module = 'payments' AND record_data ->> 'customer' = 'Northwind'));