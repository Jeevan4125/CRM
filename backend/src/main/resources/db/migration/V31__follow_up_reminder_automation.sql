CREATE TABLE follow_up_reminder_settings (
    workspace_id UUID PRIMARY KEY REFERENCES workspaces(id) ON DELETE CASCADE,
    lead_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    lead_stale_days INTEGER NOT NULL DEFAULT 3 CHECK (lead_stale_days BETWEEN 1 AND 90),
    deal_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    deal_stalled_days INTEGER NOT NULL DEFAULT 7 CHECK (deal_stalled_days BETWEEN 1 AND 90),
    repeat_days INTEGER NOT NULL DEFAULT 7 CHECK (repeat_days BETWEEN 1 AND 90),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO follow_up_reminder_settings (workspace_id)
SELECT id FROM workspaces
ON CONFLICT (workspace_id) DO NOTHING;

CREATE TABLE follow_up_reminder_state (
    workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    reminder_type VARCHAR(30) NOT NULL CHECK (reminder_type IN ('LEAD_STALE', 'DEAL_STALLED')),
    record_id UUID NOT NULL,
    last_reminded_at TIMESTAMPTZ,
    last_task_id UUID,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (workspace_id, reminder_type, record_id)
);

CREATE INDEX idx_follow_up_reminder_state_record
    ON follow_up_reminder_state (record_id);

CREATE INDEX idx_crm_records_org_module_updated_at
    ON crm_records (organization_name, module, updated_at);

CREATE INDEX idx_activities_org_entity_created_at
    ON activities (organization_name, entity_type, entity_id, created_at DESC);
