-- Invented data for backend/scripts/try.sh. Never put real data here: the repository is public.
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
       jsonb_build_object('id', 'try-routine-2', 'title', 'Trazioni e addome', 'folder_id', null,
         'updated_at', now(), 'exercises', jsonb_build_array(
           jsonb_build_object('index', 0, 'title', 'Pull Up', 'exercise_template_id', 'try-pullup', 'rest_seconds', 120,
             'sets', jsonb_build_array(jsonb_build_object('index', 0, 'type', 'normal', 'reps', 6))),
           jsonb_build_object('index', 1, 'title', 'Plank', 'exercise_template_id', 'try-plank', 'rest_seconds', 60,
             'sets', jsonb_build_array(jsonb_build_object('index', 0, 'type', 'normal', 'duration_seconds', 45))))),
       now(), now()
ON CONFLICT DO NOTHING;

-- A routine made in Ghisa (ADR 0029).
INSERT INTO own_routine (user_id, id, title, folder, updated_at)
VALUES (:'user', '00000000-0000-0000-0000-000000000029', 'Gambe e spinta', 'Demo', now())
ON CONFLICT (user_id, id) DO UPDATE SET title = excluded.title;
INSERT INTO own_routine_exercise (user_id, routine_id, exercise_index, template_id, title, rest_seconds, notes)
VALUES (:'user', '00000000-0000-0000-0000-000000000029', 0, 'try-squat', 'Squat (Barbell)', 150, NULL),
       (:'user', '00000000-0000-0000-0000-000000000029', 1, 'try-bench', 'Bench Press (Barbell)', 120, 'Scapole chiuse, piedi a terra'),
       (:'user', '00000000-0000-0000-0000-000000000029', 2, 'try-row', 'Bent Over Row (Barbell)', 120, NULL)
ON CONFLICT DO NOTHING;
INSERT INTO own_routine_set (user_id, routine_id, exercise_index, set_index, type, weight_kg, reps)
SELECT :'user', '00000000-0000-0000-0000-000000000029', e.n, s, 'normal', e.kg, 8
FROM (VALUES (0, 85), (1, 62.5), (2, 57.5)) AS e(n, kg), generate_series(0, 1) AS s
ON CONFLICT DO NOTHING;

-- A plan in its second week (ADR 0020).
INSERT INTO training_plan (id, user_id, name, goal, days_per_week, starts_on, status, created_at, updated_at)
VALUES ('00000000-0000-0000-0000-000000000501', :'user', 'Forza di base', 'Panca e squat più forti', 3,
        date_trunc('week', current_date)::date - 7, 'ACTIVE', now(), now())
ON CONFLICT DO NOTHING;
INSERT INTO plan_phase (id, plan_id, user_id, position, kind, name, weeks, routine_ids)
SELECT md5('try-phase-' || n)::uuid, '00000000-0000-0000-0000-000000000501', :'user', n, kind, name, weeks,
       'try-routine,try-routine-2'
FROM (VALUES (0, 'ACCUMULATION', 'Accumulo', 6), (1, 'INTENSIFICATION', 'Intensificazione', 4),
             (2, 'DELOAD', 'Scarico', 1)) AS p(n, kind, name, weeks)
ON CONFLICT DO NOTHING;

-- Four workouts of the second routine, between those of the first one.
INSERT INTO hevy_workout_raw (user_id, hevy_workout_id, payload, hevy_updated_at)
SELECT :'user', 'try-pull-' || w,
       jsonb_build_object('id', 'try-pull-' || w, 'title', 'Trazioni e addome', 'routine_id', 'try-routine-2',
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
       jsonb_build_object('id', 'try-routine', 'title', 'Total body', 'folder_id', null,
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
       jsonb_build_object('id', 'try-workout-' || w, 'title', 'Total body', 'routine_id', 'try-routine',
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

-- Nutrition (ADR 0030): a goal with its own weight, three foods, two saved meals and a week of diary.
INSERT INTO athlete_profile (user_id, birth_year, sex, height_cm, updated_at)
VALUES (:'user', 1990, 'MALE', 178, now())
ON CONFLICT DO NOTHING;
INSERT INTO nutrition_goal (user_id, goal, activity_factor, weight_kg)
VALUES (:'user', 'MAINTAIN', 1.5, 78)
ON CONFLICT DO NOTHING;
INSERT INTO food (user_id, id, name, kcal, protein, carbs, fat)
VALUES (:'user', '00000000-0000-0000-0000-000000000301', 'Riso basmati', 350, 7, 78, 1),
       (:'user', '00000000-0000-0000-0000-000000000302', 'Petto di pollo', 110, 23, 0, 2),
       (:'user', '00000000-0000-0000-0000-000000000304', 'Yogurt greco', 60, 10, 4, 0)
ON CONFLICT DO NOTHING;
INSERT INTO saved_meal (user_id, id, name)
VALUES (:'user', '00000000-0000-0000-0000-000000000303', 'Riso e pollo'),
       (:'user', '00000000-0000-0000-0000-000000000305', 'Spuntino yogurt')
ON CONFLICT DO NOTHING;
INSERT INTO saved_meal_item (user_id, meal_id, item_index, name, grams, kcal, protein, carbs, fat)
VALUES (:'user', '00000000-0000-0000-0000-000000000303', 0, 'Riso basmati', 100, 350, 7, 78, 1),
       (:'user', '00000000-0000-0000-0000-000000000303', 1, 'Petto di pollo', 150, 165, 34.5, 0, 3),
       (:'user', '00000000-0000-0000-0000-000000000305', 0, 'Yogurt greco', 170, 102, 17, 7, 0)
ON CONFLICT DO NOTHING;
-- Today has no dinner yet, so the page shows what is left.
INSERT INTO meal_entry (user_id, id, date, meal, name, grams, kcal, protein, carbs, fat)
SELECT :'user', md5('try-meal-' || d || m.meal)::uuid, current_date - d, m.meal, m.name, m.grams, m.kcal, m.protein,
       m.carbs, m.fat
FROM generate_series(0, 6) AS d,
     (VALUES ('BREAKFAST', 'Porridge con banana', 350, 520, 24, 78, 12),
             ('LUNCH', 'Riso e pollo', 250, 515, 41.5, 78, 4),
             ('SNACK', 'Yogurt greco e noci', 200, 290, 21, 10, 18),
             ('DINNER', 'Salmone, patate e verdure', 500, 780, 45, 62, 38)) AS m(meal, name, grams, kcal, protein, carbs, fat)
WHERE d > 0 OR m.meal <> 'DINNER'
ON CONFLICT DO NOTHING;

-- Body measurements, one a week.
INSERT INTO hevy_resource_raw (user_id, kind, hevy_id, payload, synced_at)
SELECT :'user', 'BODY_MEASUREMENT', (current_date - w * 7)::text,
       jsonb_build_object('date', (current_date - w * 7)::text, 'weight_kg', 78 + w * 0.2, 'fat_percent', 16 + w * 0.2,
                          'waist', 82 + w * 0.3), now()
FROM generate_series(0, 7) AS w
ON CONFLICT DO NOTHING;

-- Supplements (ADR 0031): three invented ones and a few days of the checklist.
INSERT INTO supplement (user_id, id, name, catalog_key, dose_amount, dose_unit, timing, active)
VALUES (:'user', '00000000-0000-0000-0000-000000000401', 'Creatina', 'creatine_monohydrate', 5, 'G', 'colazione', true),
       (:'user', '00000000-0000-0000-0000-000000000402', 'Caffeina', 'caffeine', 500, 'MG', 'prima dell''allenamento', true),
       (:'user', '00000000-0000-0000-0000-000000000403', 'Vitamina D', 'vitamin_d', 1000, 'IU', NULL, false)
ON CONFLICT DO NOTHING;
INSERT INTO supplement_intake (user_id, supplement_id, date)
SELECT :'user', '00000000-0000-0000-0000-000000000401', current_date - d FROM generate_series(0, 5) AS d
ON CONFLICT DO NOTHING;

-- Weekly program, morning routine and runs (ADR 0033), started two weeks ago.
INSERT INTO weekly_session (user_id, id, valid_from, weekday, start_time, kind, routine_id, run_kind, duration_seconds, distance_meters)
VALUES (:'user', '00000000-0000-0000-0000-000000000331', current_date - 14, NULL, '07:00', 'MORNING', NULL, NULL, NULL, NULL),
       (:'user', '00000000-0000-0000-0000-000000000332', current_date - 14, extract(isodow FROM current_date - 1)::int, '18:30', 'ROUTINE', '00000000-0000-0000-0000-000000000029', NULL, NULL, NULL),
       (:'user', '00000000-0000-0000-0000-000000000333', current_date - 14, extract(isodow FROM current_date)::int, '12:30', 'RUN', NULL, 'EASY', 1800, 5000),
       (:'user', '00000000-0000-0000-0000-000000000334', current_date - 14, extract(isodow FROM current_date + 2)::int, '18:30', 'ROUTINE', 'try-routine-2', NULL, NULL, NULL)
ON CONFLICT DO NOTHING;
INSERT INTO morning_exercise (user_id, position, name, sets, reps, seconds)
VALUES (:'user', 0, 'Gatto e mucca', 1, 10, NULL), (:'user', 1, 'Plank', 2, NULL, 30), (:'user', 2, 'Crunch', 2, 15, NULL)
ON CONFLICT DO NOTHING;
INSERT INTO run (user_id, id, date, kind, duration_seconds, distance_meters, effort, notes)
VALUES (:'user', '00000000-0000-0000-0000-000000000335', current_date - 7, 'EASY', 1860, 5000, 5, 'Corsa di prova')
ON CONFLICT DO NOTHING;
