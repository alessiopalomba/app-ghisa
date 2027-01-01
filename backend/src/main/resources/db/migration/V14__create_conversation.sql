-- Saved chats with the coach (ADR 0026). Health talk: kept until the user deletes it, never logged.
CREATE TABLE conversation (
    id         UUID        PRIMARY KEY,
    user_id    UUID        NOT NULL,
    title      TEXT        NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX conversation_user_idx ON conversation (user_id, updated_at);

CREATE TABLE chat_message (
    id              BIGINT      GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id         UUID        NOT NULL,
    conversation_id UUID        NOT NULL REFERENCES conversation (id) ON DELETE CASCADE,
    role            TEXT        NOT NULL,
    content         TEXT        NOT NULL
);
CREATE INDEX chat_message_conversation_idx ON chat_message (conversation_id, id);
