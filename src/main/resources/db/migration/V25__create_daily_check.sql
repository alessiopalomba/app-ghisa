-- The morning check (ADR 0040): how the user slept and feels, one per day. soreness 5 = very sore. Health data.
CREATE TABLE daily_check (
    user_id  UUID    NOT NULL,
    date     DATE    NOT NULL,
    sleep    INTEGER NOT NULL CHECK (sleep BETWEEN 1 AND 5),
    energy   INTEGER NOT NULL CHECK (energy BETWEEN 1 AND 5),
    soreness INTEGER NOT NULL CHECK (soreness BETWEEN 1 AND 5),
    note     TEXT    CHECK (length(note) <= 500),
    PRIMARY KEY (user_id, date)
);
