-- Archiving a routine of Ghisa (ADR 0036): it stays, but is offered only in the archive.
ALTER TABLE own_routine ADD COLUMN archived_at TIMESTAMPTZ;
