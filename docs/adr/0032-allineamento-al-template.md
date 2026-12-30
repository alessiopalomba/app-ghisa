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

## Addendum (2026-12-30): controlli portati
- `deploy.sh` del template **non** adottato: avvia un suo Postgres, mentre il database di Ghisa è quello di `platform-infra`.
- Nuove dipendenze, come nel template: springdoc 3.2.0 (solo `/v3/api-docs`, senza interfaccia), Spotless, Biome, `openapi-typescript`. TypeScript passa da 7 a ~5.9.
- Biome: cinque regole spente, con il motivo in `web/biome.jsonc`.
- Copertura del web: righe 90%, rami 84% (misurati 84,5%; il template chiede 85%).
