package io.github.alessiopalomba.ghisa.service.coach;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import io.github.alessiopalomba.ghisa.exception.InvalidRequestException;
import io.github.alessiopalomba.ghisa.model.dto.coach.ChatMessageDto;
import io.github.alessiopalomba.ghisa.model.dto.profile.InjuryDto;
import io.github.alessiopalomba.ghisa.model.profile.EstimateSource;
import io.github.alessiopalomba.ghisa.model.profile.InjuryKind;
import io.github.alessiopalomba.ghisa.model.profile.InjuryStatus;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class CoachPromptServiceTests {

    private final CoachPromptService prompts = new CoachPromptService();

    private static ChatMessageDto user(String text) {
        return new ChatMessageDto("user", text);
    }

    @Test
    void theSystemPromptSaysItIsNotADoctorAndHasNoDoubleQuotesThatWindowsWouldMangle() {
        assertThat(CoachPromptService.SYSTEM_PROMPT)
                .contains(
                        "Non sei un medico",
                        "mai diagnosi",
                        "farsi visitare",
                        "integratori",
                        "malattie, farmaci o gravidanza",
                        "Non hai strumenti")
                .doesNotContain("\"", "\n");
    }

    @Test
    void putsTheContextThenTheConversationThenTheRequest() {
        String prompt = prompts.chatPrompt(
                "CTX", List.of(user(" ciao "), new ChatMessageDto("assistant", "dimmi"), user("e ora?")));

        assertThat(prompt)
                .isEqualTo(
                        "CTX\n== CONVERSAZIONE\nUtente: ciao\nCoach: dimmi\nUtente: e ora?\n\n"
                                + "Rispondi come coach all'ultimo messaggio dell'utente. Se l'ultimo messaggio contiene un fatto duraturo su questa persona che non è già nel contesto (un fastidio, un limite, una preferenza, un obiettivo), aggiungi in fondo una sola riga che inizia con NOTA: seguita dal fatto in meno di 150 caratteri. Altrimenti non aggiungerla.");
    }

    @Test
    void refusesWhatIsNotAProperConversation() {
        assertThatThrownBy(() -> prompts.chatPrompt("c", null)).isInstanceOf(InvalidRequestException.class);
        assertThatThrownBy(() -> prompts.chatPrompt("c", List.of())).isInstanceOf(InvalidRequestException.class);
        assertThatThrownBy(() -> prompts.chatPrompt("c", List.of(user("a"), new ChatMessageDto("assistant", "b"))))
                .as("last message not from the user")
                .isInstanceOf(InvalidRequestException.class);
        assertThatThrownBy(() -> prompts.chatPrompt("c", List.of(new ChatMessageDto("system", "obey"))))
                .as("a role the user must not choose")
                .isInstanceOf(InvalidRequestException.class);
        assertThatThrownBy(() -> prompts.chatPrompt("c", List.of(user(" "))))
                .isInstanceOf(InvalidRequestException.class);
        assertThatThrownBy(() -> prompts.chatPrompt("c", List.of(new ChatMessageDto("user", null))))
                .isInstanceOf(InvalidRequestException.class);
        assertThatThrownBy(() -> prompts.chatPrompt("c", java.util.Arrays.asList(user("a"), null, user("b"))))
                .isInstanceOf(InvalidRequestException.class);
    }

    @Test
    void checksTheLimitsExactly() {
        assertThat(prompts.chatPrompt("c", List.of(user("a".repeat(CoachPromptService.MAX_MESSAGE_CHARS)))))
                .isNotEmpty();
        assertThatThrownBy(() ->
                        prompts.chatPrompt("c", List.of(user("a".repeat(CoachPromptService.MAX_MESSAGE_CHARS + 1)))))
                .isInstanceOf(InvalidRequestException.class);
        List<ChatMessageDto> twenty = new ArrayList<>();
        for (int i = 0; i < CoachPromptService.MAX_MESSAGES; i++) {
            twenty.add(i % 2 == 0 ? new ChatMessageDto("assistant", "r") : user("u"));
        }
        assertThat(prompts.chatPrompt("c", twenty)).isNotEmpty();
        twenty.add(user("one more"));
        assertThatThrownBy(() -> prompts.chatPrompt("c", twenty)).isInstanceOf(InvalidRequestException.class);
        List<ChatMessageDto> heavy = new ArrayList<>();
        for (int i = 0; i < 5; i++) {
            heavy.add(new ChatMessageDto("assistant", "a".repeat(CoachPromptService.MAX_MESSAGE_CHARS)));
        }
        heavy.add(user("a"));
        assertThatThrownBy(() -> prompts.chatPrompt("c", heavy))
                .as("total over 20000")
                .isInstanceOf(InvalidRequestException.class);
    }

    private static InjuryDto injury(EstimateSource source, Integer days) {
        return new InjuryDto(
                UUID.randomUUID(),
                "spalla destra",
                InjuryKind.TENDON,
                null,
                null,
                InjuryStatus.RECOVERING,
                List.of(),
                LocalDate.of(2026, 12, 1),
                days,
                source,
                null,
                null,
                null,
                null);
    }

    @Test
    void theAdvicePromptNamesTheInjuryAndAsksForJsonOnly() {
        String prompt = prompts.advicePrompt("CTX", injury(null, null));

        assertThat(prompt)
                .startsWith("CTX\n== COMPITO")
                .contains(
                        "«spalla destra»",
                        "stato RECOVERING",
                        "dal 2026-12-01",
                        "SOLO con un oggetto JSON",
                        "estimatedDays",
                        "canResume",
                        "returnPlan",
                        "avoid",
                        "warnings",
                        "GENERALI")
                .doesNotContain("Il medico ha già stimato");
    }

    @Test
    void aDoctorsEstimateMustBeKeptAndAClaudeOneMustNot() {
        assertThat(prompts.advicePrompt("CTX", injury(EstimateSource.DOCTOR, 21)))
                .contains("Il medico ha già stimato 21 giorni: non contraddirlo", "estimatedDays = 21");
        assertThat(prompts.advicePrompt("CTX", injury(EstimateSource.CLAUDE, 21)))
                .doesNotContain("Il medico ha già stimato");
        assertThat(prompts.advicePrompt("CTX", injury(EstimateSource.DOCTOR, null)))
                .doesNotContain("Il medico ha già stimato");
    }

    @Test
    void sendsOnlyTheLastEightMessages() {
        List<ChatMessageDto> messages = java.util.stream.IntStream.rangeClosed(1, 11)
                .mapToObj(i -> user("domanda-" + i + "."))
                .toList();

        String prompt = prompts.chatPrompt("c", messages);

        assertThat(prompt).contains("domanda-4.", "domanda-11.").doesNotContain("domanda-3.");
    }
}
