-- Food diary and targets (ADR 0030). Item ids are made by the client, so they are unique only per user.
CREATE TABLE nutrition_goal (
    user_id         UUID             NOT NULL PRIMARY KEY,
    goal            TEXT             NOT NULL,
    activity_factor DOUBLE PRECISION NOT NULL,
    manual_kcal     INTEGER,
    manual_protein  INTEGER,
    manual_fat      INTEGER,
    manual_carbs    INTEGER,
    weight_kg       DOUBLE PRECISION
);

-- Values per 100 g.
CREATE TABLE food (
    user_id UUID             NOT NULL,
    id      UUID             NOT NULL,
    name    TEXT             NOT NULL,
    kcal    DOUBLE PRECISION NOT NULL,
    protein DOUBLE PRECISION NOT NULL,
    carbs   DOUBLE PRECISION NOT NULL,
    fat     DOUBLE PRECISION NOT NULL,
    PRIMARY KEY (user_id, id)
);

-- Values of the eaten portion, copied: editing a food does not change the past.
CREATE TABLE meal_entry (
    user_id UUID             NOT NULL,
    id      UUID             NOT NULL,
    date    DATE             NOT NULL,
    meal    TEXT             NOT NULL,
    name    TEXT             NOT NULL,
    grams   DOUBLE PRECISION NOT NULL,
    kcal    DOUBLE PRECISION NOT NULL,
    protein DOUBLE PRECISION NOT NULL,
    carbs   DOUBLE PRECISION NOT NULL,
    fat     DOUBLE PRECISION NOT NULL,
    PRIMARY KEY (user_id, id)
);
CREATE INDEX meal_entry_by_date ON meal_entry (user_id, date);

CREATE TABLE saved_meal (
    user_id UUID NOT NULL,
    id      UUID NOT NULL,
    name    TEXT NOT NULL,
    PRIMARY KEY (user_id, id)
);

CREATE TABLE saved_meal_item (
    user_id    UUID             NOT NULL,
    meal_id    UUID             NOT NULL,
    item_index INTEGER          NOT NULL,
    name       TEXT             NOT NULL,
    grams      DOUBLE PRECISION NOT NULL,
    kcal       DOUBLE PRECISION NOT NULL,
    protein    DOUBLE PRECISION NOT NULL,
    carbs      DOUBLE PRECISION NOT NULL,
    fat        DOUBLE PRECISION NOT NULL,
    PRIMARY KEY (user_id, meal_id, item_index),
    FOREIGN KEY (user_id, meal_id) REFERENCES saved_meal (user_id, id) ON DELETE CASCADE
);
