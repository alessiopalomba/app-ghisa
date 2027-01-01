-- Supplements the user takes and the days they took them (ADR 0031). Ids are made by the client.
CREATE TABLE supplement (
    user_id     UUID             NOT NULL,
    id          UUID             NOT NULL,
    name        TEXT             NOT NULL,
    catalog_key TEXT,
    dose_amount DOUBLE PRECISION,
    dose_unit   TEXT,
    timing      TEXT,
    notes       TEXT,
    active      BOOLEAN          NOT NULL,
    PRIMARY KEY (user_id, id)
);

CREATE TABLE supplement_intake (
    user_id       UUID NOT NULL,
    supplement_id UUID NOT NULL,
    date          DATE NOT NULL,
    PRIMARY KEY (user_id, supplement_id, date),
    FOREIGN KEY (user_id, supplement_id) REFERENCES supplement (user_id, id) ON DELETE CASCADE
);
