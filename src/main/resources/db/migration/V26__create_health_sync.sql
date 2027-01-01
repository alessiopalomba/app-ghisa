-- Apple Health exchange through an iOS Shortcut (ADR 0041).
-- One personal access key per user; only its SHA-256 is kept.
CREATE TABLE health_token (
    user_id    UUID        PRIMARY KEY,
    token_hash TEXT        NOT NULL UNIQUE,
    created_at TIMESTAMPTZ NOT NULL
);

-- What the phone sends for a day: weight and the sleep of the night that ended that day. Health data.
CREATE TABLE health_day (
    user_id       UUID             NOT NULL,
    date          DATE             NOT NULL,
    weight_kg     DOUBLE PRECISION CHECK (weight_kg BETWEEN 30 AND 300),
    sleep_minutes INTEGER          CHECK (sleep_minutes BETWEEN 1 AND 1440),
    PRIMARY KEY (user_id, date),
    CHECK (weight_kg IS NOT NULL OR sleep_minutes IS NOT NULL)
);
