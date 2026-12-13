CREATE TABLE sales_goals (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    period_year INTEGER NOT NULL,
    period_month INTEGER NOT NULL CHECK (period_month BETWEEN 1 AND 12),
    revenue_target NUMERIC(18,2) NOT NULL DEFAULT 0,
    leads_target INTEGER NOT NULL DEFAULT 0,
    deals_target INTEGER NOT NULL DEFAULT 0,
    created_by VARCHAR(160) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    UNIQUE(workspace_id, period_year, period_month)
);

CREATE INDEX idx_sales_goals_workspace_period
    ON sales_goals(workspace_id, period_year, period_month);
