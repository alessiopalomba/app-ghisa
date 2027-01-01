package io.github.alessiopalomba.ghisa.service.coach.parser;

import io.github.alessiopalomba.ghisa.service.coach.CoachNoteService;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * The note Claude may propose at the end of a chat answer, on its own line after {@code NOTA:}. It is taken out of the
 * text and offered to the user; a note that is too long to be saved is dropped.
 */
public record NoteProposal(String text, String note) {

    public static final String MARKER = "NOTA:";
    private static final Pattern LAST_LINE = Pattern.compile("(?:^|\\n)[ \\t]*" + MARKER + "([^\\n]*)\\s*$");

    public static NoteProposal from(String answer) {
        String whole = answer.strip();
        Matcher match = LAST_LINE.matcher(whole);
        if (!match.find()) {
            return new NoteProposal(whole, null);
        }
        String note = match.group(1).strip();
        return new NoteProposal(
                whole.substring(0, match.start()).strip(),
                note.isEmpty() || note.length() > CoachNoteService.MAX_CHARS ? null : note);
    }
}
