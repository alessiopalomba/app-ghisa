# ADR 0027: rilascio in produzione con un tag

Stato: accettata (2026-12-29, decisa da Alessio)

## Contesto
`pit` completo dura ormai circa 25 minuti e rallentava ogni PR.

## Opzioni
1. Gitflow (`develop`, `release`, `main`, `feature/*`).
2. Un solo ramo stabile `main`; controlli veloci sulle PR e controlli profondi su un tag `v*`.

## Decisione
Opzione 2. Il progetto non ha un ambiente di preproduzione e ci lavora una persona sola. Sulle PR `pit` analizza le classi cambiate (ADR 0011, addendum). Un tag `v*` su un commit di `main` avvia `release.yml`: test e coverage, `pit` completo, poi la release di GitHub.

## Conseguenze
- Un calo di mutation score su classi non toccate si vede al rilascio o nel giro del lunedì.
- La sync pianificata (`hevy-sync.yml`) continua a girare da `main`, non dal tag.
- Se nascerà una preproduzione si potrà aggiungere `develop`.

## Addendum (2026-12-29)
Il rilascio non esegue più PIT: fa test e coverage, poi crea la release (ADR 0011, ultimo addendum).
