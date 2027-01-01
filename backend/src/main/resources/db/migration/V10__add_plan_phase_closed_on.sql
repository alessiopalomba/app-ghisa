-- The day the user confirmed passing on from a phase (ADR 0023). A phase with no such day is still the one followed,
-- even if its planned weeks are over; the phases after it start the day after it closed.
ALTER TABLE plan_phase ADD COLUMN closed_on DATE;
