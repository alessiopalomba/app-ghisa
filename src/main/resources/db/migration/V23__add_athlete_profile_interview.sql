-- What the coach asks when it introduces itself (ADR 0037): all optional. Allergies are health data, like health_notes.
ALTER TABLE athlete_profile
    ADD COLUMN training_weekdays TEXT,
    ADD COLUMN training_time     TIME,
    ADD COLUMN allergies         TEXT,
    ADD COLUMN kitchen           TEXT,
    ADD COLUMN budget            TEXT,
    ADD COLUMN food_tastes       TEXT;
