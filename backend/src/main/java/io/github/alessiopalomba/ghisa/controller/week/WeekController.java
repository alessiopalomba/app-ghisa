package io.github.alessiopalomba.ghisa.controller.week;

import io.github.alessiopalomba.ghisa.model.dto.metrics.RecoveryDto;
import io.github.alessiopalomba.ghisa.model.dto.today.DailyCheckDto;
import io.github.alessiopalomba.ghisa.model.dto.today.DailyCheckInputDto;
import io.github.alessiopalomba.ghisa.model.dto.week.AgendaDto;
import io.github.alessiopalomba.ghisa.model.dto.week.MorningDto;
import io.github.alessiopalomba.ghisa.model.dto.week.MoveDto;
import io.github.alessiopalomba.ghisa.model.dto.week.RunDto;
import io.github.alessiopalomba.ghisa.model.dto.week.ScheduleDto;
import io.github.alessiopalomba.ghisa.model.dto.week.WeekExportDto;
import io.github.alessiopalomba.ghisa.service.nutrition.NutritionRequest;
import io.github.alessiopalomba.ghisa.service.today.DailyCheckService;
import io.github.alessiopalomba.ghisa.service.week.MorningService;
import io.github.alessiopalomba.ghisa.service.week.RunService;
import io.github.alessiopalomba.ghisa.service.week.ScheduleService;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/**
 * The weekly program, the morning routine and the runs (ADR 0033), and the morning check (ADR 0040). Nothing leaves this application. {@code zone} is
 * the time zone of the user's device: "today" is their day. Bodies that are ignored must still be JSON.
 */
@RestController
@RequestMapping("/api/week")
public class WeekController {

    private final ScheduleService schedule;
    private final MorningService morning;
    private final RunService runs;
    private final DailyCheckService checks;
    private final WeekData week;

    public WeekController(
            ScheduleService schedule,
            MorningService morning,
            RunService runs,
            DailyCheckService checks,
            WeekData week) {
        this.schedule = schedule;
        this.morning = morning;
        this.runs = runs;
        this.checks = checks;
        this.week = week;
    }

    @GetMapping("/schedule")
    public ScheduleDto schedule() {
        return new ScheduleDto(schedule.current());
    }

    @PutMapping(path = "/schedule", consumes = MediaType.APPLICATION_JSON_VALUE)
    public ScheduleDto saveSchedule(@RequestParam(required = false) String zone, @RequestBody byte[] body) {
        ScheduleDto content = NutritionRequest.body(body, ScheduleDto.class);
        return new ScheduleDto(schedule.replace(content.sessions(), week.today(week.zone(zone))));
    }

    @GetMapping("/agenda")
    public AgendaDto agenda(@RequestParam(required = false) String zone) {
        return week.agenda(week.zone(zone));
    }

    @PutMapping(path = "/days/{date}/{id}/skip", consumes = MediaType.APPLICATION_JSON_VALUE)
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void skip(@PathVariable String date, @PathVariable UUID id, @RequestParam(required = false) String zone) {
        schedule.skip(NutritionRequest.date(date), id, week.today(week.zone(zone)));
    }

    @PutMapping(path = "/days/{date}/{id}/recovery", consumes = MediaType.APPLICATION_JSON_VALUE)
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void recover(
            @PathVariable String date,
            @PathVariable UUID id,
            @RequestParam(required = false) String zone,
            @RequestBody byte[] body) {
        ZoneId at = week.zone(zone);
        RecoveryDto answer = NutritionRequest.body(body, RecoveryDto.class);
        schedule.recover(NutritionRequest.date(date), id, answer.on(), week.today(at));
    }

    @PutMapping(path = "/days/{date}/{id}/move", consumes = MediaType.APPLICATION_JSON_VALUE)
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void move(
            @PathVariable String date,
            @PathVariable UUID id,
            @RequestParam(required = false) String zone,
            @RequestBody byte[] body) {
        ZoneId at = week.zone(zone);
        MoveDto to = NutritionRequest.body(body, MoveDto.class);
        LocalDate from = NutritionRequest.date(date);
        schedule.move(from, id, to.on(), to.time(), week.routineOf(from, id, at), week.today(at));
    }

    @DeleteMapping("/days/{date}/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void forget(@PathVariable String date, @PathVariable UUID id) {
        schedule.forget(NutritionRequest.date(date), id);
    }

    @GetMapping("/morning")
    public MorningDto morning() {
        return morning.routine();
    }

    @PutMapping(path = "/morning", consumes = MediaType.APPLICATION_JSON_VALUE)
    public MorningDto saveMorning(@RequestBody byte[] body) {
        return morning.replace(NutritionRequest.body(body, MorningDto.class));
    }

    /** The days the morning routine was done, planned or not. */
    @GetMapping("/morning/days")
    public List<LocalDate> morningDays() {
        return morning.days();
    }

    @PutMapping(path = "/morning/days/{date}", consumes = MediaType.APPLICATION_JSON_VALUE)
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void morningDone(@PathVariable String date, @RequestParam(required = false) String zone) {
        morning.done(NutritionRequest.date(date), week.today(week.zone(zone)));
    }

    @DeleteMapping("/morning/days/{date}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void morningUndone(@PathVariable String date) {
        morning.undone(NutritionRequest.date(date));
    }

    @GetMapping("/runs")
    public List<RunDto> runs() {
        return runs.all();
    }

    @PutMapping(path = "/runs/{id}", consumes = MediaType.APPLICATION_JSON_VALUE)
    public RunDto saveRun(
            @PathVariable UUID id, @RequestParam(required = false) String zone, @RequestBody byte[] body) {
        return runs.save(id, NutritionRequest.body(body, RunDto.class), week.today(week.zone(zone)));
    }

    @DeleteMapping("/runs/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteRun(@PathVariable UUID id) {
        runs.delete(id);
    }

    /** The last morning checks, newest first. */
    @GetMapping("/checks")
    public List<DailyCheckDto> checks() {
        return checks.recent();
    }

    @PutMapping(path = "/checks/{date}", consumes = MediaType.APPLICATION_JSON_VALUE)
    public DailyCheckDto saveCheck(
            @PathVariable String date, @RequestParam(required = false) String zone, @RequestBody byte[] body) {
        return checks.save(
                NutritionRequest.date(date),
                NutritionRequest.body(body, DailyCheckInputDto.class),
                week.today(week.zone(zone)));
    }

    @GetMapping("/export")
    public WeekExportDto export() {
        return new WeekExportDto(
                schedule.versions(), schedule.choices(), morning.routine(), morning.days(), runs.all());
    }
}
