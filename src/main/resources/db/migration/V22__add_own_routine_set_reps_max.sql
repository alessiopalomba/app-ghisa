-- The upper end of a rep range ("8-12"): reps is the lower end. NULL: a single number of repetitions.
ALTER TABLE own_routine_set ADD COLUMN reps_max INTEGER;
