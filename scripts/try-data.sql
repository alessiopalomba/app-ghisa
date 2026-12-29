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

-- One bodyweight and one timed exercise.
INSERT INTO hevy_resource_raw (user_id, kind, hevy_id, payload, synced_at)
SELECT :'user', 'EXERCISE_TEMPLATE', id,
       jsonb_build_object('id', id, 'title', title, 'type', type, 'primary_muscle_group', muscle,
                          'secondary_muscle_groups', '[]'::jsonb, 'equipment', 'none', 'is_custom', false), now()
FROM (VALUES ('try-pullup', 'Pull Up', 'reps_only', 'lats'),
             ('try-plank', 'Plank', 'duration', 'abdominals')) AS t(id, title, type, muscle)
ON CONFLICT DO NOTHING;

INSERT INTO hevy_resource_raw (user_id, kind, hevy_id, payload, hevy_updated_at, synced_at)
SELECT :'user', 'ROUTINE', 'try-routine-2',
       jsonb_build_object('id', 'try-routine-2', 'title', 'Invented pull and core', 'folder_id', null,
         'updated_at', now(), 'exercises', jsonb_build_array(
           jsonb_build_object('index', 0, 'title', 'Pull Up', 'exercise_template_id', 'try-pullup', 'rest_seconds', 120,
             'sets', jsonb_build_array(jsonb_build_object('index', 0, 'type', 'normal', 'reps', 6))),
           jsonb_build_object('index', 1, 'title', 'Plank', 'exercise_template_id', 'try-plank', 'rest_seconds', 60,
             'sets', jsonb_build_array(jsonb_build_object('index', 0, 'type', 'normal', 'duration_seconds', 45))))),
       now(), now()
ON CONFLICT DO NOTHING;

-- A routine made in Ghisa (ADR 0029).
INSERT INTO own_routine (user_id, id, title, folder, updated_at)
VALUES (:'user', '00000000-0000-0000-0000-000000000029', 'Invented push day', 'Invented folder', now())
ON CONFLICT DO NOTHING;
INSERT INTO own_routine_exercise (user_id, routine_id, exercise_index, template_id, title, rest_seconds, notes)
VALUES (:'user', '00000000-0000-0000-0000-000000000029', 0, 'try-bench', 'Bench Press (Barbell)', 120, 'Invented note')
ON CONFLICT DO NOTHING;
INSERT INTO own_routine_set (user_id, routine_id, exercise_index, set_index, type, weight_kg, reps)
SELECT :'user', '00000000-0000-0000-0000-000000000029', 0, n, 'normal', 60, 8 FROM generate_series(0, 2) AS n
ON CONFLICT DO NOTHING;

-- Four workouts of the second routine, between those of the first one.
INSERT INTO hevy_workout_raw (user_id, hevy_workout_id, payload, hevy_updated_at)
SELECT :'user', 'try-pull-' || w,
       jsonb_build_object('id', 'try-pull-' || w, 'title', 'Invented pull and core', 'routine_id', 'try-routine-2',
         'start_time', start, 'end_time', start + interval '30 minutes', 'updated_at', start,
         'exercises', jsonb_build_array(
           jsonb_build_object('index', 0, 'title', 'Pull Up', 'exercise_template_id', 'try-pullup',
             'sets', jsonb_build_array(jsonb_build_object('index', 0, 'type', 'normal', 'reps', 10 - w))),
           jsonb_build_object('index', 1, 'title', 'Plank', 'exercise_template_id', 'try-plank',
             'sets', jsonb_build_array(jsonb_build_object('index', 0, 'type', 'normal', 'duration_seconds', 65 - w * 5))))),
       start
FROM (SELECT w, date_trunc('hour', now()) - make_interval(days => w * 6 - 3) AS start
      FROM generate_series(1, 4) AS w) AS s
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

-- Nutrition (ADR 0030): a goal with its own weight, two foods, a saved meal and three days of diary.
INSERT INTO athlete_profile (user_id, birth_year, sex, height_cm, updated_at)
VALUES (:'user', 1990, 'MALE', 178, now())
ON CONFLICT DO NOTHING;
INSERT INTO nutrition_goal (user_id, goal, activity_factor, weight_kg)
VALUES (:'user', 'MAINTAIN', 1.5, 78)
ON CONFLICT DO NOTHING;
INSERT INTO food (user_id, id, name, kcal, protein, carbs, fat)
VALUES (:'user', '00000000-0000-0000-0000-000000000301', 'Invented rice', 350, 7, 78, 1),
       (:'user', '00000000-0000-0000-0000-000000000302', 'Invented chicken', 110, 23, 0, 2)
ON CONFLICT DO NOTHING;
INSERT INTO saved_meal (user_id, id, name)
VALUES (:'user', '00000000-0000-0000-0000-000000000303', 'Invented lunch')
ON CONFLICT DO NOTHING;
INSERT INTO saved_meal_item (user_id, meal_id, item_index, name, grams, kcal, protein, carbs, fat)
VALUES (:'user', '00000000-0000-0000-0000-000000000303', 0, 'Invented rice', 100, 350, 7, 78, 1),
       (:'user', '00000000-0000-0000-0000-000000000303', 1, 'Invented chicken', 150, 165, 34.5, 0, 3)
ON CONFLICT DO NOTHING;
INSERT INTO meal_entry (user_id, id, date, meal, name, grams, kcal, protein, carbs, fat)
SELECT :'user', md5('try-meal-' || d || m.meal)::uuid, current_date - d, m.meal, m.name, m.grams, m.kcal, m.protein,
       m.carbs, m.fat
FROM generate_series(0, 2) AS d,
     (VALUES ('BREAKFAST', 'Invented porridge', 300, 420, 20, 60, 10),
             ('LUNCH', 'Invented rice and chicken', 250, 515, 41.5, 78, 4),
             ('DINNER', 'Invented pasta', 350, 700, 35, 90, 20)) AS m(meal, name, grams, kcal, protein, carbs, fat)
ON CONFLICT DO NOTHING;

-- Supplements (ADR 0031): three invented ones and a few days of the checklist.
INSERT INTO supplement (user_id, id, name, catalog_key, dose_amount, dose_unit, timing, active)
VALUES (:'user', '00000000-0000-0000-0000-000000000401', 'Invented creatine', 'creatine_monohydrate', 5, 'G', 'breakfast', true),
       (:'user', '00000000-0000-0000-0000-000000000402', 'Invented caffeine', 'caffeine', 500, 'MG', 'before training', true),
       (:'user', '00000000-0000-0000-0000-000000000403', 'Invented old vitamin D', 'vitamin_d', 1000, 'IU', NULL, false)
ON CONFLICT DO NOTHING;
INSERT INTO supplement_intake (user_id, supplement_id, date)
SELECT :'user', '00000000-0000-0000-0000-000000000401', current_date - d FROM generate_series(0, 5) AS d
ON CONFLICT DO NOTHING;
