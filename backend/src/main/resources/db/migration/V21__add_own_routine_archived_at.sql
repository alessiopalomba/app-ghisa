-- Archiving a routine of Ghisa (ADR 0036): it stays, but is offered only in the archive.
ALTER TABLE own_routine ADD COLUMN archived_at TIMESTAMPTZ;

-- Hevy routines whose copy the user deleted: the import does not bring them back.
CREATE TABLE dismissed_hevy_routine (
    user_id UUID NOT NULL,
    hevy_id TEXT NOT NULL,
    PRIMARY KEY (user_id, hevy_id)
);
