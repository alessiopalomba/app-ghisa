# Ghisa e Salute di Apple con i Comandi rapidi

Questa guida non è ancora stata provata su un iPhone vero: i nomi delle azioni nell'app Comandi possono essere un po' diversi. Se un passo non torna, dillo a chi gestisce Ghisa.

## Prima di cominciare

- L'iPhone deve arrivare a Ghisa: Tailscale acceso e lo stesso indirizzo che usi per aprire l'app.
- In Ghisa apri Profilo, «Salute di Apple», tocca «Crea la chiave» e copiala. Si vede una volta sola. Chi ha la chiave può leggere i tuoi allenamenti e scrivere peso e sonno: non mandarla a nessuno.
- Nello stesso riquadro c'è l'indirizzo da usare nei comandi. Finisce con /api/health-sync.

## Comando 1: manda peso e sonno a Ghisa

Nell'app Comandi tocca il più, chiama il comando «Ghisa invia» e aggiungi queste azioni in ordine.

1. «Data» (data attuale), poi «Formatta data» con formato personalizzato yyyy-MM-dd. Poi «Imposta variabile» e chiamala Oggi.
2. «Trova campioni di salute»: tipo Peso, ordina per data di inizio, dal più recente, limite 1, data di inizio negli ultimi 1 giorni. Poi «Imposta variabile» Peso.
3. «Trova campioni di salute»: tipo Sonno, data di inizio nell'ultimo 1 giorno, e scegli solo i valori di quando dormi (non «A letto» e non «Sveglio»).
4. «Ripeti con ogni» sul risultato. Dentro il ciclo: «Ottieni tempo tra le date» (dalla data di inizio alla data di fine dell'elemento ripetuto, in minuti), poi «Aggiungi a variabile» Minuti.
5. Dopo il ciclo: «Calcola statistiche», Somma, sulla variabile Minuti.
6. «Ottieni contenuti dell'URL». Indirizzo: quello del riquadro. Metodo: POST. Intestazioni: Authorization con valore Bearer, uno spazio e la tua chiave. Corpo: JSON.
7. Nel corpo JSON aggiungi il campo days di tipo Elenco, con dentro un Dizionario con tre campi di tipo Testo: date (variabile Oggi), weightKg (variabile Peso, valore), sleepMinutes (il risultato della somma).
8. «Mostra risultato», per vedere la risposta. Se va bene leggi saved 1.

Note utili.

- Il peso può avere la virgola (72,5). Un campo vuoto o zero vuol dire «niente dato» e non cancella quello che c'è già.
- La data è il giorno in cui ti sei svegliato. Il sonno è in minuti, da 1 a 1440.
- Se due app registrano il sonno insieme, i minuti possono risultare doppi: in Salute scegli una sola fonte.

## Comando 2: porta gli allenamenti in Salute

Crea il comando «Ghisa ricevi». Va eseguito una volta al giorno: se lo lanci due volte, in Salute trovi due copie.

1. «Data», «Formatta data» con formato yyyy-MM-dd.
2. «Testo»: l'indirizzo del riquadro seguito da ?since= e dalla data formattata.
3. «Ottieni contenuti dell'URL» su quel testo. Metodo: GET. Intestazioni: la stessa Authorization del comando 1.
4. «Ottieni valore del dizionario»: chiave workouts.
5. «Ripeti con ogni» sul risultato. Dentro: «Ottieni valore del dizionario» start ed end, «Ottieni date dall'input» per ciascuno, «Ottieni tempo tra le date» in minuti.
6. Sempre nel ciclo: «Registra allenamento», tipo Allenamento di forza tradizionale, data di inizio quella letta da start, durata i minuti calcolati.
7. Se vuoi anche il peso registrato in Ghisa da altre parti: «Ottieni valore del dizionario» weights dal risultato del punto 3, «Ripeti con ogni», e «Registra campione di salute» di tipo Peso con weightKg e date. Il peso che hai mandato tu dal telefono non torna indietro.

## Farli partire da soli

1. In Comandi apri la scheda Automazione e crea un'automazione «Ora del giorno».
2. Per «Ghisa invia» scegli la mattina, dopo la sveglia. Per «Ghisa ricevi» la sera, per esempio alle 23.
3. Scegli «Esegui immediatamente».
4. La prima volta esegui i comandi a mano e consenti l'accesso a Salute e alla rete quando l'iPhone lo chiede.

## Per togliere l'accesso

In Profilo, «Salute di Apple», tocca «Revoca la chiave»: i comandi smettono subito di funzionare. Si revoca anche se cancelli i tuoi dati o l'account. I dati di peso e sonno già arrivati restano finché non cancelli i dati.
