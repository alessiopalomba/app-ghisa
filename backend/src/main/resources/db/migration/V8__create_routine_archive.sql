-- Routines of a finished phase, kept as a full copy before they are moved on Hevy (ADR 0020).
-- payload is Hevy's routine JSON exactly as we had it: nothing is lost if the move on Hevy drops a field.
CREATE TABLE routine_archive (
    id               UUID        PRIMARY KEY,
    user_id          UUID        NOT NULL,
    routine_id       TEXT        NOT NULL,
    title            TEXT        NOT NULL,
    payload          JSONB       NOT NULL,
    plan_phase_id    UUID,
    archived_at      TIMESTAMPTZ NOT NULL,
    moved_on_hevy_at TIMESTAMPTZ,
    UNIQUE (user_id, routine_id)
);
