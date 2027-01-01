-- The people who may log in (ADR 0021): invited only, there is no sign-up.
-- email is stored in lower case. google_sub is Google's stable id for the person, written at the first login:
-- later logins must match it, so taking over an email address is not enough to get in.
CREATE TABLE app_user (
    id            UUID         PRIMARY KEY,
    email         VARCHAR(320) NOT NULL UNIQUE,
    role          VARCHAR(20)  NOT NULL,
    google_sub    VARCHAR(255) UNIQUE,
    created_at    TIMESTAMPTZ  NOT NULL,
    last_login_at TIMESTAMPTZ
);
