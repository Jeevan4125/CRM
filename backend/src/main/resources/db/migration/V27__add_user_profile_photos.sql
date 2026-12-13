CREATE TABLE user_profile_photos (
    user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    image_data TEXT NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
