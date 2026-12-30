# Accesso dal cellulare (ADR 0021)

Chiunque abbia un account Google verificato crea il proprio account al primo accesso (`GHISA_SIGNUP_OPEN`, predefinito `true`; con `false` entrano solo quelli già registrati). Claude e Hevy restano dell'amministratore. Imposta `GHISA_ADMIN_EMAIL` **prima** del primo accesso: con l'email di un account ordinario già creato l'app non parte. Al massimo `GHISA_MAX_USERS` account (50).

Come provare Ghisa dal telefono, senza aprire porte sul router. Due cose le fai tu: il client Google e Tailscale.

## 1. Client OAuth su Google (una volta)
1. Vai su Google Cloud Console, crea un progetto «Ghisa» (gratuito).
2. «API e servizi» → «Schermata di consenso OAuth»: tipo **Esterno**, stato **In test**, aggiungi la tua email tra gli **utenti di prova** (in questo stato Google fa entrare solo loro: per altre persone aggiungile lì). Basta l'ambito base (email, profilo).
3. «Credenziali» → «Crea credenziali» → «ID client OAuth» → tipo **Applicazione web**.
   - Origini JavaScript autorizzate: non servono.
   - URI di reindirizzamento autorizzati, uno per ogni indirizzo da cui entri:
     - `http://localhost:5173/api/auth/callback/google` (sul PC, in sviluppo)
     - `https://<nome-macchina>.<rete>.ts.net/api/auth/callback/google` (dal telefono)
4. Copia ID client e segreto nel file `.env` del backend (ignorato da Git). **Non incollarli in chat né in un file del repository.**

## 2. File `.env` del backend
```
GOOGLE_CLIENT_ID=...
GOOGLE_CLIENT_SECRET=...
GHISA_ADMIN_EMAIL=la-tua-email-google@gmail.com
GHISA_ALLOWED_HOSTS=127.0.0.1,localhost,[::1],<nome-macchina>.<rete>.ts.net
GHISA_PUBLIC_URL=https://<nome-macchina>.<rete>.ts.net
```
Senza `GOOGLE_CLIENT_ID` e `GOOGLE_CLIENT_SECRET` il backend **non parte** (è voluto). Solo per sviluppare sul PC senza login: `GHISA_LOGIN=false`; in quel caso il backend rifiuta qualunque richiesta che passi da un proxy.

## 3. Tailscale
1. Installa Tailscale sul PC e sul telefono, entra con lo stesso account.
2. Nelle impostazioni della rete («DNS») attiva **MagicDNS** e **HTTPS Certificates**.
3. Sul PC, con backend e frontend accesi (porta 5173): `tailscale serve --bg 5173`. Usa **serve**, non *funnel*: funnel apre l'app a internet.
4. L'indirizzo è `https://<nome-macchina>.<rete>.ts.net`; dal telefono (con Tailscale acceso) aprilo e premi «Accedi con Google».

Il frontend deve accettare quel nome: in `web/` imposta `GHISA_UI_HOST=<nome-macchina>.<rete>.ts.net` prima di `npm run dev`.

## Cosa non è stato verificato
Il login con un vero account Google, Tailscale Serve con questo server e il comportamento del telefono: i test automatici simulano l'accesso con OpenID Connect.
