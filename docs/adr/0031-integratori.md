# ADR 0031: integratori, checklist del giorno e catalogo con fonti

- Stato: Accettata dal PM (2026-12-29)
- Perché può accettarla il PM: è il punto 4 di `docs/visione.md`, non costa nulla e non manda dati a servizi nuovi (il coach riceve un riassunto nel contesto che già va a Claude).

## Contesto
Ghisa non sa quali integratori prende chi si allena né se li prende davvero.

## Opzioni
1. Catalogo statico nel codice e due tabelle (V18): gli integratori dell'utente e i giorni in cui li ha presi.
2. Catalogo in database o da un servizio esterno. Scartata: cinque voci che cambiano solo rileggendo le fonti.

## Decisione
Opzione 1.
- La dose è il totale al giorno. Gli id vengono dal client; segnare due volte lo stesso giorno conta una volta; cancellando un integratore si cancellano le sue assunzioni.
- Avviso quando la dose supera il massimo della voce di catalogo, sommando gli attivi della stessa voce. Si convertono g, mg, µg e, per la vitamina D, le UI (10 µg = 400 UI); le dosi in «unità» (capsule, misurini) non si controllano. Ghisa non giudica né prescrive l'elenco dell'utente.
- Al coach: integratori attivi, dose, giorni presi tra i 7 precedenti a oggi, avviso sulla dose (chat, schede, programma, piano; non per gli infortuni). Note e orario non vanno. Le istruzioni dicono: informazioni generali, non un consiglio medico, sentire il medico con malattie, farmaci o gravidanza.

## Fonti (lette il 2026-12-29)
Il testo di ogni affermazione, con il suo URL, è in `SupplementCatalog`. Le pagine sono state lette con uno strumento che le riassume, tranne il foglio del Royal Devon, letto per intero.

| Voce | Massimo per l'avviso | Fonte |
|---|---|---|
| Creatina | 30 g (massimo documentato, non una dose consigliata) | ISSN 2017, PMC5469049 (letta solo in parte) |
| Proteine | nessuno | ISSN 2017, PMC5477153 (letta solo in parte); Royal Devon NHS |
| Caffeina | 400 mg | EFSA, pagina caffeina; ISSN 2021, PMC7777221 (letta solo in parte) |
| Vitamina D | 100 µg | NHS |
| Omega-3 (EPA + DHA) | 5 g (nessun limite formale) | EFSA, notizie 2012 e 2010; NCCIH |

## Non verificato, quindi fuori dal catalogo
- Schede NIH ODS (vitamina D, omega-3) e parere EFSA 2023 sulla vitamina D: la pagina ha risposto 403.
- Vitamina D e prestazione o forza; omega-3 e muscoli; interazioni della vitamina D con i farmaci; fibrillazione atriale con gli omega-3 (vista solo in un riassunto di ricerca).
- Creatina in gravidanza; sicurezza delle proteine per chi ha i reni sani.
- Le pagine EFSA sugli omega-3 hanno più di dieci anni.

## Conseguenze
- Integratori e assunzioni non vengono mai scritti nei log.
- L'aderenza di un integratore appena aggiunto risulta bassa: non si conserva la data di inizio.
- L'avviso non conosce peso, età né gravidanza, e non conta caffè e cibo.
- Il catalogo invecchia: per cambiarlo si rileggono le fonti.
