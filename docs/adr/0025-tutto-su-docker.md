# ADR 0025: Ghisa gira tutta su Docker

Stato: Accettata (2026-12-28) da Alessio, che in chat ha chiesto di far girare Ghisa completamente su Docker e ha scelto il token dell'abbonamento per Claude.

## Contesto

Il backend aveva già un'immagine (ADR 0015); il frontend girava col server di sviluppo di Vite e Claude Code solo sul PC. L'obiettivo è un solo comando, anche su un futuro PC di casa.

## Opzioni (per Claude nel contenitore)

1. Token dell'abbonamento (`claude setup-token`, variabile `CLAUDE_CODE_OAUTH_TOKEN`).
2. Chiave API Anthropic (`ANTHROPIC_API_KEY`), a consumo.
3. Docker senza Claude.

## Decisione

1. **Tre pezzi:** `backend` (con Claude Code dentro l'immagine, versione fissata, aggiornamenti spenti), `web` (frontend compilato, servito da nginx senza privilegi, che inoltra `/api` al backend) e il Postgres di `platform-infra`, raggiunto sulla rete `platform_default`. I dati restano nel volume di oggi: nessuna migrazione.
2. **Claude: opzione 1.** Il token lo genera e lo mette in `.env` solo Alessio. Non entra nell'immagine né nel repository.
3. **Porte solo su `127.0.0.1`**: 5173 (interfaccia, stessa di prima, così Tailscale e il login Google non cambiano) e 8080 (salute del backend). Dal telefono: Tailscale Serve (ADR 0021).

## Conseguenze

- I documenti di Anthropic (letti il 2026-12-28: `authentication`, `legal-and-compliance`) descrivono il token per script e CI, ma per prodotti e servizi indicano la chiave API e non dicono se un'app personale come questa rientri nell'uso permesso. Se serve certezza va chiesto ad Anthropic. Passare alla chiave API è una riga di `.env` (se presente, ha la precedenza sul token).
- Il token vale un anno: alla scadenza chat e proposte danno errore finché non se ne genera uno nuovo.
- Claude parte senza strumenti (ADR 0017); dal suo ambiente ora si tolgono anche `SPRING_DATASOURCE_PASSWORD` e `GOOGLE_CLIENT_SECRET`.
- La versione di Claude Code si aggiorna a mano (`CLAUDE_CODE_VERSION` nel `Dockerfile`); Dependabot non la vede. La CI scarica l'installatore ufficiale a ogni build dell'immagine.
- Per costruire `web` serve il repository `app-ghisa-ui` accanto a questo.
- La sync pianificata di GitHub Actions su Neon non cambia.
