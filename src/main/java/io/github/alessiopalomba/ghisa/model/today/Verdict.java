package io.github.alessiopalomba.ghisa.model.today;

/**
 * How hard to go today, from the morning check (ADR 0040): fixed rules, our own assumption, not from a source. Ordered
 * from the least to the most prudent. Each of sleep, energy and soreness is 1 to 5; soreness 5 is very sore.
 */
public enum Verdict {
    NORMAL,
    LIGHT,
    REST;

    public record Judgement(Verdict verdict, String reason) {}

    public static Judgement of(int sleep, int energy, int soreness) {
        if (energy == 1) {
            return new Judgement(REST, "Sei senza energie: oggi riposa.");
        }
        if (soreness == 5) {
            return new Judgement(REST, "Hai dolori muscolari forti: oggi riposa.");
        }
        if (sleep <= 2 && energy <= 2) {
            return new Judgement(REST, "Hai dormito poco e hai poca energia: oggi riposa.");
        }
        if (sleep <= 2) {
            return new Judgement(LIGHT, "Hai dormito poco o male: oggi vai leggero.");
        }
        if (energy <= 2) {
            return new Judgement(LIGHT, "Hai poca energia: oggi vai leggero.");
        }
        if (soreness >= 4) {
            return new Judgement(LIGHT, "Hai i muscoli indolenziti: oggi vai leggero.");
        }
        return new Judgement(NORMAL, "Niente da segnalare: fai quello che hai in programma.");
    }
}
