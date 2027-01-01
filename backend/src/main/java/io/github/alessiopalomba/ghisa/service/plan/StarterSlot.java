package io.github.alessiopalomba.ghisa.service.plan;

import java.util.List;

/**
 * One movement of the starter programme and the catalogue exercises that can do it, in order of preference: machines,
 * dumbbells, barbell, band, own body. Multi-joint movements rest longer (ADR 0043).
 */
enum StarterSlot {
    SQUAT(
            true,
            "gx-machine-leg-press",
            "gx-dumbbell-goblet-squat",
            "gx-barbell-squat",
            "gx-band-squat",
            "gx-bodyweight-squat"),
    HINGE(
            true,
            "gx-seated-leg-curl",
            "gx-dumbbell-deadlift",
            "gx-barbell-romanian-deadlift",
            "gx-band-romanian-deadlift",
            "gx-glute-bridge"),
    LUNGE(true, "gx-dumbbell-reverse-lunge", "gx-bodyweight-reverse-lunge"),
    GLUTES(
            true,
            "gx-machine-hip-thrust",
            "gx-barbell-hip-thrust",
            "gx-band-glute-bridge",
            "gx-single-leg-glute-bridge"),
    CHEST(true, "gx-machine-chest-press", "gx-dumbbell-bench-press", "gx-barbell-bench-press", "gx-push-up"),
    INCLINE_CHEST(
            true,
            "gx-incline-machine-chest-press",
            "gx-dumbbell-incline-bench-press",
            "gx-barbell-incline-bench-press",
            "gx-incline-push-up"),
    SHOULDERS(
            true,
            "gx-selectorized-overhead-press-machine",
            "gx-dumbbell-seated-overhead-press",
            "gx-barbell-overhead-press",
            "gx-band-overhead-press",
            "gx-incline-push-up"),
    ROW(
            true,
            "gx-machine-seated-cable-row",
            "gx-chest-supported-dumbbell-row",
            "gx-barbell-bent-over-row-overhand",
            "gx-band-row",
            "gx-towel-doorframe-row"),
    PULLDOWN(true, "gx-lat-pulldown", "gx-dumbbell-row-unilateral", "gx-band-kneeling-pulldown", "gx-prone-swimmers"),
    BICEPS(false, "gx-cable-bar-curl", "gx-dumbbell-curl", "gx-barbell-curl", "gx-band-curl"),
    TRICEPS(false, "gx-cable-rope-pushdown", "gx-band-tricep-kickbacks", "gx-bench-dips"),
    PLANK(false, "gx-front-plank"),
    DEAD_BUG(false, "gx-dead-bug");

    final boolean multiJoint;
    final List<String> exerciseIds;

    StarterSlot(boolean multiJoint, String... exerciseIds) {
        this.multiJoint = multiJoint;
        this.exerciseIds = List.of(exerciseIds);
    }
}
