# ADR 0033: programma settimanale, routine del mattino e corsa

- Stato: Accettata dal PM (2026-12-30)
- Perché può accettarla il PM: allenamento del giorno e uso senza rete sono nei punti 1 e 2 di `docs/visione.md`; la corsa non è nominata nella visione ma l'ha chiesta il proprietario (2026-12-30). Non costa nulla, non manda dati a servizi nuovi, non scrive su Hevy e funziona senza Hevy.

## Contesto
Il proprietario vuole dire a Ghisa cosa fare in ogni giorno e ora (scheda, corsa, routine del mattino, riposo), registrare la corsa e la routine del mattino, e decidere cosa succede quando una sessione salta.

## Opzioni
1. Tabelle nuove piccole (V19) e un'agenda calcolata dai dati a ogni richiesta.
2. La routine del mattino come scheda e le corse come allenamenti: scartata, falserebbe volume, frequenza e obiettivo settimanale della forza.
3. Un job notturno che scrive le sessioni di ogni giorno e le sposta: scartata, si rompe se il server è spento e va ricostruito a ogni cambio.

## Decisione
Opzione 1.

### Dati (tutti con `user_id`, in `UserDataRepository`)
| Tabella | Cosa |
|---|---|
| `weekly_session` | una versione di una sessione: giorno (1-7, vuoto = tutti), ora di parete, tipo, scheda o tipo/durata/distanza della corsa, note; valida da `valid_from` a `valid_until` escluso |
| `session_choice` | cosa dice la persona di una sessione in un giorno: «Salto», recupero sì/no e in che giorno |
| `morning_exercise` | gli esercizi della routine del mattino: nome libero, serie, ripetizioni oppure secondi |
| `morning_done` | i giorni in cui è stata fatta |
| `run` | le corse scritte a mano: giorno, tipo, durata e/o distanza, sforzo 1-10, note (il passo si calcola) |

- Gli orari sono ore di parete, senza fuso: «le 7» restano le 7 anche col cambio dell'ora. «Oggi» è il giorno del dispositivo, che manda il suo fuso (`?zone=`).
- Cambiare il programma chiude le versioni vecchie alla data di oggi: il passato non viene riscritto.
- Tetti: 50 sessioni in vigore, 30 esercizi del mattino; per utente 2000 versioni, 5000 scelte, 5000 mattine, 5000 corse.

### Sessioni saltate
- «Saltata» = il giorno è passato senza registrazione, oppure la persona ha toccato «Salto» (annullabile). Si calcola dai dati, senza job.
- **Corsa e routine del mattino** non si spostano mai: restano «saltata» in calendario, agenda e contesto del coach.
- **Forza** è una sequenza: l'ordine delle schede nella settimana. Un puntatore avanza solo quando una scheda della sequenza viene fatta, in qualsiasi giorno e ora. Una scheda non fatta resta la prossima e le altre scalano: nessuna si perde, mai due nello stesso posto.
- Una scheda fatta fuori turno non viene riproposta quando arriva il suo turno. Gli allenamenti che non hanno una scheda della sequenza (liberi, o senza `routine_id`) non contano.
- Una scheda importata da Hevy e l'originale sono la stessa scheda.
- Cambiando il programma, resta prossima la scheda che lo era; se non c'è più, quella che la seguiva; di una scheda ripetuta (A, B, A, C) resta la stessa ripetizione (le schede fatte in anticipo non si ricordano: al più una si ripete, nessuna si perde).
- Chi inizia a metà settimana parte dalla prima scheda della sequenza (quella del primo giorno di forza della settimana), non da quella del posto in cui si trova (scelta del PM).
- Una scheda eliminata esce dalla rotazione (i posti di forza restano e li prendono le altre); il giorno in cui era stata fatta resta «fatta». La cancellazione avvisa se la scheda è in programma.
- Se la scheda da recuperare viene fatta comunque, anche in anticipo, il recupero sparisce e non ne nasce uno per la scheda successiva.

### Recupero: decide la persona
- Dopo un salto di forza (o subito, se segnato a mano) «Oggi» chiede «Riesci a recuperare martedì?». Il giorno proposto è il primo, da oggi in poi, dopo quello saltato e prima del prossimo giorno di forza, senza forza né riposo in programma. Se non c'è, non si chiede e scala.
- **Sì**: la scheda va sul giorno scelto e il resto non si sposta. **No**: tutte scalano. Finché non risponde il piano mostra lo slittamento e la domanda resta. La risposta si può cambiare finché c'è un giorno proponibile.
- Se anche il recupero salta, si scala senza altre domande.

### Senza rete
Corse e mattine non si registrano nel futuro. Corsa e «fatta» della routine del mattino passano dalla stessa coda degli allenamenti (`PUT` ripetibili). Programma, agenda, routine e corse hanno una copia sul telefono. «Salto», recupero e modifiche richiedono la rete. La copia dell'agenda è quella dell'ultima apertura: senza rete gli slittamenti dei giorni successivi non si ricalcolano.

## Conseguenze
- L'agenda ripercorre i giorni dall'inizio del programma a ogni richiesta: per anni di uso sono poche migliaia di passi.
- Gli esercizi del mattino sono testo libero, non collegati al catalogo né alle metriche, e non hanno un conto alla rovescia.
- Niente GPS e niente notifiche per orario (lavoro a parte).
