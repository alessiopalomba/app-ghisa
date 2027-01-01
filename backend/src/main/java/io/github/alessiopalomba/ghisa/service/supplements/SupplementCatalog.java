package io.github.alessiopalomba.ghisa.service.supplements;

import io.github.alessiopalomba.ghisa.model.dto.coach.ClaimDto;
import io.github.alessiopalomba.ghisa.model.dto.supplements.SupplementDto;
import io.github.alessiopalomba.ghisa.model.dto.supplements.SupplementInfoDto;
import io.github.alessiopalomba.ghisa.model.dto.supplements.SupplementLimitDto;
import io.github.alessiopalomba.ghisa.model.supplements.DoseUnit;
import java.util.List;
import java.util.Objects;

/**
 * The short static catalog (ADR 0031). Every claim was read on the page it cites, on 2026-12-29: add nothing from
 * memory. It is general information, not medical advice.
 */
public final class SupplementCatalog {

    private static final String CREATINE_ISSN = "https://pmc.ncbi.nlm.nih.gov/articles/PMC5469049/";
    private static final String PROTEIN_ISSN = "https://pmc.ncbi.nlm.nih.gov/articles/PMC5477153/";
    private static final String CAFFEINE_ISSN = "https://pmc.ncbi.nlm.nih.gov/articles/PMC7777221/";
    private static final String CAFFEINE_EFSA = "https://www.efsa.europa.eu/en/topics/topic/caffeine";
    private static final String KIDNEY_NHS =
            "https://www.royaldevon.nhs.uk/media/1ypo1pnl/protein-advice-for-people-with-kidney-disease-rd-25-787-001.pdf";
    private static final String VITAMIN_D_NHS = "https://www.nhs.uk/conditions/vitamins-and-minerals/vitamin-d/";
    private static final String OMEGA_INTAKE_EFSA = "https://www.efsa.europa.eu/en/press/news/nda100326";
    private static final String OMEGA_SAFETY_EFSA = "https://www.efsa.europa.eu/en/press/news/120727";
    private static final String OMEGA_NCCIH = "https://nccih.nih.gov/health/tips/omega3";

    /** 10 µg = 400 IU (NHS page above); only vitamin D converts. */
    private static final String VITAMIN_D = "vitamin_d";

    private static final double IU_PER_MCG = 40;

    public static final List<SupplementInfoDto> ENTRIES = List.of(
            new SupplementInfoDto(
                    "creatine_monohydrate",
                    "Creatina monoidrato",
                    "creatina",
                    claim(
                            "3-5 g al giorno, eventualmente dopo una fase di carico di circa 0,3 g/kg al giorno per 5-7 giorni.",
                            CREATINE_ISSN),
                    limit(
                            30,
                            DoseUnit.G,
                            "Nessuna prova convincente di danni fino a 30 g al giorno per 5 anni: è il massimo "
                                    + "documentato, non una dose consigliata.",
                            CREATINE_ISSN),
                    List.of(claim(
                            "Per l'ISSN è il supplemento più efficace oggi disponibile per aumentare la capacità negli "
                                    + "sforzi ad alta intensità e la massa magra con l'allenamento.",
                            CREATINE_ISSN)),
                    List.of(
                            claim(
                                    "L'unico effetto collaterale riportato con costanza è l'aumento di peso.",
                                    CREATINE_ISSN),
                            claim(
                                    "Con problemi ai reni non è consigliabile prenderla: parlane col medico.",
                                    KIDNEY_NHS))),
            new SupplementInfoDto(
                    "protein_powder",
                    "Proteine in polvere",
                    "grammi di proteine, non di polvere",
                    claim("20-40 g di proteine per porzione, o circa 0,25 g per kg di peso.", PROTEIN_ISSN),
                    null,
                    List.of(
                            claim(
                                    "Per chi si allena bastano in genere 1,4-2,0 g di proteine per kg al giorno in totale.",
                                    PROTEIN_ISSN),
                            claim(
                                    "Si possono ottenere dal cibo; l'integratore è un modo pratico di arrivare alla quantità.",
                                    PROTEIN_ISSN)),
                    List.of(
                            claim("Con una malattia renale spesso non servono e possono anche fare male.", KIDNEY_NHS),
                            claim(
                                    "Sono alimenti molto lavorati, spesso con zuccheri aggiunti e altri ingredienti.",
                                    KIDNEY_NHS))),
            new SupplementInfoDto(
                    "caffeine",
                    "Caffeina",
                    "caffeina",
                    claim(
                            "3-6 mg per kg di peso, di solito 60 minuti prima dell'allenamento; la dose singola che EFSA non "
                                    + "considera un problema è però più bassa (vedi cautele).",
                            CAFFEINE_ISSN),
                    limit(
                            400,
                            DoseUnit.MG,
                            "Fino a 400 mg al giorno da tutte le fonti (caffè compreso) non ci sono "
                                    + "preoccupazioni per gli adulti sani, gravidanza esclusa.",
                            CAFFEINE_EFSA),
                    List.of(claim(
                            "A 3-6 mg/kg migliora la prestazione in modo costante; quanto, cambia da persona a persona.",
                            CAFFEINE_ISSN)),
                    List.of(
                            claim(
                                    "Una dose singola fino a 200 mg (circa 3 mg/kg) non dà preoccupazioni agli adulti sani.",
                                    CAFFEINE_EFSA),
                            claim("In gravidanza e allattamento non più di 200 mg al giorno.", CAFFEINE_EFSA),
                            claim("Per bambini e adolescenti il riferimento è 3 mg/kg al giorno.", CAFFEINE_EFSA),
                            claim("Già 100 mg possono disturbare il sonno, soprattutto la sera.", CAFFEINE_EFSA),
                            claim(
                                    "Dosi molto alte (per esempio 9 mg/kg) danno spesso effetti collaterali.",
                                    CAFFEINE_ISSN))),
            new SupplementInfoDto(
                    VITAMIN_D,
                    "Vitamina D",
                    "vitamina D",
                    claim("Il fabbisogno di un adulto è 10 µg (400 UI) al giorno.", VITAMIN_D_NHS),
                    limit(
                            100,
                            DoseUnit.MCG,
                            "Adulti e ragazzi dagli 11 anni: non più di 100 µg (4000 UI) al giorno, di più può fare male.",
                            VITAMIN_D_NHS),
                    List.of(claim(
                            "Regola calcio e fosfato nel corpo e aiuta a mantenere sani ossa, denti e muscoli.",
                            VITAMIN_D_NHS)),
                    List.of(
                            claim(
                                    "Troppa a lungo fa accumulare calcio nel sangue: può indebolire le ossa e danneggiare reni "
                                            + "e cuore.",
                                    VITAMIN_D_NHS),
                            claim(
                                    "Con alcune condizioni mediche il limite è più basso: nel dubbio chiedi al medico.",
                                    VITAMIN_D_NHS))),
            new SupplementInfoDto(
                    "omega_3",
                    "Omega-3",
                    "EPA + DHA, non olio di pesce",
                    claim(
                            "250 mg di omega-3 a catena lunga al giorno è l'assunzione di riferimento EFSA per gli adulti "
                                    + "(dieta compresa).",
                            OMEGA_INTAKE_EFSA),
                    limit(
                            5000,
                            DoseUnit.MG,
                            "Fino a 5 g al giorno di EPA + DHA dagli integratori non ci sono preoccupazioni "
                                    + "di sicurezza per gli adulti (non è un limite massimo formale).",
                            OMEGA_SAFETY_EFSA),
                    List.of(
                            claim(
                                    "250 mg al giorno possono ridurre il rischio di malattie del cuore.",
                                    OMEGA_INTAKE_EFSA),
                            claim(
                                    "Non ci sono prove conclusive che gli integratori di omega-3 proteggano dalle malattie "
                                            + "del cuore.",
                                    OMEGA_NCCIH)),
                    List.of(
                            claim(
                                    "Possono allungare il tempo che un taglio impiega a smettere di sanguinare.",
                                    OMEGA_NCCIH),
                            claim(
                                    "Chiedi prima al medico, soprattutto con anticoagulanti o antinfiammatori, in gravidanza "
                                            + "o allattamento, o con allergia a pesce o crostacei.",
                                    OMEGA_NCCIH))));

    private SupplementCatalog() {}

    static boolean knows(String key) {
        return ENTRIES.stream().anyMatch(e -> e.key().equals(key));
    }

    /**
     * The warning for one supplement, or null. Active supplements of the same catalog entry add up, so splitting a
     * dose does not hide it. Doses in a unit that cannot be converted are not counted.
     */
    static String warning(SupplementDto supplement, List<SupplementDto> all) {
        String key = supplement.catalogKey();
        SupplementLimitDto max = ENTRIES.stream()
                .filter(e -> e.key().equals(key))
                .map(SupplementInfoDto::maxDaily)
                .filter(Objects::nonNull)
                .findFirst()
                .orElse(null);
        if (max == null) {
            return null;
        }
        double total = supplement.active()
                ? all.stream()
                        .filter(s -> s.active() && key.equals(s.catalogKey()))
                        .mapToDouble(s -> milligrams(s, key))
                        .sum()
                : milligrams(supplement, key);
        double bound = milligrams(max.amount(), max.unit(), key);
        // A hair of tolerance: 0.1 + 0.2 is not above 0.3.
        return total <= bound * (1 + 1e-9)
                ? null
                : "Dose giornaliera oltre il massimo del catalogo. " + max.text() + " Senti un medico.";
    }

    private static double milligrams(SupplementDto s, String key) {
        return s.doseAmount() == null ? 0 : milligrams(s.doseAmount(), s.doseUnit(), key);
    }

    private static double milligrams(double amount, DoseUnit unit, String key) {
        return switch (unit) {
            case G -> amount * 1000;
            case MG -> amount;
            case MCG -> amount / 1000;
            case IU -> VITAMIN_D.equals(key) ? amount / IU_PER_MCG / 1000 : 0;
            case UNIT -> 0;
        };
    }

    private static ClaimDto claim(String text, String sourceUrl) {
        return new ClaimDto(text, sourceUrl);
    }

    private static SupplementLimitDto limit(double amount, DoseUnit unit, String text, String sourceUrl) {
        return new SupplementLimitDto(amount, unit, text, sourceUrl);
    }
}
