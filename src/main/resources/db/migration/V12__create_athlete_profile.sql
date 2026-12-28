-- What the coach should always know about the person (ADR 0026): one row per user, every answer optional.
-- Health data, like the injuries: it is sent to Claude with each request and never logged.
CREATE TABLE athlete_profile (
    user_id             UUID        PRIMARY KEY,
    goal                TEXT,
    birth_year          INTEGER,
    sex                 TEXT,
    height_cm           INTEGER,
    training_years      INTEGER,
    days_per_week       INTEGER,
    minutes_per_session INTEGER,
    equipment           TEXT,
    health_notes        TEXT,
    preferences         TEXT,
    updated_at          TIMESTAMPTZ NOT NULL
);
