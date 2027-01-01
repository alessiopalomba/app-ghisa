# ADR 0044: tabella di alimenti integrata, senza macro a mano

- Stato: Accettata dal PM (2027-01-01)
- Perché può accettarla il PM: resta in `docs/visione.md`, non costa nulla, nessun dato esce dall'app, la fonte è di pubblico dominio. Aggiorna l'ADR 0030 («niente ricerca di alimenti»): la ricerca è solo in dati locali.

## Contesto
Per ogni porzione si scrivevano calorie e macro a mano (#206, difetto 7).

## Opzioni
1. USDA FoodData Central, SR Legacy (aprile 2018, ultima versione): alimenti generici, CC0 1.0.
2. Tabelle CREA: italiane, ma senza licenza libera (non verificata per il riuso).
3. Ricerca online o codici a barre: dati verso terzi, fuori ambito.

## Decisione
Opzione 1.

- Licenza verificata il 2027-01-01 su https://fdc.nal.usda.gov/api-guide/: dati di pubblico dominio, CC0 1.0; chiedono di citare FoodData Central (lo fanno app, `NOTICE` e questo ADR). Citazione: U.S. Department of Agriculture, Agricultural Research Service. FoodData Central. fdc.nal.usda.gov.
- `backend/scripts/build-foods.py` controlla lo SHA-256 del file sorgente e genera `web/src/features/nutrition/data/foods.json` (circa 280 alimenti, nomi italiani scelti a mano, valori per 100 g, `id` = FDC id). Il file sorgente (circa 200 MB) non entra nel repo.
- La tabella viaggia con l'app web: funziona senza rete, senza API.
- Ricerca unica su alimenti salvati, già mangiati (`GET /api/nutrition/eaten`: ultimi 60 giorni, uno per nome, al massimo 100) e tabella.

## Conseguenze
- Alimenti e valori sono americani: alcuni differiscono dai prodotti italiani (mancano per esempio gnocchi, bresaola, mozzarella di bufala, prosciutto crudo).
- I carboidrati sono quelli «per differenza» della fonte e comprendono le fibre: sulle etichette europee no. La pagina lo dice.
- Aggiornare la tabella significa cambiare elenco e rilanciare lo script.
