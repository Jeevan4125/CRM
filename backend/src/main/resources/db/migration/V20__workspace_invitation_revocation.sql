ALTER TABLE workspace_invitations
    ADD COLUMN IF NOT EXISTS revoked_at TIMESTAMP WITH TIME ZONE;

CREATE INDEX IF NOT EXISTS idx_workspace_invitations_status
    ON workspace_invitations(workspace_id, accepted_at, revoked_at, expires_at);
