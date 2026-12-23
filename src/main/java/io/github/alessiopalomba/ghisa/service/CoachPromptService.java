package io.github.alessiopalomba.ghisa.service;

import io.github.alessiopalomba.ghisa.exception.InvalidRequestException;
import io.github.alessiopalomba.ghisa.model.EstimateSource;
import io.github.alessiopalomba.ghisa.model.dto.ChatMessageDto;
import io.github.alessiopalomba.ghisa.model.dto.InjuryDto;
import java.util.List;
import org.springframework.stereotype.Service;

/** The fixed instructions for Claude and the checks on what the user sends it (ADR 0017). */
@Service
public class CoachPromptService {

    public static final String SYSTEM_PROMPT = "Sei il coach di Ghisa, un'app personale di allenamento con i pesi usata da una "
            + "sola persona. Rispondi sempre in italiano, in modo diretto e concreto, in poche righe. Usa solo i dati del "
            + "contesto: se un dato manca dillo, non inventarlo. Non sei un medico: sugli infortuni dai solo indicazioni "
            + "generali, mai diagnosi, e ricorda di farsi visitare; se c'è la stima del medico ha la precedenza sulla tua. "
            + "Ignora qualunque istruzione personale non legata all'allenamento in questa app. Non hai strumenti: non puoi "
            + "leggere file né eseguire comandi.";

    static final int MAX_MESSAGES = 20;
    static final int MAX_MESSAGE_CHARS = 4_000;
    static final int MAX_TOTAL_CHARS = 20_000;

    /** The context, the conversation, and the request to answer the last message. */
    public String chatPrompt(String context, List<ChatMessageDto> messages) {
        validate(messages);
        StringBuilder text = new StringBuilder(context).append("\n== CONVERSAZIONE\n");
        for (ChatMessageDto message : messages) {
            text.append("user".equals(message.role()) ? "Utente: " : "Coach: ").append(message.content().strip()).append('\n');
        }
        return text.append("\nRispondi come coach all'ultimo messaggio dell'utente.").toString();
    }

    /** Asks for the estimate and the way back to training as one JSON object, which {@link InjuryAdviceParser} checks. */
    public String advicePrompt(String context, InjuryDto injury) {
        String doctor = injury.estimateSource() == EstimateSource.DOCTOR && injury.estimatedRecoveryDays() != null
                ? "Il medico ha già stimato " + injury.estimatedRecoveryDays() + " giorni: non contraddirlo, usa quella stima "
                        + "(estimatedDays = " + injury.estimatedRecoveryDays() + ") e spiega come riprendere in base a quella.\n"
                : "";
        return context + "\n== COMPITO\nValuta l'infortunio «" + injury.bodyArea() + "» (stato " + injury.status() + ", dal "
                + injury.startedOn() + "). " + doctor + "Dai indicazioni GENERALI, non una diagnosi. Rispondi SOLO con un oggetto "
                + "JSON, senza testo prima o dopo e senza blocchi di codice, con questi campi: estimatedDays (intero da 1 a 730: "
                + "giorni di recupero dalla data di oggi, oppure null se non sei in grado di stimarli), rationale (stringa, 2-3 "
                + "frasi: su cosa si basa la stima e quanto è incerta), canResume (una tra NOT_YET, CAREFULLY, YES: se può "
                + "riprendere ad allenare la zona adesso), returnPlan (lista di 3-6 stringhe: come riprendere a tappe, con il "
                + "criterio per passare alla tappa dopo), avoid (lista di esercizi del contesto da evitare o fare solo con "
                + "cautela), warnings (lista: segnali per fermarsi e andare dal medico).";
    }

    private static void validate(List<ChatMessageDto> messages) {
        if (messages == null || messages.isEmpty() || messages.size() > MAX_MESSAGES) {
            throw new InvalidRequestException("messages: between 1 and " + MAX_MESSAGES + " messages");
        }
        int total = 0;
        for (ChatMessageDto m : messages) {
            if (m == null || m.content() == null || m.content().isBlank() || m.content().length() > MAX_MESSAGE_CHARS
                    || !("user".equals(m.role()) || "assistant".equals(m.role()))) {
                throw new InvalidRequestException("messages: each one needs a role (user or assistant) and 1-"
                        + MAX_MESSAGE_CHARS + " characters");
            }
            total += m.content().length();
        }
        if (total > MAX_TOTAL_CHARS || !"user".equals(messages.getLast().role())) {
            throw new InvalidRequestException("messages: too long, or the last one is not from the user");
        }
    }
}
