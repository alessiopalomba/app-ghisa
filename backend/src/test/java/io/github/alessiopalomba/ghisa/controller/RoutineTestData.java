package io.github.alessiopalomba.ghisa.controller;

import java.time.Instant;

/** Invented routine and exercise templates for the routine tests (shapes from Hevy's spec). */
public final class RoutineTestData {

    public static final String ID = "r-0001";
    public static final Instant READ_AT = Instant.parse("2026-12-01T10:00:00Z");
    public static final String[] TEMPLATES = {
        "{\"id\": \"tmpl-squat\", \"title\": \"Squat (Barbell)\", \"type\": \"weight_reps\", \"primary_muscle_group\": \"quadriceps\","
                + " \"secondary_muscle_groups\": [\"glutes\"], \"equipment\": \"barbell\", \"is_custom\": false}",
        "{\"id\": \"tmpl-bench\", \"title\": \"Bench Press (Barbell)\", \"type\": \"weight_reps\", \"primary_muscle_group\": \"chest\","
                + " \"secondary_muscle_groups\": [\"triceps\"], \"equipment\": \"barbell\", \"is_custom\": false}",
    };

    private RoutineTestData() {}

    public static String routine(String title, Instant updatedAt) {
        return routine(ID, title, updatedAt);
    }

    public static String routine(String id, String title, Instant updatedAt) {
        return "{\"id\": \"" + id + "\", \"title\": \"" + title + "\", \"folder_id\": 7, \"updated_at\": \"" + updatedAt
                + "\", \"created_at\": \"2026-10-01T08:00:00Z\", \"exercises\": [{\"index\": 0, \"title\": \"Squat (Barbell)\", "
                + "\"rest_seconds\": 120, \"notes\": \"\", \"pinned_notes\": [{\"id\": \"n1\", \"content\": \"Pausa in buca\"}], "
                + "\"exercise_template_id\": \"tmpl-squat\", \"superset_id\": null, \"sets\": ["
                + "{\"index\": 0, \"type\": \"warmup\", \"weight_kg\": 40, \"reps\": 8, \"rep_range\": null}, "
                + "{\"index\": 1, \"type\": \"normal\", \"weight_kg\": 90, \"reps\": null, \"rep_range\": {\"start\": 6, \"end\": 8}}]}]}";
    }
}
