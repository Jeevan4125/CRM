CREATE INDEX idx_workspace_members_user_status
    ON workspace_members(user_id, status);
