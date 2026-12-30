# app-ghisa-ui

[![CI](https://github.com/alessiopalomba/app-ghisa-ui/actions/workflows/ci.yml/badge.svg)](https://github.com/alessiopalomba/app-ghisa-ui/actions/workflows/ci.yml) ![React 19](https://img.shields.io/badge/React%2019-61dafb) ![TypeScript](https://img.shields.io/badge/TypeScript-3178c6) ![Vite](https://img.shields.io/badge/Vite-646cff)

Interfaccia web di app-ghisa (ADR 0015 del backend): React, TypeScript e Vite.
Panoramica, allenamenti, esercizi, muscoli, piano, schede (con editor), misure del corpo, diario alimentare, infortuni, profilo e chat con il coach.

In Cibo il diario alimentare (ADR 0030 del backend): giorno contro obiettivo, inserimento rapido, pasti salvati. Senza rete quanto scritto resta sul telefono e si rimanda a mano.

Sempre in Cibo gli integratori (ADR 0031 del backend): si segnano presi con un tocco; in «Gestisci integratori» si aggiungono, modificano, disattivano ed eliminano, con il catalogo e le sue fonti. Segnarli richiede la rete.

In Schede ci sono le schede di Ghisa (creare, modificare, eliminare, «Importa da Hevy»; ADR 0029 del backend) e quelle di Hevy non ancora importate.

Nel dettaglio di un allenamento registrato in Ghisa, «Modifica» corregge valori, tipo e RPE, toglie o aggiunge serie e lo reinvia con gli stessi orari; serve la rete, niente finisce in coda.

Ci si allena con «Inizia»: ogni serie spuntata resta sul telefono (`localStorage`) e fa partire il recupero; sotto l'esercizio ci sono le note della scheda; toccando «Serie N» si scelgono tipo di serie e RPE (facoltativo); esercizi e serie si possono cambiare per quel solo allenamento; «Termina» invia l'allenamento al backend, e se non risponde lo tiene in coda. L'uscita dall'account cancella i dati tenuti sul telefono.

Senza rete (dopo almeno un'apertura con la rete) un service worker scritto a mano (`public/sw.js`, mai su `/api`) apre l'app e il telefono usa la sua copia di schede, ultime serie ed esercizi. Funziona solo nella build (`npm run build` e `npx vite preview`) e servita in HTTPS o su 127.0.0.1.

## Avvio in locale
1. Backend acceso su `127.0.0.1:8080` (vedi il README di app-ghisa).
2. `npm install` e `npm run dev`, poi apri http://127.0.0.1:5173
   Le chiamate a `/api` passano da un proxy di Vite verso il backend: stessa origine, niente CORS.

## Comandi
- `npm test`: test con Vitest e dati inventati.
- `npm run build`: controllo dei tipi e build in `dist/`.

## Sicurezza
Nessun segreto: la UI non conosce la chiave di Hevy, parla solo con il backend locale. Non esporla in rete prima dell'ADR su login e HTTPS.