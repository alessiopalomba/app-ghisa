-- Routines made in Ghisa (ADR 0029). The id is made by the client, so it is unique only per user.
CREATE TABLE own_routine (
    user_id        UUID        NOT NULL,
    id             UUID        NOT NULL,
    title          TEXT        NOT NULL,
    folder         TEXT,
    source_hevy_id TEXT,
    updated_at     TIMESTAMPTZ NOT NULL,
    PRIMARY KEY (user_id, id),
    UNIQUE (user_id, source_hevy_id)
);

CREATE TABLE own_routine_exercise (
    user_id        UUID    NOT NULL,
    routine_id     UUID    NOT NULL,
    exercise_index INTEGER NOT NULL,
    template_id    TEXT    NOT NULL,
    title          TEXT    NOT NULL,
    rest_seconds   INTEGER,
    notes          TEXT,
    PRIMARY KEY (user_id, routine_id, exercise_index),
    FOREIGN KEY (user_id, routine_id) REFERENCES own_routine (user_id, id) ON DELETE CASCADE
);

CREATE TABLE own_routine_set (
    user_id          UUID    NOT NULL,
    routine_id       UUID    NOT NULL,
    exercise_index   INTEGER NOT NULL,
    set_index        INTEGER NOT NULL,
    type             TEXT    NOT NULL,
    weight_kg        DOUBLE PRECISION,
    reps             INTEGER,
    duration_seconds INTEGER,
    distance_meters  DOUBLE PRECISION,
    PRIMARY KEY (user_id, routine_id, exercise_index, set_index),
    FOREIGN KEY (user_id, routine_id) REFERENCES own_routine (user_id, id) ON DELETE CASCADE
);
