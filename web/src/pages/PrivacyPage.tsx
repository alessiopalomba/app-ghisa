import { ChevronLeft } from 'lucide-react'
import { PageTitle, Panel } from '../components/ui'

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
            integratori, profilo (anno di nascita, sesso, altezza, note sulla salute) e infortuni. Sono anche dati sulla
            tua salute: scrivi solo quello che vuoi.
          </li>
        </ul>
      </Panel>
      <Panel title="Dove stanno">
        <p>
          In un database sul computer di chi gestisce questa installazione di Ghisa. L&apos;amministratore ha accesso a
          quel computer, quindi tecnicamente può leggere i dati. Gli altri utenti non vedono i tuoi.
        </p>
        <p>
          Nel browser del telefono restano copie per usare l&apos;app senza rete: allenamento in corso, allenamenti da
          inviare, schede e bozze. Uscendo dall&apos;account le tue vengono cancellate; su un telefono condiviso gli
          allenamenti non ancora inviati di un altro account restano.
        </p>
        <p>
          Ghisa usa due cookie tecnici: uno per tenerti dentro (la sessione, al massimo 14 giorni senza usarla) e uno
          che protegge le modifiche. Nessuna pubblicità e nessuna statistica.
        </p>
      </Panel>
      <Panel title="Claude e Hevy">
        <p>
          Il coach Claude e la sincronizzazione con Hevy funzionano solo per l&apos;account dell&apos;amministratore. I
          dati degli altri utenti non vengono inviati né a Claude né a Hevy. L&apos;elenco degli esercizi che vedi viene
          dal catalogo di Hevy scaricato dall&apos;amministratore.
        </p>
        <p>
          All&apos;amministratore il coach propone cosa mangiare attorno agli orari dei pasti: quando apre l&apos;app in
          quel momento (o solo quando lo chiede), a Claude vanno allergie e intolleranze, cibi da evitare, tempo per
          cucinare, calorie e macro che restano, i nomi di ciò che ha già mangiato oggi, allenamento e corsa del giorno
          e i nomi degli integratori non ancora presi. Allergie e preferenze sono anche nelle altre richieste al coach.
          Ghisa conserva le proposte: si scaricano e si cancellano con il resto dei dati.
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
