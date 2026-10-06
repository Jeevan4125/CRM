CREATE TABLE IF NOT EXISTS document_folders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_name VARCHAR(120) NOT NULL,
    name VARCHAR(180) NOT NULL,
    parent_id UUID REFERENCES document_folders(id) ON DELETE RESTRICT,
    owner_id UUID NOT NULL REFERENCES users(id),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_document_folder_name UNIQUE (organization_name, parent_id, name)
);

CREATE TABLE IF NOT EXISTS documents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_name VARCHAR(120) NOT NULL,
    name VARCHAR(255) NOT NULL,
    original_name VARCHAR(255) NOT NULL,
    stored_name VARCHAR(120) NOT NULL UNIQUE,
    storage_key VARCHAR(500) NOT NULL UNIQUE,
    mime_type VARCHAR(160) NOT NULL,
    extension VARCHAR(20) NOT NULL,
    file_size BIGINT NOT NULL,
    folder_id UUID REFERENCES document_folders(id) ON DELETE SET NULL,
    owner_id UUID NOT NULL REFERENCES users(id),
    author_id UUID NOT NULL REFERENCES users(id),
    is_favorite BOOLEAN NOT NULL DEFAULT FALSE,
    is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMP WITH TIME ZONE
);

CREATE TABLE IF NOT EXISTS document_permissions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    document_id UUID NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    permission VARCHAR(20) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_document_permission UNIQUE (document_id, user_id),
    CONSTRAINT ck_document_permission CHECK (permission IN ('VIEWER', 'EDITOR'))
);

CREATE INDEX IF NOT EXISTS idx_document_org_folder ON documents (organization_name, folder_id, is_deleted);
CREATE INDEX IF NOT EXISTS idx_document_org_created ON documents (organization_name, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_document_org_favorite ON documents (organization_name, is_favorite, is_deleted);
CREATE INDEX IF NOT EXISTS idx_document_folder_org ON document_folders (organization_name, parent_id);
CREATE INDEX IF NOT EXISTS idx_document_permission_user ON document_permissions (user_id, document_id);
