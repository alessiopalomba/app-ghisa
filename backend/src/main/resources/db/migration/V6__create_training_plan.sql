-- The yearly training plan Alessio follows (ADR 0020): our own data, not Hevy's.
-- A plan has ordered phases; a phase has a kind, a length in weeks and the Hevy routines made for it.
-- Dates are not stored: the start of a phase is the plan start plus the weeks of the phases before it.
-- routine_ids is a comma-separated list of Hevy routine ids (shortcut, a few values per row, like injury.muscle_groups).
CREATE TABLE training_plan (
    id            UUID        PRIMARY KEY,
    user_id       UUID        NOT NULL,
    name          TEXT        NOT NULL,
    goal          TEXT,
    days_per_week INTEGER     NOT NULL,
    starts_on     DATE        NOT NULL,
    status        TEXT        NOT NULL,
    created_at    TIMESTAMPTZ NOT NULL,
    updated_at    TIMESTAMPTZ NOT NULL
);
CREATE INDEX training_plan_user_idx ON training_plan (user_id, status);

CREATE TABLE plan_phase (
    id          UUID    PRIMARY KEY,
    plan_id     UUID    NOT NULL REFERENCES training_plan (id),
    user_id     UUID    NOT NULL,
    position    INTEGER NOT NULL,
    kind        TEXT    NOT NULL,
    name        TEXT    NOT NULL,
    weeks       INTEGER NOT NULL,
    notes       TEXT,
    routine_ids TEXT    NOT NULL DEFAULT '',
    UNIQUE (plan_id, position)
);
