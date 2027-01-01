-- A routine the user hid from Ghisa: the copy is kept and Hevy is not touched, so it can be shown again by deleting the copy.
ALTER TABLE routine_archive ADD COLUMN hidden_at TIMESTAMPTZ;
