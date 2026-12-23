# 0014 - Metriche: definizioni e dati disponibili

Stato: Accettata
Data: 2026-12-23

## Contesto
Le metriche (carichi, volume, frequenza, recupero, misure corporee) sono proposte finché Alessio non le conferma sui suoi dati (`CLAUDE.md`, "Data rules"). Il 2026-12-23 ho letto i dati reali dal connettore Hevy, in sola lettura (non dal JSON salvato su Neon, non ancora controllato).

Fatti osservati:
- 5 workout, dal 2026-11-05 al 2026-11-25 (due schede: "Lun – Upper" e "Mer – Lower"), 6-8 esercizi e 20-24 serie ciascuno.
- Il workout ha `start_time`, `end_time`, `duration`, `routine_id`; ogni serie ha `type`, `weight_kg` e `reps`, oppure `duration_seconds` (plank). **Nessun tempo di recupero, nessun RPE** nel workout. Il recupero reale tra le serie non è ricavabile: i campi per serie non hanno orari.
- La routine collegata ha `rest_seconds` per esercizio (nel caso letto: 150, 120, 90, 60, 90, 60, 60 s), `rep_range` e note con l'RPE pianificato (testo libero).
- La routine viene aggiornata quando si chiude il workout (`updated_at` della routine = ora di creazione del workout, 2026-11-25): quindi il `rest_seconds` che leggo oggi è quello **attuale**, non quello del giorno del workout.
- I nomi degli esercizi differiscono tra workout (italiano) e routine (inglese): si collegano con `exercise_template_id`, non col titolo.
- Misure corporee: 5 date; il peso c'è sempre, le altre misure (collo, spalle, petto, braccia, vita, cosce, polpacci) solo in alcune date, e a volte solo un lato. Qualche campo si chiama `waist`, `abdomen`, `hips` senza suffisso `_cm`.
- `get-training-summary` non l'ho usato.

Non verificato: se l'API pubblica dia gli stessi campi del connettore (la spec dice di sì per il workout; vedi `docs/STATO.md`); il JSON salvato su Neon.

## Opzioni
Per ogni metrica la decisione è: la calcoliamo come proposto (A), diversamente (B), o non la calcoliamo (C). Proposte, tutte calcolate solo dai dati salvati:

1. **Volume** (per esercizio, per gruppo muscolare, per settimana): somma di `weight_kg × reps` sulle serie `normal`. A: tutte le serie `normal`. B: includere anche altri tipi di serie. Gruppo muscolare: serve la mappa dal template dell'esercizio (non nei dati del workout), da decidere.
2. **Carico massimo e 1RM stimato** per esercizio: massimo `weight_kg` e formula di Epley (`peso × (1 + reps/30)`) sulle serie `normal` con reps fra 1 e 12. B: altra formula (Brzycki). Le formule sono stime, non misure.
3. **Frequenza**: workout per settimana e giorni tra due workout dello stesso tipo (stesso `routine_id`). Dati sufficienti già oggi.
4. **Durata**: `end_time − start_time`, sempre disponibile.
5. **Recupero**. Opzioni: A, solo il recupero **pianificato** (`rest_seconds` della routine, per `exercise_template_id`), dichiarato come "pianificato" e non come misurato; B, anche una stima del recupero reale = durata del workout divisa per il numero di serie (grossolana, include l'esecuzione); C, nessuna metrica di recupero finché l'API non espone i tempi reali. Rischio di A: la routine cambia nel tempo, quindi per avere il valore giusto per data la sync dovrebbe salvare anche le routine (nuova tabella: ADR/decisione a parte).
6. **Misure corporee**: serie temporale per misura e variazione fra due date. Regole: il peso è la serie principale; le misure con un solo lato non si confrontano con quelle a due lati; i buchi non si interpolano.

## Decisione
Deciso da Alessio il 2026-12-23: i pareri di Claude (sotto) sono accettati. Il mapping esercizio → gruppo muscolare viene dal template Hevy se c'è, altrimenti una tabella proposta da Claude e corretta da Alessio. Vedi anche ADR 0015.

### Parere di Claude (opinione, non fatto)
1 A, 2 A, 3, 4 e 6 come proposti; 5 A (solo pianificato, etichettato) con le routine salvate dalla sync in una tabella nuova. La stima di B sul recupero reale darebbe un numero che sembra un dato ma non lo è. Con 5 workout nessuna metrica ha ancora significato statistico: servono per il calcolo, non per trarre conclusioni.

## Conseguenze
- Prima di scrivere codice servono le tue risposte alle opzioni 1-6 e al mapping esercizio→gruppo muscolare.
- Salvare le routine richiede una migrazione Flyway nuova, un'estensione della sync (`HevyApiController`, `HevySyncService`) e test; si propone in un ADR/PR a parte.
- Le metriche vivono in `service` e leggono solo dal database (mai da Hevy); le API REST in sola lettura arrivano dopo.
