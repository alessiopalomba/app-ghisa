package io.github.alessiopalomba.ghisa.service.coach.parser;

import static org.assertj.core.api.Assertions.assertThat;

import io.github.alessiopalomba.ghisa.model.dto.today.DailyCheckDto;
import io.github.alessiopalomba.ghisa.model.dto.today.TodayActionDto;
import io.github.alessiopalomba.ghisa.model.dto.today.TodayAdviceDto;
import io.github.alessiopalomba.ghisa.model.dto.week.AgendaItemDto;
import io.github.alessiopalomba.ghisa.model.dto.week.SessionDto;
import io.github.alessiopalomba.ghisa.model.today.TodayActionKind;
import io.github.alessiopalomba.ghisa.model.today.Verdict;
import io.github.alessiopalomba.ghisa.model.week.AgendaStatus;
import io.github.alessiopalomba.ghisa.model.week.SessionKind;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class TodayAdviceParserTests {

    private static final LocalDate TODAY = LocalDate.of(2027, 1, 10);
    private static final UUID RUN = UUID.fromString("00000000-0000-0000-0000-000000000001");
    private static final UUID MORNING = UUID.fromString("00000000-0000-0000-0000-000000000002");
    private static final UUID DONE = UUID.fromString("00000000-0000-0000-0000-000000000003");

    private static AgendaItemDto item(
            UUID id, SessionKind kind, int inDays, AgendaStatus status, boolean recovery, LocalDate movedFrom) {
        SessionDto session = new SessionDto(id, null, LocalTime.of(7, 0), kind, null, null, null, null, null);
        return new AgendaItemDto(TODAY.plusDays(inDays), session, null, status, null, recovery, null, null, movedFrom);
    }

    private static AgendaItemDto today(UUID id, SessionKind kind) {
        return item(id, kind, 0, AgendaStatus.PENDING, false, null);
    }

    private static final List<AgendaItemDto> ITEMS = List.of(
            today(RUN, SessionKind.RUN),
            today(MORNING, SessionKind.MORNING),
            item(DONE, SessionKind.RUN, 0, AgendaStatus.DONE, false, null),
            item(RUN, SessionKind.RUN, 7, AgendaStatus.PENDING, false, null));

    private static List<DailyCheckDto> check(Verdict verdict) {
        return List.of(new DailyCheckDto(TODAY, 3, 3, 3, null, verdict, "x"));
    }

    private static TodayAdviceDto parse(String verdict, String actions, List<DailyCheckDto> checks) {
        String text = "{\"answer\": \"Ok.\", \"verdict\": " + verdict + ", \"actions\": " + actions + "}";
        return TodayAdviceParser.parse(text, 0.1, checks, ITEMS, TODAY);
    }

    private static String action(UUID id, String action, String to) {
        return "{\"sessionId\": \"" + id + "\", \"action\": \"" + action + "\", \"to\": \"" + to + "\"}";
    }

    private static List<TodayActionDto> actions(String... actions) {
        return parse("\"LIGHT\"", "[" + String.join(",", actions) + "]", List.of())
                .actions();
    }

    @Test
    void theVerdictIsNeverLessPrudentThanTheRules() {
        TodayAdviceDto raised = parse("\"NORMAL\"", "[]", check(Verdict.REST));

        assertThat(raised.verdict()).isEqualTo(Verdict.REST);
        assertThat(raised.answer()).startsWith("Ok.").contains("più prudenza");
        assertThat(parse("\"REST\"", "[]", check(Verdict.LIGHT)).verdict()).isEqualTo(Verdict.REST);
        assertThat(parse("\"boh\"", "[]", check(Verdict.LIGHT)).verdict()).isEqualTo(Verdict.LIGHT);
        assertThat(parse("null", "[]", List.of()).verdict()).isEqualTo(Verdict.NORMAL);
    }

    @Test
    void keepsTheChangesTheEndpointsWouldTake() {
        assertThat(actions(action(RUN, "MOVE", "2027-01-11"), action(MORNING, "skip", "")))
                .containsExactly(
                        new TodayActionDto(RUN, TODAY, TodayActionKind.MOVE, TODAY.plusDays(1)),
                        new TodayActionDto(MORNING, TODAY, TodayActionKind.SKIP, null));
    }

    @Test
    void dropsEverythingElse() {
        assertThat(actions(
                        action(DONE, "SKIP", ""),
                        action(UUID.randomUUID(), "SKIP", ""),
                        action(RUN, "DELETE", ""),
                        action(RUN, "MOVE", "2027-01-10"),
                        action(RUN, "MOVE", "2027-01-09"),
                        action(RUN, "MOVE", "2027-01-18"),
                        action(RUN, "MOVE", "domani"),
                        // It is already there that day.
                        action(RUN, "MOVE", "2027-01-17"),
                        action(MORNING, "MOVE", "2027-01-11"),
                        "7"))
                .isEmpty();
        assertThat(actions(action(RUN, "SKIP", ""), action(RUN, "MOVE", "2027-01-11")))
                .hasSize(1);
        assertThat(parse("null", "\"no\"", List.of()).actions()).isEmpty();
    }

    @Test
    void aSessionMovedHereIsMovedFromItsOwnDayAndARecoveryOnlySkipped() {
        List<AgendaItemDto> items = List.of(
                item(RUN, SessionKind.RUN, 0, AgendaStatus.PENDING, false, TODAY.minusDays(2)),
                item(DONE, SessionKind.ROUTINE, 0, AgendaStatus.PENDING, true, null));
        String text = "{\"answer\": \"Ok.\", \"actions\": [" + action(RUN, "MOVE", "2027-01-12") + ","
                + action(DONE, "MOVE", "2027-01-12") + "]}";
        String far = "{\"answer\": \"Ok.\", \"actions\": [" + action(RUN, "MOVE", "2027-01-16") + "]}";

        assertThat(TodayAdviceParser.parse(text, 0, List.of(), items, TODAY).actions())
                .containsExactly(new TodayActionDto(RUN, TODAY.minusDays(2), TodayActionKind.MOVE, TODAY.plusDays(2)));
        assertThat(TodayAdviceParser.parse(far, 0, List.of(), items, TODAY).actions())
                .isEmpty();
    }
}
