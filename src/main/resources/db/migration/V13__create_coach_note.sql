-- What the coach remembers about a person (ADR 0026): short notes, saved only when the user confirms them.
CREATE TABLE coach_note (
    id         UUID        PRIMARY KEY,
    user_id    UUID        NOT NULL,
    text       TEXT        NOT NULL,
    created_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX coach_note_user_idx ON coach_note (user_id, created_at);
