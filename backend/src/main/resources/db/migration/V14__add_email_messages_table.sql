CREATE TABLE IF NOT EXISTS email_messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_name VARCHAR(120) NOT NULL,
    sender_email VARCHAR(160) NOT NULL,
    recipients VARCHAR(2000) NOT NULL,
    cc VARCHAR(2000),
    bcc VARCHAR(2000),
    subject VARCHAR(255) NOT NULL,
    body TEXT NOT NULL,
    status VARCHAR(30) NOT NULL,
    entity_type VARCHAR(60),
    entity_id UUID,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_email_org_created ON email_messages (organization_name, created_at DESC);
