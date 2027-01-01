# ADR 0043: programma base a regole fisse, senza coach

- Stato: accettata dal PM (2027-01-01, #206)
- Perché può accettarla il PM: sta nella visione (ogni funzione va anche senza Claude); nessun costo, nessuna migrazione, nessun dato nuovo.

## Contesto
Chi non ha il coach deve arrivare al primo allenamento dalla sola guida iniziale (#206, `docs/visione.md`: ogni funzione va anche senza Claude). `POST /api/plan-start/starter` costruisce una bozza dal catalogo (ADR 0042), non salva nulla; la conferma è `POST /api/plan-start` (ADR 0039).

Fonti, lette il 2027-01-01:

- ACSM, *Progression Models in Resistance Training for Healthy Adults*, Med Sci Sports Exerc 2009;41(3):687-708, [DOI 10.1249/MSS.0b013e3181915670](https://doi.org/10.1249/MSS.0b013e3181915670), testo intero ([copia](https://sfu.ca/~ryand/kin343/ACSMresistance.pdf)). Per chi inizia: tutto il corpo 2-3 giorni a settimana; 8-12 ripetizioni; 1-3 serie per esercizio; macchine e pesi liberi; prima i grandi gruppi e gli esercizi a più articolazioni; recupero di 2-3 minuti per gli esercizi principali con carichi pesanti e 1-2 per gli altri; aumentare il carico del 2-10% quando si fanno 1-2 ripetizioni oltre l'obiettivo. Parte alta e gambe su 4 giorni è indicata per il livello **intermedio**.
- ACSM, *Resistance Training Prescription for Muscle Function, Hypertrophy, and Physical Performance in Healthy Adults: An Overview of Reviews*, Med Sci Sports Exerc 2026;58(4):851-872, [DOI 10.1249/MSS.0000000000003897](https://doi.org/10.1249/MSS.0000000000003897), sostituisce il precedente. **Letto solo il riassunto** ([scheda McMaster](https://experts.mcmaster.ca/scholarly-works/3873753) e risultati di ricerca; testo intero non accessibile): almeno 2 sedute a settimana e 2-3 serie per la forza, circa 10 serie a settimana per gruppo per la massa, nessun effetto costante del tipo di attrezzo.

## Opzioni
1. Programma a regole fisse nel codice, con i numeri qui sotto.
2. Programmi scritti a mano in un file: da moltiplicare per giorni e attrezzi.
3. Solo costruzione a mano: lascia il principiante senza strada.

Regole dell'opzione 1:

| Regola | Valore | Da dove viene |
|---|---|---|
| Giorni | quelli del profilo, limitati a 2-4; senza risposta 3 | 2-3: ACSM 2009; limite e default: nostri |
| Divisione | 2-3 giorni tutto il corpo, 4 giorni parte alta e gambe | ACSM 2009; 4 giorni a un principiante: **ipotesi nostra** |
| Ripetizioni | 8-12 | ACSM 2009 |
| Serie | 3; 2 se la seduta è di 45 minuti o meno | 1-3 (2009), 2-3 (2026); il legame con i minuti è **nostro** |
| Esercizi per seduta | 5; 4 se la seduta è di 30 minuti o meno | **ipotesi nostra** |
| Recupero | 120 s movimenti principali, 90 s braccia e addome | entro 2-3 e 1-2 minuti (2009); il valore esatto è nostro |
| Plank | 30 s | **ipotesi nostra** |
| Obiettivo | non cambia serie e ripetizioni | **scelta nostra**: per un principiante partiamo uguali |
| Scelta degli esercizi | elenco fisso nel codice: macchina, manubri, bilanciere, elastico, corpo libero | **scelta nostra** |
| Testo libero sugli attrezzi | ignorato: contano solo le voci scelte, che precedono il testo | **scelta nostra**: nel dubbio meno attrezzi |
| Attrezzi non indicati | solo corpo libero | **scelta nostra** |

## Decisione
Opzione 1, con le ipotesi marcate nella tabella.

## Conseguenze
- Nessuna migrazione, nessuna chiamata a Claude, disponibile a tutti gli utenti.
- Gli infortuni dichiarati sono restituiti accanto alla bozza ma **non** cambiano gli esercizi: filtrarli richiederebbe un giudizio che non abbiamo una fonte per automatizzare.
- A corpo libero mancano i curl, la parte alta ha pochi esercizi (in 4 giorni un doppione viene tolto) e servono asciugamano e porta per il rematore.
- «Bilanciere» presume panca e supporti, «Manubri» una panca: la bozza si modifica prima di confermare.
- Non è un consiglio medico. Nessun aumento automatico dei carichi.
