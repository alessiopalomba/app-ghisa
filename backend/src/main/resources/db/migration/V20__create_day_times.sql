-- When the user wakes up and eats (ADR 0034). Wall-clock times, like the weekly program: no time zone.
CREATE TABLE wake_time (
    user_id UUID PRIMARY KEY,
    at_time TIME NOT NULL
);

CREATE TABLE meal_time (
    user_id  UUID    NOT NULL,
    position INTEGER NOT NULL,
    name     TEXT    NOT NULL,
    at_time  TIME    NOT NULL,
    PRIMARY KEY (user_id, position)
);
