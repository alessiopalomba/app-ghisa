# ADR 0021 - Login con Google, utenti su invito e accesso dall'esterno con Tailscale

Stato: Accettata (2026-12-24) da Alessio, che in chat ha scelto: accesso dall'esterno con Tailscale, login con Google, per ora solo lui ma con la struttura multi-utente.

## Contesto

Oggi l'app non ha login: il backend accetta solo richieste con `Host` locale (`LocalHostFilter`, ADR 0015) ed è legato a `127.0.0.1`. Alessio vuole provarla dal cellulare, un domani su un vecchio PC fatto server, e poter avere più utenti. Un reverse proxy locale (Tailscale, un tunnel) fa arrivare le richieste da `127.0.0.1`: da quel momento "è locale" non vuol più dire "è mio", quindi il login non è più facoltativo. I dati sono sanitari (infortuni, misure) e il backend può scrivere su Hevy e lanciare Claude con l'abbonamento di Alessio.

## Decisione

1. **Login con Google (OpenID Connect), solo su invito.** Spring Security con `oauth2Login`. Nessuna password nostra. Entra solo chi ha un'email **verificata da Google** presente nella tabella `app_user`; un account Google sconosciuto è rifiutato dopo l'accesso a Google. Non esiste registrazione libera.
2. **Tabella `app_user`** (migrazione V7): `id`, `email` (minuscola, unica), `role` (`ADMIN` o `USER`), `google_sub` (l'identificativo stabile di Google, scritto al primo accesso: se poi non coincide l'accesso è rifiutato, così un cambio di proprietà dell'email non basta), date. L'utente amministratore è creato all'avvio da `GHISA_ADMIN_EMAIL` con `id = ghisa.user-id`, così i dati già salvati restano suoi.
3. **Sessione sul server con cookie** `HttpOnly`, `Secure`, `SameSite=Lax`, scadenza 14 giorni. Il frontend e il backend restano sulla stessa origine (il proxy di Vite inoltra `/api`), quindi niente CORS. **Protezione CSRF attiva** con cookie `XSRF-TOKEN` letto dal frontend e rimandato nell'intestazione `X-XSRF-TOKEN` su ogni POST e PUT. Le chiamate senza accesso ricevono `401` (mai un reindirizzamento), il frontend mostra la schermata di accesso.
4. **Percorsi.** Tutto `/api` richiede l'accesso, tranne `GET /actuator/health` (per i controlli di Docker). L'inizio del login è `/api/auth/google` e il ritorno `/api/auth/callback/google`, così il proxy inoltra solo `/api`. `GET /api/me` dice chi è entrato; `POST /api/logout` esce.
5. **Modalità senza login (`ghisa.security.login=false`), solo per sviluppare in locale.** Il predefinito è `true`: senza `GOOGLE_CLIENT_ID` e `GOOGLE_CLIENT_SECRET` l'app **non parte** (fallisce chiusa). Con il login spento un filtro rifiuta ogni richiesta con intestazioni `Forwarded` o `X-Forwarded-*` o che non arrivi da un indirizzo locale, così un proxy dimenticato davanti non espone l'app senza difese.
6. **`LocalHostFilter` resta** (difesa dal DNS rebinding); gli host consentiti si estendono con `GHISA_ALLOWED_HOSTS` (il nome `.ts.net` della macchina).
7. **Accesso dall'esterno: Tailscale Serve**, non Funnel. L'indirizzo `https://<macchina>.<rete>.ts.net` esiste solo per i dispositivi della rete privata di Alessio. Mai porte aperte sul router. Il server di sviluppo di Vite accetta l'host `.ts.net`.
8. **Segreti.** `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` e `GHISA_ADMIN_EMAIL` stanno solo nel `.env` locale (ignorato da Git) o nell'ambiente. Li imposta Alessio, non Claude.
9. **Fetta 2 (non in questa decisione di codice):** oggi ogni servizio usa `ghisa.user-id`, l'unico utente. Per separare davvero i dati, ogni servizio prenderà l'utente dal login. Finché non è fatta, **nella tabella c'è solo l'amministratore**: aggiungere un secondo utente prima della fetta 2 gli mostrerebbe i dati di Alessio.
10. **Claude e Hevy restano solo dell'amministratore.** La chiave Hevy e l'abbonamento Claude Code sono di Alessio: gli altri utenti, quando ci saranno, non li usano finché Alessio non decide come (e i termini d'uso di Claude per questo caso non sono stati verificati).

## Conseguenze

- Aggiungere un utente = una riga in `app_user` (a mano o da una futura pagina dell'amministratore).
- Nuove dipendenze: `spring-boot-starter-security`, `spring-boot-starter-oauth2-client` (versioni dal BOM di Spring Boot) e, per i test, `spring-security-test`.
- Alessio deve creare un client OAuth in Google Cloud (tipo «Applicazione web», schermata di consenso «Esterno» in modalità test con la propria email come utente di prova) e installare Tailscale su PC e cellulare. Le istruzioni sono in `docs/accesso-dal-cellulare.md`.
- Non verificato oggi: il login con un vero account Google (servono le credenziali di Alessio), il comportamento di Tailscale Serve con questo server, i limiti del piano gratuito di Tailscale e dello stato «test» di Google. I test automatici simulano l'accesso con OpenID Connect.
- Possibile fastidio, non verificato: con l'app Google in stato «test» Google potrebbe chiedere di rientrare dopo qualche giorno. Il login qui dura quanto la sessione del server (14 giorni).

## Addendum - fetta 2 (2026-12-24): dati per utente

- `CurrentUser` (pacchetto `security`) dice di chi sono i dati di una chiamata. In una richiesta con il login acceso è la persona entrata (il suo id sta nel principal, `GhisaOidcUser`); senza una persona nota la richiesta è **rifiutata**, mai servita con i dati di un altro. Fuori da una richiesta (la sync pianificata) e con il login spento (sviluppo) è il proprietario, `ghisa.user-id`.
- Passano a `CurrentUser` i servizi dei dati dell'utente: infortuni, piano, dati salvati letti dalle metriche e il registro delle scritture su Hevy.
- La sync (`HevySyncService`, `HevyResourceSyncService`) resta sul proprietario: la chiave Hevy è sua.
- Solo l'amministratore può avviare ciò che usa la chiave Hevy o Claude: `POST /api/sync`, `/api/routines`, `/api/routine-programs`, `/api/chat`, `/api/injuries/*/advice`, `/api/routine-proposals`, `/api/program-proposals`, `/api/plan-proposals` e `PUT /api/routines/*`. Gli altri ricevono 403. Con il login spento queste regole non si applicano (solo sviluppo locale).
- Non fatto: l'interfaccia non nasconde ancora i pulsanti riservati all'amministratore a un utente ordinario (riceverebbe 403); le tabelle `hevy_*` di un secondo utente restano vuote finché non c'è un modo per dargli i suoi dati.

## Addendum - registrazione aperta e cancellazione dell'account (2026-12-30, ADR 0032, issue #159)

Deciso da Alessio; supera il punto 1 («solo su invito») e la nota del punto 9.
- `GHISA_SIGNUP_OPEN` (predefinito `true`): chi ha un'email verificata da Google ed è sconosciuto diventa un nuovo `app_user` con ruolo `USER`. `false`: comportamento di prima. Amministratore e legame con `google_sub` invariati; un `google_sub` già noto con un'altra email non crea un secondo account.
- Finché il client Google è «In test», entrano comunque solo gli utenti di prova elencati su Google.
- `DELETE /api/account`: cancella in una transazione tutte le righe dell'utente e la riga `app_user`, poi chiude la sessione. L'amministratore è rifiutato. Le altre sessioni dello stesso utente vengono chiuse alla richiesta successiva, e la cancellazione aspetta le richieste in corso (blocco in memoria: vale con un solo backend). Una tabella nuova con `user_id` fa fallire `AccountDeletionTests` finché non è in `UserDataRepository`.
- Esercizi: chi non ha modelli propri vede quelli sincronizzati dall'amministratore, esclusi i personalizzati (`is_custom`).
- Una richiesta anonima non crea sessioni; Google chiede sempre quale account usare.
- Tetti contro l'abuso: `GHISA_MAX_USERS` (50; l'amministratore entra sempre), righe per utente ordinario (`LimitProperties`), corpo delle richieste 1 MB (backend e nginx). La sessione di un accesso non completato scade in 10 minuti.
- Se `GHISA_ADMIN_EMAIL` è di un account ordinario l'app non parte: promuoverlo non gli darebbe i dati dell'amministratore.
- L'interfaccia non mostra a un utente ordinario ciò che usa Claude o Hevy; pagina `/privacy` senza accesso. Il testo della pagina non è un parere legale.
