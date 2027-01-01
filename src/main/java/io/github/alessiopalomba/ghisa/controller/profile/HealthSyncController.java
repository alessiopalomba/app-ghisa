package io.github.alessiopalomba.ghisa.controller.profile;

import io.github.alessiopalomba.ghisa.controller.history.AllWorkouts;
import io.github.alessiopalomba.ghisa.controller.week.WeekData;
import io.github.alessiopalomba.ghisa.model.dto.history.WorkoutDetailsDto;
import io.github.alessiopalomba.ghisa.model.dto.profile.BodyMeasurementDto;
import io.github.alessiopalomba.ghisa.model.dto.profile.HealthDayDto;
import io.github.alessiopalomba.ghisa.model.dto.profile.HealthExportDto;
import io.github.alessiopalomba.ghisa.model.dto.profile.HealthSyncResultDto;
import io.github.alessiopalomba.ghisa.model.dto.profile.HealthWorkoutDto;
import io.github.alessiopalomba.ghisa.service.profile.HealthDayService;
import io.github.alessiopalomba.ghisa.service.profile.HealthSyncRequest;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.Comparator;
import java.util.List;
import java.util.Objects;
import org.jspecify.annotations.Nullable;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** What the iPhone shortcut calls, with the personal access key only (ADR 0041, docs/salute-apple.md). */
@RestController
@RequestMapping("/api/health-sync")
public class HealthSyncController {

    private static final int DEFAULT_DAYS = 30;
    private static final int MAX_ITEMS = 100;

    private final HealthDayService days;
    private final AllWorkouts allWorkouts;
    private final Measurements measurements;
    private final WeekData week;

    public HealthSyncController(
            HealthDayService days, AllWorkouts allWorkouts, Measurements measurements, WeekData week) {
        this.days = days;
        this.allWorkouts = allWorkouts;
        this.measurements = measurements;
        this.week = week;
    }

    @PostMapping(consumes = MediaType.APPLICATION_JSON_VALUE)
    public HealthSyncResultDto receive(@RequestBody byte[] body) {
        return new HealthSyncResultDto(days.save(HealthSyncRequest.days(body), week.today(week.zone(null))));
    }

    @GetMapping
    public HealthExportDto export(@RequestParam(required = false) @Nullable String since) {
        ZoneId zone = week.zone(null);
        LocalDate from = since == null ? week.today(zone).minusDays(DEFAULT_DAYS) : HealthSyncRequest.date(since);
        return new HealthExportDto(workouts(from, zone), weights(from));
    }

    private List<HealthWorkoutDto> workouts(LocalDate from, ZoneId zone) {
        List<WorkoutDetailsDto> finished = allWorkouts.list().stream()
                .filter(w -> w.endTime() != null
                        && !LocalDate.ofInstant(w.startTime(), zone).isBefore(from))
                .sorted(Comparator.comparing(WorkoutDetailsDto::startTime))
                .toList();
        return newest(finished).stream()
                .map(w -> new HealthWorkoutDto(
                        time(w.startTime(), zone),
                        time(w.endTime(), zone),
                        Objects.requireNonNullElse(w.title(), "Allenamento")))
                .toList();
    }

    /** Only the weights stored in Ghisa from elsewhere: those the phone sent are already in Apple Health. */
    private List<HealthDayDto> weights(LocalDate from) {
        List<HealthDayDto> found = measurements.stored().stream()
                .filter(m -> !m.date().isBefore(from) && m.values().containsKey("weight_kg"))
                .sorted(Comparator.comparing(BodyMeasurementDto::date))
                .map(m -> new HealthDayDto(m.date(), m.values().get("weight_kg"), null))
                .toList();
        return newest(found);
    }

    private static <T> List<T> newest(List<T> oldestFirst) {
        return oldestFirst.subList(Math.max(0, oldestFirst.size() - MAX_ITEMS), oldestFirst.size());
    }

    private static String time(Instant instant, ZoneId zone) {
        return DateTimeFormatter.ofPattern("yyyy-MM-dd'T'HH:mm:ssxxx").format(instant.atZone(zone));
    }
}
