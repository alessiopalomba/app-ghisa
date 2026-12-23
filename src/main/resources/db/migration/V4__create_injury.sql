-- Injuries Alessio tracks in the app (ADR 0017). Our own data, not Hevy's: the first table the user writes to.
-- muscle_groups is a comma-separated list of muscle keys (the ones Hevy uses, e.g. "shoulders,triceps"):
-- shortcut, a few values per row; move to a child table if it ever needs queries by muscle.
-- estimate_source says who set estimated_recovery_days: DOCTOR (typed by the user after a visit) or CLAUDE
-- (a general, non-medical estimate). A doctor's estimate is never overwritten by Claude's.
CREATE TABLE injury (
    id                       UUID        PRIMARY KEY,
    user_id                  UUID        NOT NULL,
    body_area                TEXT        NOT NULL,
    kind                     TEXT        NOT NULL,
    description              TEXT,
    current_condition        TEXT,
    status                   TEXT        NOT NULL,
    muscle_groups            TEXT        NOT NULL DEFAULT '',
    started_on               DATE        NOT NULL,
    estimated_recovery_days  INTEGER,
    estimate_source          TEXT,
    estimate_set_on          DATE,
    resolved_on              DATE,
    created_at               TIMESTAMPTZ NOT NULL,
    updated_at               TIMESTAMPTZ NOT NULL
);
CREATE INDEX injury_user_idx ON injury (user_id, status);