-- Workouts recorded in Ghisa (ADR 0028). The id is made by the phone, so it is unique only per user.
CREATE TABLE workout (
    user_id    UUID        NOT NULL,
    id         UUID        NOT NULL,
    title      TEXT        NOT NULL,
    routine_id TEXT,
    start_time TIMESTAMPTZ NOT NULL,
    end_time   TIMESTAMPTZ NOT NULL,
    PRIMARY KEY (user_id, id)
);

CREATE TABLE workout_set (
    user_id          UUID    NOT NULL,
    workout_id       UUID    NOT NULL,
    exercise_index   INTEGER NOT NULL,
    set_index        INTEGER NOT NULL,
    template_id      TEXT    NOT NULL,
    exercise_title   TEXT    NOT NULL,
    type             TEXT    NOT NULL,
    weight_kg        DOUBLE PRECISION,
    reps             INTEGER,
    duration_seconds INTEGER,
    distance_meters  DOUBLE PRECISION,
    rpe              DOUBLE PRECISION,
    completed_at     TIMESTAMPTZ,
    PRIMARY KEY (user_id, workout_id, exercise_index, set_index),
    FOREIGN KEY (user_id, workout_id) REFERENCES workout (user_id, id) ON DELETE CASCADE
);
