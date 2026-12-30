package io.github.alessiopalomba.ghisa.service;

import java.text.Normalizer;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;

/**
 * Whether a proposed dish names a declared allergen (ADR 0036). It errs on the side of refusing.
 * shortcut: a fixed list of Italian words for the common allergens; a hidden one (a sauce, a brand) is not seen, and
 * the page says to check the ingredients. A food database would be needed to do better.
 */
final class MealAllergens {

    private static final Set<String> FILLER = Set.of(
            "allergia",
            "allergie",
            "allergico",
            "allergica",
            "intolleranza",
            "intolleranze",
            "intollerante",
            "sono",
            "ho",
            "al",
            "allo",
            "alla",
            "all",
            "ai",
            "agli",
            "alle",
            "di",
            "da",
            "del",
            "della",
            "dei",
            "delle",
            "il",
            "lo",
            "la",
            "i",
            "gli",
            "le",
            "l",
            "un",
            "una",
            "a",
            "e",
            "anche",
            "nessuna",
            "nessuno",
            "niente",
            "no");

    private static final List<String> DAIRY = List.of(
            "latte",
            "latticin",
            "formaggi",
            "burro",
            "yogurt",
            "panna",
            "mozzarell",
            "parmigian",
            "grana",
            "pecorin",
            "ricott",
            "mascarpon",
            "gorgonzol",
            "stracchin",
            "scamorz",
            "provol",
            "fontin",
            "feta",
            "kefir",
            "skyr",
            "whey",
            "casein",
            "besciamell",
            "robiol",
            "crescenz",
            "burrat",
            "taleggi",
            "emmental",
            "asiago");

    /** A word that declares the allergy, and the word stems that reveal it in a dish. */
    private static final Map<String, List<String>> GROUPS = Map.ofEntries(
            Map.entry("lattosio", DAIRY),
            Map.entry("latte", DAIRY),
            Map.entry("latticini", DAIRY),
            Map.entry(
                    "glutine",
                    List.of(
                            "grano",
                            "frument",
                            "farin",
                            "pasta",
                            "pane",
                            "panin",
                            "pangrattat",
                            "farro",
                            "orzo",
                            "segale",
                            "kamut",
                            "couscous",
                            "cuscus",
                            "bulgur",
                            "seitan",
                            "cracker",
                            "grissin",
                            "biscott",
                            "piadin",
                            "gnocch",
                            "spaghett",
                            "penn",
                            "fusill",
                            "tagliatell",
                            "lasagn",
                            "pizz",
                            "focacci",
                            "birra")),
            Map.entry("celiachia", List.of("grano", "frument", "farin", "pasta", "pane", "farro", "orzo")),
            Map.entry("uov", List.of("uov", "frittat", "maiones", "album", "tuorl", "omelett", "carbonar")),
            Map.entry(
                    "guscio",
                    List.of(
                            "noc",
                            "nocciol",
                            "mandorl",
                            "pistacch",
                            "anacard",
                            "pecan",
                            "macadami",
                            "pinol",
                            "pesto",
                            "frutta secc")),
            Map.entry(
                    "secca",
                    List.of("noc", "nocciol", "mandorl", "pistacch", "anacard", "pinol", "arachid", "frutta secc")),
            Map.entry("arachidi", List.of("arachid", "nocciolin")),
            Map.entry("crostacei", List.of("crostace", "gamber", "scamp", "aragost", "granchi", "astic", "mazzancoll")),
            Map.entry(
                    "molluschi",
                    List.of(
                            "mollusch",
                            "cozz",
                            "vongol",
                            "calamar",
                            "seppi",
                            "polpo",
                            "polpi",
                            "ostric",
                            "capesant",
                            "totan")),
            Map.entry(
                    "pesce",
                    List.of(
                            "pesc",
                            "tonno",
                            "salmon",
                            "merluzz",
                            "orata",
                            "branzin",
                            "spigol",
                            "sgombr",
                            "acciug",
                            "alici",
                            "sardin",
                            "trota",
                            "nasello",
                            "platessa",
                            "baccal",
                            "surimi",
                            "bresaola di tonno")),
            Map.entry("soia", List.of("soia", "tofu", "tempeh", "edamame", "miso")),
            Map.entry("sesamo", List.of("sesam", "tahin", "hummus")),
            Map.entry("sedano", List.of("sedan")),
            Map.entry("senape", List.of("senap")),
            Map.entry("lupini", List.of("lupin")),
            Map.entry("solfiti", List.of("solfit", "vino", "aceto")),
            Map.entry("nichel", List.of("pomodor", "spinac", "cacao", "cioccolat", "lenticch", "fagiol", "noc")));

    private MealAllergens() {}

    static boolean found(String allergies, List<String> texts) {
        List<Pattern> patterns = patterns(allergies);
        return texts.stream()
                .map(MealAllergens::plain)
                .anyMatch(
                        text -> patterns.stream().anyMatch(p -> p.matcher(text).find()));
    }

    private static List<Pattern> patterns(String allergies) {
        List<Pattern> patterns = new ArrayList<>();
        for (String term : plain(allergies).split("[,;./\\n+]+")) {
            List<String> words = List.of(term.split("[^a-z]+")).stream()
                    .filter(w -> !w.isEmpty() && !FILLER.contains(w))
                    .toList();
            List<String> groups = GROUPS.keySet().stream()
                    .filter(key -> words.stream().anyMatch(w -> stem(w).equals(stem(key))))
                    .toList();
            if (groups.isEmpty()) {
                words.stream().filter(w -> w.length() > 2).forEach(w -> patterns.add(word(stem(w), "")));
            }
            for (String group : groups) {
                // "Senza glutine" and "senza lattosio" are safe for that intolerance, and only for it.
                String safe = group.equals("glutine") || group.equals("celiachia")
                        ? "(?! senza glutine)"
                        : group.equals("lattosio") ? "(?! senza lattosio)" : "";
                GROUPS.get(group).forEach(s -> patterns.add(word(s, safe)));
            }
        }
        return patterns;
    }

    /** The stem at the start of a word, followed by an ending of at most three letters. */
    private static Pattern word(String stem, String unless) {
        return Pattern.compile("\\b" + Pattern.quote(stem) + "[a-z]{0,3}\\b" + unless);
    }

    /** The word without its last vowels, so that singular and plural match. */
    private static String stem(String word) {
        String stem = word;
        while (stem.length() > 3 && "aeio".indexOf(stem.charAt(stem.length() - 1)) >= 0) {
            stem = stem.substring(0, stem.length() - 1);
        }
        return stem;
    }

    private static String plain(String text) {
        return Normalizer.normalize(text, Normalizer.Form.NFD)
                .replaceAll("\\p{M}", "")
                .toLowerCase(Locale.ROOT);
    }
}
