package io.github.alessiopalomba.ghisa.service.coach.parser;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class NoteProposalTests {

    @Test
    void takesTheLastLineOutOfTheAnswer() {
        assertThat(NoteProposal.from("Riduci il carico.\n  NOTA: la spalla dà fastidio \n"))
                .isEqualTo(new NoteProposal("Riduci il carico.", "la spalla dà fastidio"));
    }

    @Test
    void anAnswerWithoutANoteStaysWhole() {
        assertThat(NoteProposal.from(" Nella NOTA: di prima.\nVai. "))
                .isEqualTo(new NoteProposal("Nella NOTA: di prima.\nVai.", null));
        assertThat(NoteProposal.from("NOTA: a metà\ne poi altro").note()).isNull();
    }

    @Test
    void dropsANoteThatCouldNotBeSaved() {
        assertThat(NoteProposal.from("ok\nNOTA:   ")).isEqualTo(new NoteProposal("ok", null));
        assertThat(NoteProposal.from("ok\nNOTA: " + "a".repeat(200)).note()).hasSize(200);
        assertThat(NoteProposal.from("ok\nNOTA: " + "a".repeat(201))).isEqualTo(new NoteProposal("ok", null));
    }
}
