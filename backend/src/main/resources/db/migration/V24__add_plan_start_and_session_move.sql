-- Plan to calendar (ADR 0039). A phase started from the calendar counts its weeks from the first workout done;
-- one occurrence of a weekly session can be moved to another day or time (the row is keyed by its original day).
ALTER TABLE plan_phase ADD COLUMN from_first_workout BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE session_choice
    ADD COLUMN moved_to   DATE,
    ADD COLUMN moved_time TIME,
    -- The routine the session had when it was moved: it keeps it on its new day.
    ADD COLUMN moved_routine TEXT;
