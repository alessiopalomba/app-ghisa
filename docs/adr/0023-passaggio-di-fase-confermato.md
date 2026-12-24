# ADR 0023 - Passaggio di fase confermato dall'utente

Stato: Accettata (2026-12-24, decisa da Alessio in chat)

## Contesto
Con un piano attivo, ciò che Alessio vede in «Schede» deve essere solo ciò che sta seguendo in quel periodo. Quando le settimane di una fase finiscono, l'app non deve passare alla successiva da sola: chiede, e archivia le schede della fase vecchia solo dopo il sì. Alessio deve poter passare oltre anche per conto suo, prima o dopo la data. Prima le fasi cambiavano da sole solo con le date (ADR 0020), senza possibilità di ritardare o anticipare.

## Opzioni
1. Date calcolate come prima, più un giorno di chiusura per fase (`plan_phase.closed_on`): scelta.
2. Salvare le date di ogni fase: più flessibile, ma ogni modifica deve aggiornare tutte le altre.
3. Passare di fase solo cambiando le settimane: non permette di anticipare di pochi giorni.

## Decisione
- Una fase con `closed_on` vuoto è quella seguita, anche se le sue settimane sono finite: in quel caso lo stato è `DUE` («finita secondo le date, da confermare»). Le successive sono `UPCOMING` e partono il giorno dopo la fine della precedente; se la fase è `DUE` il giorno dopo oggi.
- «Passa alla fase successiva» (`POST /api/plans/{id}/advance`, solo amministratore perché usa Hevy): archivia le schede della fase (copia in Ghisa, spostamento nella cartella «Archivio» di Hevy, come ADR 0020) e solo se tutte sono spostate, o non esistono più su Hevy, chiude la fase con `closed_on` = oggi. La successiva parte domani. Se qualcosa fallisce non si chiude niente e il pulsante si può ripremere. Chiudere l'ultima fase conclude il piano.
- Le date delle fasi dopo quella chiusa scorrono: ognuna tiene le sue settimane.
- In «Oggi» un riquadro avvisa quando una fase è `DUE`, con «Passa alla successiva» e «Non ancora»; finché non risponde non si archivia niente. «Non ancora» non sposta date: la fase resta quella seguita.
- «Schede» mostra le schede della fase seguita e quelle che non appartengono a nessuna fase; le schede di fasi future sono nascoste e quelle archiviate stanno nell'Archivio.

## Conseguenze
- Nuova colonna `plan_phase.closed_on` (V10) e nuovo stato `DUE`. I piani già salvati non cambiano: la prima fase senza chiusura diventa `DUE` se le sue date sono passate.
- Il passaggio fa scritture su Hevy: valgono tutte le salvaguardie (scrittura accesa, audit, un invio alla volta, niente cancellazioni). Non provato su Hevy reale.
- Il piano non si può accorciare o allungare di giorni a mano: si passa oltre quando si è pronti, ed è il passaggio a fissare le date.
