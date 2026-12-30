# ADR 0032: Ghisa segue template-app

Stato: accettata da Alessio il 2026-12-30. Supera ADR 0013 (frontend separato) e la scelta «Ghisa resta com'è» del
workspace ADR 0005. Issue #159.

## Decisione
- Un solo repository: l'interfaccia è in `web/`, con la sua cronologia. `app-ghisa-ui` resta fermo, da archiviare
  quando lo dice Alessio.
- Login con registrazione aperta: l'account nasce al primo accesso con Google. Claude e la chiave Hevy restano
  dell'amministratore (ADR 0021).
- Controlli del template: Spotless, tipi da OpenAPI, Biome, copertura del web, gitleaks, `deploy.sh`.

## Conseguenze
Con dati su salute, cibo e corpo di altre persone servono informativa privacy e cancellazione dell'account, prima di
esporre l'app. Finché il client Google è «In test», entrano solo gli utenti di prova elencati su Google.
