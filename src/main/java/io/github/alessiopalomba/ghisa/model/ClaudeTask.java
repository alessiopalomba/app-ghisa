package io.github.alessiopalomba.ghisa.model;

/**
 * The kinds of request the coach gets, each with the model and effort that are enough for it (ADR 0017, addendum): a chat
 * answer needs less than a plan for a whole year. Model names are Claude Code aliases, so they follow new releases.
 */
public enum ClaudeTask {
    /** One dish from a short list of facts (ADR 0036). */
    MEAL("haiku", "low"),
    CHAT("sonnet", "low"),
    INJURY_ADVICE("sonnet", "high"),
    ROUTINE("sonnet", "medium"),
    PROGRAM("sonnet", "medium"),
    YEAR_PLAN("opus", "medium");

    private final String model;
    private final String effort;

    ClaudeTask(String model, String effort) {
        this.model = model;
        this.effort = effort;
    }

    public String model() {
        return model;
    }

    public String effort() {
        return effort;
    }
}
