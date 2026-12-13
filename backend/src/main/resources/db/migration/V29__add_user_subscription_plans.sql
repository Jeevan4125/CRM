CREATE TABLE user_subscriptions (
    user_id UUID PRIMARY KEY,
    current_plan VARCHAR(32) NOT NULL DEFAULT 'FREE',
    pending_plan VARCHAR(32),
    status VARCHAR(32) NOT NULL DEFAULT 'ACTIVE',
    requested_at TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_user_subscriptions_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT chk_user_subscriptions_current_plan CHECK (current_plan IN ('FREE', 'STARTER', 'PROFESSIONAL')),
    CONSTRAINT chk_user_subscriptions_pending_plan CHECK (pending_plan IS NULL OR pending_plan IN ('STARTER', 'PROFESSIONAL')),
    CONSTRAINT chk_user_subscriptions_status CHECK (status IN ('ACTIVE', 'UPGRADE_REQUESTED'))
);

INSERT INTO user_subscriptions (user_id, current_plan, status)
SELECT id, 'FREE', 'ACTIVE'
FROM users;
