# ADR 0019 - Proposte di scheda da Claude e creazione di schede nuove su Hevy

Stato: Accettata (2026-12-23) da Alessio, che in chat ha risposto "Sì, con le salvaguardie" alla domanda se Ghisa può creare schede nuove su Hevy.

## Contesto

La chat con Claude (ADR 0017) risponde solo a parole: non ha strumenti e non può cambiare nulla. Alessio ha chiesto una scheda nuova di rientro dopo l'infortunio e ha avuto un elenco di esercizi a testo, senza che la scheda comparisse. L'ADR 0018 prevedeva questo passo come fetta C ma permette solo di modificare schede che esistono già su Hevy.

## Decisione

1. **Proposta strutturata, mai scritta da Claude.** `POST /api/routine-proposals` chiede a Claude (stesso processo senza strumenti dell'ADR 0017) un oggetto JSON con nome, motivazione ed esercizi con serie. Il backend lo controlla campo per campo e abbina ogni nome di esercizio a un template Hevy per titolo (maiuscole ignorate): gli esercizi senza abbinamento non entrano nella scheda e vengono elencati a parte. La risposta è solo una bozza: non scrive niente, né nel database né su Hevy.
2. **La bozza si apre nell'editor.** L'utente la vede, la cambia, guarda l'anteprima delle differenze e conferma. Da lì il salvataggio passa dagli stessi controlli di sempre.
3. **Creazione su Hevy.** `POST /api/routines` crea la scheda con `POST /v1/routines` (risposta 201, `{"routine": ...}` nella specifica). Salvaguardie, in aggiunta a quelle dell'ADR 0015:
   - solo con `ghisa.write.enabled=true`, come ogni scrittura;
   - validazione identica a quella di una modifica, senza controllo di versione (non c'è una versione precedente);
   - una riga in `hevy_write_audit` scritta prima dell'invio (`previous_payload` vuoto, `resource_id` = `(new)`), completata dopo;
   - un invio alla volta e **nessun nuovo tentativo automatico**: se Hevy risponde 429 la creazione si ferma e l'utente riprova;
   - se arriva due volte lo stesso corpo entro 2 minuti, la seconda è rifiutata (409) per non creare due schede uguali: la guardia sta in memoria, vale per questa istanza;
   - la scheda finisce nella cartella predefinita di Hevy (nessun `folder_id`), senza note di scheda;
   - mai cancellazioni: una scheda in più si cancella dall'app Hevy.
4. **Dati inviati a Claude:** come nell'ADR 0017, tutto il contesto passa nel testo della richiesta; la richiesta dell'utente è limitata a 1.000 caratteri.

## Conseguenze

- Una proposta costa una chiamata a Claude (circa 10-60 secondi) e non è garantita: se il formato è sbagliato l'utente vede un errore e riprova.
- I nomi degli esercizi proposti da Claude si abbinano per titolo esatto: un nome diverso resta fuori e va aggiunto a mano dall'elenco dell'editor.
- La guardia contro il doppio invio non regge a un riavvio dell'app né a più istanze.
- Non verificato su Hevy vero: il formato esatto della risposta di `POST /v1/routines` e cosa succede alla cartella; la prima creazione reale va fatta dall'utente, con la scrittura accesa, su una scheda che può cancellare.
