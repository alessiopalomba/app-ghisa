import { ChevronLeft } from 'lucide-react'
import { PageTitle, Panel } from './ui'

/** What Ghisa keeps, in plain words and only what the code does. Readable without a session. Change it with the code. */
export function PrivacyPage() {
  // A full page load brought us here: the way back is a plain link to where it started.
  const from = new URL(document.referrer || '/', window.location.origin)
  return (
    <main className="main privacy">
      <a className="link back-link" href={from.origin === window.location.origin ? from.pathname : '/'}>
        <ChevronLeft size={18} aria-hidden="true" />
        Indietro
      </a>
      <PageTitle title="Privacy" subtitle="Quali dati tiene Ghisa, dove stanno e come cancellarli" />
      <Panel title="Cosa arriva da Google">
        <p>
          Quando accedi, Google ci dice il tuo indirizzo email, se è verificato, e un codice che identifica il tuo
          account. Ghisa non vede la tua password e non chiede accesso a posta, calendario, contatti o file.
        </p>
      </Panel>
      <Panel title="Cosa salva Ghisa">
        <ul>
          <li>L&apos;account: email, codice di Google, ruolo, data di creazione e dell&apos;ultimo accesso.</li>
          <li>
            Quello che inserisci tu: allenamenti, schede, piano a fasi, programma settimanale, routine del mattino (gli
            esercizi e i giorni in cui l&apos;hai fatta), ora della sveglia e orari dei pasti, corse, cibo e obiettivi,
            integratori, come stai al mattino (sonno, energia, dolori muscolari e una nota), profilo (anno di nascita,
            sesso, altezza, note sulla salute, giorni e ora in cui ti alleni, allergie, cucina, spesa e gusti a tavola)
            infortuni e il peso scritto a mano. Sono anche dati sulla tua salute: scrivi solo quello che vuoi.
          </li>
        </ul>
      </Panel>
      <Panel title="Salute di Apple">
        <p>
          È spento finché non crei la chiave in Profilo. Poi un comando rapido del tuo iPhone può mandare a Ghisa peso e
          minuti di sonno, e leggere i tuoi allenamenti finiti e il peso. Della chiave Ghisa tiene solo
          un&apos;impronta; puoi revocarla quando vuoi. Per l&apos;amministratore, peso e sonno arrivano anche al coach.
        </p>
      </Panel>
      <Panel title="Dove stanno">
        <p>
          In un database sul computer di chi gestisce questa installazione di Ghisa. L&apos;amministratore ha accesso a
          quel computer, quindi tecnicamente può leggere i dati. Gli altri utenti non vedono i tuoi.
        </p>
        <p>
          Nel browser del telefono restano copie per usare l&apos;app senza rete: allenamento in corso, allenamenti da
          inviare, schede, infortuni (per l&apos;avviso in allenamento), check del mattino, bozze e il riepilogo
          dell&apos;ultimo allenamento. Uscendo dall&apos;account le tue vengono cancellate; su un telefono condiviso
          gli allenamenti e i check non ancora inviati di un altro account restano.
        </p>
        <p>
          Ghisa usa due cookie tecnici: uno per tenerti dentro (la sessione, al massimo 14 giorni senza usarla) e uno
          che protegge le modifiche. Nessuna pubblicità e nessuna statistica.
        </p>
      </Panel>
      <Panel title="Claude e Hevy">
        <p>
          Il coach (Claude, di Anthropic) e la sincronizzazione con Hevy funzionano solo per l&apos;account
          dell&apos;amministratore. Nell&apos;intervista iniziale, se l&apos;amministratore tocca «Chiedi al coach», le
          risposte date fino a quel momento, anche nelle schermate precedenti (pure su fastidi e allergie), vanno a
          Claude prima di «Conferma» e senza essere salvate, insieme a ciò che il coach ha già: profilo, cose da
          ricordare, infortuni, piano a fasi, settimana, orari di sveglia e pasti, gli ultimi check del mattino (nota
          compresa), peso e ore di sonno. Le stesse cose accompagnano le altre richieste al coach, che secondo la
          domanda ricevono anche schede, allenamenti, esercizi con i massimali stimati, segnalazioni dell&apos;app,
          cibo, integratori e misure del corpo. I dati degli altri account non vengono mai inviati né a Claude né a
          Hevy. L&apos;elenco degli esercizi è quello di Ghisa (testi di MoveKit, https://movekit.com, adattati, con
          licenza CC BY 4.0), più quello di Hevy se l&apos;amministratore lo ha importato.
        </p>
      </Panel>
      <Panel title="Scaricare i tuoi dati o ricominciare">
        <p>
          In Profilo, «Ricomincia da zero» cancella tutti i tuoi dati e tiene l&apos;account e l&apos;accesso. Da lì,
          prima, puoi scaricare un file con tutti i tuoi dati.
        </p>
      </Panel>
      <Panel title="Come cancellare tutto">
        <p>
          Vai in Profilo e scegli «Elimina l&apos;account»: spariscono l&apos;account e tutti i tuoi dati dal database,
          e non si possono recuperare. Eventuali copie di sicurezza del database fatte da chi gestisce il computer non
          vengono toccate. Sugli altri dispositivi da cui eri entrato, cancella anche i dati del sito dalle impostazioni
          del browser.
        </p>
      </Panel>
    </main>
  )
}
