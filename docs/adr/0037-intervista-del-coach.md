# ADR 0037: intervista del coach all'inizio

- Stato: Accettata dal PM (2026-12-31)
- Perché può accettarla il PM: resta dentro la visione (preferenze e allergie sono nel percorso, punto 3), usa solo dati facoltativi dell'utente stesso, esportabili e cancellabili, non costa nulla e non manda dati a servizi nuovi: vanno a Claude solo per l'amministratore, come il resto del profilo.

## Contesto
La procedura guidata (ADR 0034) chiede le cose con moduli separati. La fase B (issue #186, piano in #183 e #175) vuole che l'app cominci con il coach che si presenta e chiede.

## Opzioni
1. Un'intervista a schermate, con le risposte tenute sul telefono e una sola conferma.
2. Salvare a ogni schermata con le API esistenti: scartata, restano dati a metà che l'utente non ha confermato.
3. Bozza sul server: scartata, sarebbe già un salvataggio prima del sì.

## Decisione
Opzione 1.
- `/guida/coach` è il primo passo della guida e sostituisce il passo «Infortuni». Domande: obiettivo; giorni e ora; durata, attrezzatura ed esercizi preferiti; fastidi; allergie; cucina e spesa; gusti. Ognuna si salta.
- I suggerimenti sono regole fisse (tre giorni è il caso normale, la corsa non conta). Per la salute non si suggerisce niente.
- `POST /api/interview` con il profilo intero e al più un infortunio, in una transazione. Per ogni zona c'è un solo infortunio aperto: se esiste già si aggiorna (tipo, muscoli, data più vecchia) e le note si aggiungono in coda, senza cancellare niente. Le conferme di uno stesso utente passano una alla volta (lock di Postgres).
- Il gesto «indietro» torna alla domanda precedente (una voce di cronologia per schermata). «Conosciamoci» risulta fatto dopo una conferma: lo ricorda il telefono.
- V23: `athlete_profile` con giorni di allenamento (1 = lunedì), ora abituale, allergie, cucina, spesa, gusti. Scelte e testo libero finiscono in una riga di testo.
- Bozza in `ghisa.draft.interview`, cancellata con uscita, azzeramento e dopo la conferma.
- Nessuna chiamata a Claude in questa fetta.

## Conseguenze
- `days_per_week` e i giorni scelti sono due dati: l'intervista e il profilo li scrivono insieme, «Cambia anche questo» tocca solo il numero.
- Il programma della settimana non viene modificato dall'intervista.
- Un client vecchio che salva il profilo con `PUT /api/profile` svuota i campi nuovi.
- Tornando a un'immagine precedente dopo V23 le colonne restano inutilizzate.
