package io.github.alessiopalomba.ghisa.model.supplements;

/** Unit of a supplement's daily dose; {@code UNIT} is a capsule, scoop or tablet. */
public enum DoseUnit {
    G("g"),
    MG("mg"),
    MCG("µg"),
    IU("UI"),
    UNIT("unità");

    private final String label;

    DoseUnit(String label) {
        this.label = label;
    }

    public String label() {
        return label;
    }
}
