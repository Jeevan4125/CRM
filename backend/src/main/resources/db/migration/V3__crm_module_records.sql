CREATE TABLE crm_records (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    module VARCHAR(40) NOT NULL,
    organization_name VARCHAR(120) NOT NULL DEFAULT 'default',
    record_data JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_by VARCHAR(160),
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_crm_records_module ON crm_records(module);
CREATE INDEX idx_crm_records_module_updated ON crm_records(module, updated_at DESC);
CREATE INDEX idx_crm_records_organization_module ON crm_records(organization_name, module);

INSERT INTO crm_records (module, record_data) VALUES
('leads', '{"name":"Alex Morgan","company":"Northwind","email":"alex@northwind.com","phone":"+1 (415) 555-0101","status":"Qualified","value":"$18,500","owner":"Sarah Lee"}'),
('leads', '{"name":"Priya Shah","company":"BluePeak","email":"priya@bluepeak.io","phone":"+44 7700 900123","status":"New","value":"$7,200","owner":"Mark Ross"}'),
('contacts', '{"name":"Amelia Foster","title":"VP of Sales","company":"Northwind","email":"amelia@northwind.com","phone":"+1 (415) 555-0102","status":"Active"}'),
('contacts', '{"name":"Ethan Brooks","title":"Operations Manager","company":"BluePeak","email":"ethan@bluepeak.io","phone":"+1 (415) 555-0119","status":"Active"}'),
('companies', '{"name":"Northwind","industry":"Logistics","employees":"250-500","location":"San Francisco, CA","owner":"Sarah Lee","status":"Customer"}'),
('companies', '{"name":"BluePeak","industry":"SaaS","employees":"50-100","location":"Austin, TX","owner":"Mark Ross","status":"Prospect"}'),
('deals', '{"name":"Northwind Expansion","stage":"Proposal","amount":"$42,000","closeDate":"2026-10-22","owner":"Sarah Lee","account":"Northwind"}'),
('deals', '{"name":"BluePeak Renewal","stage":"Negotiation","amount":"$28,500","closeDate":"2026-09-28","owner":"Mark Ross","account":"BluePeak"}'),
('tasks', '{"title":"Follow up with Alex Morgan","assignee":"Sarah Lee","dueDate":"2026-09-18","priority":"High","status":"Open"}'),
('calls', '{"contact":"Amelia Foster","date":"2026-09-17","duration":"18 min","outcome":"Positive","owner":"Sarah Lee"}'),
('products', '{"name":"Enterprise CRM","category":"Software","price":"$99","inventory":"Unlimited","status":"Active"}'),
('quotes', '{"customer":"Northwind","total":"$18,400","status":"Sent","validUntil":"2026-09-30","owner":"Sarah Lee"}'),
('invoices', '{"customer":"Northwind","total":"$14,200","status":"Paid","dueDate":"2026-09-15","owner":"Sarah Lee"}'),
('payments', '{"customer":"Northwind","amount":"$5,400","method":"Bank Transfer","date":"2026-09-14","status":"Completed"}'),
('tickets', '{"subject":"Login issue","customer":"Northwind","priority":"High","status":"Open","assignee":"Support Team"}'),
('campaigns', '{"name":"Q4 Product Launch","status":"Running","budget":"$12,000","owner":"Marketing","performance":"24% CTR"}'),
('reports', '{"title":"Revenue Overview","type":"Summary","updatedAt":"2026-09-17","owner":"Finance"}'),
('settings', '{"name":"Branding","category":"Appearance","status":"Configured"}');
