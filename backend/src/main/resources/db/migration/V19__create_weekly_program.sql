-- Weekly program, morning routine and runs (ADR 0033). Times are wall-clock times of the user: no time zone.
-- A row of weekly_session is one version of a session: valid from valid_from up to valid_until (excluded), so that
-- changing the program does not rewrite what was planned in the past. weekday: 1 = Monday, NULL = every day.
CREATE TABLE weekly_session (
    user_id          UUID             NOT NULL,
    id               UUID             NOT NULL,
    valid_from       DATE             NOT NULL,
    valid_until      DATE,
    weekday          INTEGER,
    start_time       TIME             NOT NULL,
    kind             TEXT             NOT NULL,
    routine_id       TEXT,
    run_kind         TEXT,
    duration_seconds INTEGER,
    distance_meters  DOUBLE PRECISION,
    notes            TEXT,
    PRIMARY KEY (user_id, id, valid_from)
);

-- What the user says about a session on a day: "Salto", and for strength whether to make it up (recover_on).
-- recover NULL = not answered yet.
CREATE TABLE session_choice (
    user_id    UUID    NOT NULL,
    session_id UUID    NOT NULL,
    date       DATE    NOT NULL,
    skipped    BOOLEAN NOT NULL,
    recover    BOOLEAN,
    recover_on DATE,
    PRIMARY KEY (user_id, session_id, date)
);

CREATE TABLE morning_exercise (
    user_id  UUID    NOT NULL,
    position INTEGER NOT NULL,
    name     TEXT    NOT NULL,
    sets     INTEGER NOT NULL,
    reps     INTEGER,
    seconds  INTEGER,
    PRIMARY KEY (user_id, position)
);

CREATE TABLE morning_done (
    user_id UUID NOT NULL,
    date    DATE NOT NULL,
    PRIMARY KEY (user_id, date)
);

CREATE TABLE run (
    user_id          UUID             NOT NULL,
    id               UUID             NOT NULL,
    date             DATE             NOT NULL,
    kind             TEXT             NOT NULL,
    duration_seconds INTEGER,
    distance_meters  DOUBLE PRECISION,
    effort           INTEGER,
    notes            TEXT,
    PRIMARY KEY (user_id, id)
);
