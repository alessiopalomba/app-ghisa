package io.github.alessiopalomba.ghisa.service.hevy;

import io.github.alessiopalomba.ghisa.model.dto.history.SetDto;
import io.github.alessiopalomba.ghisa.model.dto.history.WorkoutDetailsDto;
import io.github.alessiopalomba.ghisa.model.dto.routines.OwnRoutineDto;
import io.github.alessiopalomba.ghisa.model.dto.routines.OwnRoutineExerciseDto;
import io.github.alessiopalomba.ghisa.model.dto.routines.RoutineDetailsDto;
import io.github.alessiopalomba.ghisa.model.dto.routines.RoutineEditDto;
import io.github.alessiopalomba.ghisa.model.dto.routines.RoutineEditExerciseDto;
import io.github.alessiopalomba.ghisa.model.dto.routines.RoutineExerciseDto;
import java.util.Map;
import java.util.stream.Collectors;
import org.jspecify.annotations.Nullable;

/**
 * Hevy's standard exercises that are the same movement, with the same equipment, as one of Ghisa's (ADR 0042): read
 * under the Ghisa id, so their history is one. Nothing stored is rewritten; without a line here Hevy's id is back.
 * Custom exercises have ids of their own and are never in the table.
 */
public final class HevyLinks {

    /** Per line: Hevy's id, the Ghisa slug, Hevy's name. When in doubt an exercise is not here. */
    private static final String TABLE = """
            79D0BB3A barbell-bench-press Bench Press (Barbell)
            3601968B dumbbell-bench-press Bench Press (Dumbbell)
            50DFDFAB barbell-incline-bench-press Incline Bench Press (Barbell)
            07B38369 dumbbell-incline-bench-press Incline Bench Press (Dumbbell)
            3A6FA3D1 smith-machine-incline-bench-press Incline Bench Press (Smith Machine)
            DA0F0470 decline-barbell-bench-press Decline Bench Press (Barbell)
            18487FA7 dumbbell-decline-bench-press Decline Bench Press (Dumbbell)
            0FBF7195 smith-machine-bench-press Bench Press (Smith Machine)
            35B51B87 barbell-close-grip-bench-press Bench Press - Close Grip (Barbell)
            7EB3F7C3 machine-chest-press Chest Press (Machine)
            FBF92739 incline-machine-chest-press Incline Chest Press (Machine)
            12017185 dumbbell-chest-fly Chest Fly (Dumbbell)
            D3E2AB55 dumbbell-incline-chest-fly Incline Chest Fly (Dumbbell)
            78683336 machine-pec-fly Chest Fly (Machine)
            9DCE2D64 machine-pec-fly Butterfly (Pec Deck)
            392887AA push-up Push Up
            6FCD7755 parralel-bar-dips Chest Dip
            CD6DC8E5 bench-dips Bench Dip
            1B2B1E7C pull-ups Pull Up
            29083183 chin-ups Chin Up
            2C37EC5E machine-assisted-pull-up Pull Up (Assisted)
            6A6C31A5 lat-pulldown Lat Pulldown (Cable)
            D2387AB1 straight-arm-lat-pulldown Straight Arm Lat Pulldown (Cable)
            0393F233 machine-seated-cable-row Seated Cable Row - V Grip (Cable)
            55E6546F barbell-bent-over-row-overhand Bent Over Row (Barbell)
            018ADC12 pendlay-row Pendlay Row (Barbell)
            914F3A96 chest-supported-dumbbell-row Chest Supported Incline Row (Dumbbell)
            6A8D3193 chest-supported-t-bar-row Chest Supported T Bar Row
            BE640BA0 machine-face-pulls Face Pull
            C6272009 barbell-deadlift Deadlift (Barbell)
            B923B230 trap-bar-deadlift Deadlift (Trap bar)
            2B4B7310 barbell-romanian-deadlift Romanian Deadlift (Barbell)
            4180C405 barbell-good-morning Good Morning (Barbell)
            D04AC939 barbell-squat Squat (Barbell)
            9694DA61 bodyweight-squat Squat (Bodyweight)
            DDCC3821 smith-machine-squat Squat (Smith Machine)
            1E42FD5F machine-hack-squat Hack Squat (Machine)
            C7973E0E machine-leg-press Leg Press (Machine)
            0EB695C9 machine-horizontal-leg-press Leg Press Horizontal (Machine)
            75A4F6C4 machine-leg-extension Leg Extension (Machine)
            B8127AD1 lying-leg-curl Lying Leg Curl (Machine)
            11A123F3 seated-leg-curl Seated Leg Curl (Machine)
            D57C2EC7 barbell-hip-thrust Hip Thrust (Barbell)
            49C922A1 barbell-glute-bridge Glute Bridge (Barbell)
            F4B4C6EE machine-hip-abduction Hip Abduction (Machine)
            8BEBFED6 machine-hip-adduction Hip Adduction (Machine)
            6E6EE645 barbell-lunge Lunge (Barbell)
            FFDA283B dumbbell-reverse-lunge Reverse Lunge (Dumbbell)
            B5D3A742 dumbbell-bulgarian-split-squat Bulgarian Split Squat (Dumbbell)
            E05C2C38 standing-calf-raise-machine Standing Calf Raise (Machine)
            AA52E8D2 smith-machine-calf-raise Standing Calf Raise (Smith)
            7B8D84E8 barbell-overhead-press Overhead Press (Barbell)
            073032BB barbell-overhead-press Standing Military Press (Barbell)
            91AF29E0 seated-barbell-military-press Seated Overhead Press (Barbell)
            6AC96645 standing-dumbbell-overhead-press Overhead Press (Dumbbell)
            9930DF71 dumbbell-seated-overhead-press Seated Overhead Press (Dumbbell)
            878CD1D0 dumbbell-seated-overhead-press Shoulder Press (Dumbbell)
            9237BAD1 selectorized-overhead-press-machine Seated Shoulder Press (Machine)
            A69FF221 arnold-press Arnold Press (Dumbbell)
            422B08F1 dumbbell-lateral-raise Lateral Raise (Dumbbell)
            8293E554 dumbbell-front-raise Front Raise (Dumbbell)
            BD86EFD5 barbell-front-raise Front Raise (Barbell)
            E5988A0A dumbbell-rear-delt-fly Rear Delt Reverse Fly (Dumbbell)
            D8281C62 reverse-pec-deck Rear Delt Reverse Fly (Machine)
            7AB9A362 barbell-upright-row Upright Row (Barbell)
            0B841777 barbell-shrug Shrug (Barbell)
            ABEC557F dumbbell-shrug Shrug (Dumbbell)
            A5AC6449 barbell-curl Bicep Curl (Barbell)
            37FCC2BB dumbbell-curl Bicep Curl (Dumbbell)
            ADA8623C cable-bar-curl Bicep Curl (Cable)
            7E3BC8B6 dumbbell-hammer-curl Hammer Curl (Dumbbell)
            36E8F14E cable-rope-hammer-curl Hammer Curl (Cable)
            FAB6EB2F dumbbell-preacher-curl Preacher Curl (Dumbbell)
            1E9A6B8E machine-preacher-curl Preacher Curl (Machine)
            8BAB2735 dumbbell-incline-curl Seated Incline Curl (Dumbbell)
            112FC6B7 reverse-grip-barbell-curl Reverse Curl (Barbell)
            93A552C6 cable-bar-pushdown Triceps Pushdown
            94B7239B cable-rope-pushdown Triceps Rope Pushdown
            875F585F barbell-skullcrusher Skullcrusher (Barbell)
            68F8A292 dumbbell-skullcrusher Skullcrusher (Dumbbell)
            6127A3AD dumbbell-tricep-kickback Triceps Kickback (Dumbbell)
            C6C9B8A0 front-plank Plank
            E3EDA509 elbow-side-plank Side Plank
            F8356514 hanging-leg-raise Hanging Leg Raise
            08590920 hanging-knee-raises Hanging Knee Raise
            09C9F635 lying-straight-leg-raise Lying Leg Raise
            EB43ADD4 machine-crunch Crunch (Machine)
            022DF610 sit-up Sit Up
            """;

    private static final Map<String, String> LINKS = TABLE.lines()
            .map(line -> line.split(" ", 3))
            .collect(Collectors.toUnmodifiableMap(line -> line[0], line -> "gx-" + line[1]));

    private HevyLinks() {}

    /** The one place where a Hevy id becomes a Ghisa id; any other id is returned as it is. */
    public static @Nullable String ghisaId(@Nullable String templateId) {
        return templateId == null ? null : LINKS.getOrDefault(templateId, templateId);
    }

    public static Map<String, String> table() {
        return LINKS;
    }

    public static WorkoutDetailsDto linked(WorkoutDetailsDto w) {
        return new WorkoutDetailsDto(
                w.id(),
                w.title(),
                w.routineId(),
                w.startTime(),
                w.endTime(),
                w.sets().stream().map(HevyLinks::linked).toList(),
                w.source());
    }

    public static RoutineDetailsDto linked(RoutineDetailsDto r) {
        return new RoutineDetailsDto(
                r.id(),
                r.title(),
                r.folderId(),
                r.exercises().stream()
                        .map(e -> new RoutineExerciseDto(
                                e.index(),
                                ghisaId(e.templateId()),
                                e.title(),
                                e.restSeconds(),
                                e.notes(),
                                e.plannedSets()))
                        .toList());
    }

    public static RoutineEditDto linked(RoutineEditDto r) {
        return new RoutineEditDto(
                r.id(),
                r.title(),
                r.updatedAt(),
                r.exercises().stream()
                        .map(e -> new RoutineEditExerciseDto(
                                ghisaId(e.templateId()),
                                e.title(),
                                e.supersetId(),
                                e.restSeconds(),
                                e.notes(),
                                e.sets()))
                        .toList());
    }

    public static OwnRoutineDto linked(OwnRoutineDto r) {
        return new OwnRoutineDto(
                r.id(),
                r.title(),
                r.folder(),
                r.sourceHevyId(),
                r.updatedAt(),
                r.exercises().stream()
                        .map(e -> new OwnRoutineExerciseDto(
                                ghisaId(e.templateId()), e.title(), e.restSeconds(), e.notes(), e.sets()))
                        .toList(),
                r.expectedUpdatedAt());
    }

    private static SetDto linked(SetDto s) {
        return new SetDto(
                s.exerciseIndex(),
                ghisaId(s.templateId()),
                s.exerciseTitle(),
                s.setIndex(),
                s.type(),
                s.weightKg(),
                s.reps(),
                s.durationSeconds(),
                s.distanceMeters(),
                s.rpe(),
                s.completedAt());
    }
}
