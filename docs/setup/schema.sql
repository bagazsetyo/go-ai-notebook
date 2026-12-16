-- Schema latihan untuk database BARU dan KOSONG.
-- Sesuaikan dengan schema yang sudah ada jika database Anda berisi data.
CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE notebook (
    id uuid PRIMARY KEY,
    name text NOT NULL,
    parent_id uuid REFERENCES notebook(id),
    created_at timestamptz NOT NULL,
    updated_at timestamptz,
    deleted_at timestamptz,
    is_deleted boolean NOT NULL DEFAULT false
);

CREATE TABLE note (
    id uuid PRIMARY KEY,
    title text NOT NULL,
    content text NOT NULL DEFAULT '',
    notebook_id uuid NOT NULL REFERENCES notebook(id),
    created_at timestamptz NOT NULL,
    updated_at timestamptz,
    deleted_at timestamptz,
    is_deleted boolean NOT NULL DEFAULT false
);

CREATE TABLE note_embedding (
    id uuid PRIMARY KEY,
    document text NOT NULL,
    embedding_value vector NOT NULL,
    note_id uuid NOT NULL REFERENCES note(id),
    created_at timestamptz NOT NULL,
    updated_at timestamptz,
    deleted_at timestamptz,
    is_deleted boolean NOT NULL DEFAULT false
);

CREATE INDEX note_notebook_id_idx ON note (notebook_id);
CREATE INDEX note_embedding_note_id_idx ON note_embedding (note_id);
