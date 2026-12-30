-- The coach at meal times (ADR 0036): what the user can eat, and one suggestion for each meal of a day.
CREATE TABLE meal_preference (
    user_id         UUID    PRIMARY KEY,
    allergies       TEXT    NOT NULL,
    avoid           TEXT    NOT NULL,
    cooking_minutes INTEGER NOT NULL,
    on_request_only BOOLEAN NOT NULL
);

CREATE TABLE meal_suggestion (
    user_id    UUID        NOT NULL,
    date       DATE        NOT NULL,
    at_time    TIME        NOT NULL,
    pending    BOOLEAN     NOT NULL,
    payload    TEXT,
    error      TEXT,
    calls      INTEGER     NOT NULL,
    others     INTEGER     NOT NULL,
    eaten      BOOLEAN     NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL,
    PRIMARY KEY (user_id, date, at_time)
);
