# app-hevy-insights-ui

Interfaccia web di app-hevy-insights (ADR 0015 del backend): React, TypeScript e Vite, stile Nike (`design-md/nike`).
Mostra panoramica, allenamenti, esercizi, muscoli, schede e misure del corpo. Per ora è di sola lettura.

## Avvio in locale
1. Backend acceso su `127.0.0.1:8080` (vedi il README di app-hevy-insights).
2. `npm install` e `npm run dev`, poi apri http://127.0.0.1:5173
   Le chiamate a `/api` passano da un proxy di Vite verso il backend: stessa origine, niente CORS.

## Comandi
- `npm test`: test con Vitest e dati inventati.
- `npm run build`: controllo dei tipi e build in `dist/`.

## Sicurezza
Nessun segreto: la UI non conosce la chiave di Hevy, parla solo con il backend locale. Non esporla in rete prima dell'ADR su login e HTTPS.