# ADR 0016 - Ghisa: un'app indipendente da Hevy, con Claude Code e catalogo esercizi

Stato: Accettata (2026-12-23, scelte di Alessio sulle quattro domande sotto)
Data: 2026-12-23
Supera in parte: ADR 0003 (Hevy come unica fonte), ADR 0013 (nessun cambio per il frontend separato).

## Contesto
Alessio vuole che l'app diventi autonoma e un giorno sostituisca Hevy, non restarne un'appendice. Chiede anche: parlare con Claude Code da dentro l'app, con sempre il contesto e l'accesso ai suoi dati; farsi aiutare a creare schede nuove in base all'andamento; all'ingresso, un riepilogo di "a che punto sono, cosa migliorare e come"; un visualizzatore degli esercizi.
Fatti verificati il 2026-12-23: l'API di Hevy dà per ogni template di esercizio solo `title`, `type`, muscoli, `equipment`, `is_custom` e `thumbnail_url` (una miniatura, GET reale). `yuhonas/free-exercise-db` su GitHub ha licenza Unlicense (letta con `gh api`), ultimo push 2026-12-20; qualità, copertura e nomi in italiano non controllati.

## Decisioni (Alessio, 2026-12-23)
1. **Nome: Ghisa.** Repository `app-ghisa` (backend) e `app-ghisa-ui` (frontend), package `io.github.alessiopalomba.ghisa`. La rinomina si fa in PR dedicate subito dopo questa ADR, una per repository (come per l'ADR 0004 del workspace). Restano come sono i nomi legati a Hevy (`controller/hevy`, `HEVY_API_KEY`, workflow `Hevy sync`), perché descrivono la fonte. Il progetto SonarQube Cloud lo rinomina Alessio (serve il suo accesso). Marchio e domini: non verificati.
2. **Claude Code locale.** Il backend lancia `claude -p` sul PC di Alessio, in modo non interattivo, con il suo abbonamento: nessuna chiave API da custodire. Sul server di casa servirà Claude Code installato e con login fatto. Non ho verificato che i termini d'uso consentano di lanciarlo da un'app propria: da controllare prima del codice.
3. **Scrittura su Hevy: in parallelo, come ponte.** Le fette 4-6 dell'ADR 0015 restano valide, con le stesse salvaguardie, finché Alessio registra ancora gli allenamenti su Hevy. Si rivedono quando l'app registrerà gli allenamenti da sola.
4. **Catalogo esercizi: free-exercise-db**, copiato nel nostro database (tabella nuova, migrazione V4), così il visualizzatore funziona anche senza Hevy. Collegamento ai template Hevy per titolo: copertura da verificare.

## Indipendenza da Hevy: principi
- Il database nostro è la fonte dei dati; Hevy è un adattatore di importazione. Nessun tipo né nome di campo di Hevy esce da `controller/hevy` (già così).
- Il modello delle schede e degli allenamenti sarà nostro, non uno specchio del JSON di Hevy. Per ora le metriche leggono ancora il JSON salvato di Hevy (ADR 0015, addendum 2): quando nascono schede e allenamenti nostri, si passa a tabelle normalizzate e questo si chiude con una ADR.
- Per sostituire davvero Hevy mancano due cose, fuori da questa ADR: registrare gli allenamenti dal telefono in palestra (un'app web installabile) e creare/modificare schede nel nostro database. Ognuna avrà la sua ADR.

## Claude Code nell'app: salvaguardie (scelte di Claude, da rivedere)
- Il backend avvia il processo con una lista di argomenti (mai una stringa passata a una shell); il testo di Alessio va sullo standard input, mai negli argomenti.
- Strumenti concessi a Claude: solo lettura, limitati a una cartella dedicata con i dati di contesto; niente Bash, scrittura o modifica di file, niente rete. Le opzioni esatte della riga di comando vanno verificate sulla documentazione ufficiale prima di scrivere il codice.
- Contesto: a ogni richiesta il backend scrive nella cartella dedicata un riepilogo delle metriche (file JSON e un testo che spiega i dati), calcolato dalle stesse API di lettura. Nessuna dipendenza nuova (niente server MCP per ora).
- Limiti: un solo processo alla volta, tempo massimo, dimensione massima della risposta; funzione spenta se il backend non ascolta solo su `127.0.0.1`.
- Claude non scrive mai nel nostro database né su Hevy. Una scheda proposta arriva come dati strutturati validati, mostrata in anteprima, e si salva solo dopo conferma esplicita di Alessio. I titoli e le note presi da Hevy possono contenere istruzioni ostili (prompt injection): senza strumenti di scrittura il danno si limita al testo della risposta.
- Nei log, mai il contenuto delle conversazioni né dati personali oltre al necessario.

## "A che punto sono" all'ingresso
- Calcolato dall'app con regole fisse e testate, non da Claude: esercizi senza progressi nelle ultime sedute, equilibrio tra gruppi muscolari, frequenza rispetto al piano delle schede, volume della settimana rispetto alle precedenti. Le soglie sono ipotesi di Claude da concordare con Alessio sui dati reali (oggi solo 5 workout: poche cose sono significative).
- Il "come migliorare" in dettaglio lo spiega Claude nella chat, con gli stessi dati.

## Ordine proposto
A. Rinomina in Ghisa. B. Riepilogo d'ingresso con regole fisse. C. Catalogo e visualizzatore esercizi. D. Chat con Claude Code (dopo la verifica dei termini e delle opzioni). E. Schede nuove proposte da Claude, con anteprima e salvataggio nel nostro modello (ADR dedicata). F. Registrazione degli allenamenti da telefono (ADR dedicata). G. Fette 4-6 dell'ADR 0015, se ancora servono.

## Conseguenze
- Tre ADR future già previste: modello delle schede e degli allenamenti nostri, registrazione da telefono, integrazione completa del catalogo.
- Il lavoro di scrittura su Hevy è un ponte che potrebbe non servire mai: per questo viene dopo B-E.
- Rischio di licenza: le immagini del catalogo hanno la licenza del repository (Unlicense), ma andrà controllato file per file prima di copiarle.