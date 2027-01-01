package io.github.alessiopalomba.ghisa.model.week;

/** The kind of a run. */
public enum RunKind {
    EASY("lento"),
    INTERVALS("ripetute"),
    TEMPO("medio"),
    LONG("lungo"),
    OTHER("altro");

    private final String label;

    RunKind(String label) {
        this.label = label;
    }

    public String label() {
        return label;
    }
}
