package io.github.alessiopalomba.ghisa.model.coach;

/**
 * The kinds of request the coach gets, each with the model and effort that are enough for it (ADR 0017, addendum): a chat
 * answer needs less than a plan for a whole year. Model names are Claude Code aliases, so they follow new releases.
 */
public enum ClaudeTask {
    CHAT("sonnet", "low"),
    /** A few sentences about one interview screen; it may be about pain or food, so not a smaller model. */
    STEP_ADVICE("sonnet", "low"),
    /** A draft morning routine, or one run: short, checked by fixed rules afterwards. */
    MORNING("sonnet", "low"),
    RUN("sonnet", "low"),
    /** A look at today from the morning check; its changes are checked by fixed rules afterwards. */
    TODAY("sonnet", "low"),
    /** A few lines after a workout: comparison, food, supplements; checked by fixed rules afterwards. */
    DEBRIEF("sonnet", "low"),
    /** Next week's program and morning routine after the last seven days; checked by fixed rules afterwards. */
    REVIEW("sonnet", "medium"),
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
