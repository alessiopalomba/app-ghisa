-- Invented data for scripts/try.sh. Never put real data here: the repository is public.
-- Safe to run again. The user is the default ghisa.user-id.
\set user '00000000-0000-0000-0000-000000000001'

INSERT INTO hevy_resource_raw (user_id, kind, hevy_id, payload, synced_at)
SELECT :'user', 'EXERCISE_TEMPLATE', id,
       jsonb_build_object('id', id, 'title', title, 'type', 'weight_reps', 'primary_muscle_group', muscle,
                          'secondary_muscle_groups', '[]'::jsonb, 'equipment', 'barbell', 'is_custom', false), now()
FROM (VALUES ('try-squat', 'Squat (Barbell)', 'quadriceps'),
             ('try-bench', 'Bench Press (Barbell)', 'chest'),
             ('try-row', 'Bent Over Row (Barbell)', 'upper_back')) AS t(id, title, muscle)
ON CONFLICT DO NOTHING;

INSERT INTO hevy_resource_raw (user_id, kind, hevy_id, payload, hevy_updated_at, synced_at)
SELECT :'user', 'ROUTINE', 'try-routine',
       jsonb_build_object('id', 'try-routine', 'title', 'Invented full body', 'folder_id', null,
         'updated_at', now(), 'exercises', (
           SELECT jsonb_agg(jsonb_build_object('index', n, 'title', title, 'exercise_template_id', id,
                    'rest_seconds', 150, 'sets', jsonb_build_array(
                      jsonb_build_object('index', 0, 'type', 'normal', 'weight_kg', kg, 'reps', 8),
                      jsonb_build_object('index', 1, 'type', 'normal', 'weight_kg', kg, 'reps', 8))) ORDER BY n)
           FROM (VALUES (0, 'try-squat', 'Squat (Barbell)', 80), (1, 'try-bench', 'Bench Press (Barbell)', 60),
                        (2, 'try-row', 'Bent Over Row (Barbell)', 55)) AS e(n, id, title, kg))),
       now(), now()
ON CONFLICT DO NOTHING;

-- Twelve workouts, one every three days, the load growing by 2.5 kg each week or so.
INSERT INTO hevy_workout_raw (user_id, hevy_workout_id, payload, hevy_updated_at)
SELECT :'user', 'try-workout-' || w,
       jsonb_build_object('id', 'try-workout-' || w, 'title', 'Invented full body', 'routine_id', 'try-routine',
         'start_time', start, 'end_time', start + interval '65 minutes', 'updated_at', start,
         'exercises', (
           SELECT jsonb_agg(jsonb_build_object('index', n, 'title', title, 'exercise_template_id', id,
                    'sets', jsonb_build_array(
                      jsonb_build_object('index', 0, 'type', 'normal', 'weight_kg', kg + (12 - w) / 2 * 2.5, 'reps', 8),
                      jsonb_build_object('index', 1, 'type', 'normal', 'weight_kg', kg + (12 - w) / 2 * 2.5, 'reps', 7))) ORDER BY n)
           FROM (VALUES (0, 'try-squat', 'Squat (Barbell)', 70), (1, 'try-bench', 'Bench Press (Barbell)', 50),
                        (2, 'try-row', 'Bent Over Row (Barbell)', 45)) AS e(n, id, title, kg))),
       start
FROM (SELECT w, date_trunc('hour', now()) - make_interval(days => w * 3 - 2) AS start
      FROM generate_series(1, 12) AS w) AS s
ON CONFLICT DO NOTHING;
