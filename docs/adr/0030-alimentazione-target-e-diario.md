# ADR 0030: alimentazione, target giornalieri e diario

- Stato: Accettata dal PM (2026-12-29)
- Perché può accettarla il PM: è il punto 3 di `docs/visione.md`, non costa nulla e non manda dati a servizi nuovi (il coach riceve un riassunto nel contesto che già va a Claude).

## Contesto
Ghisa non sa nulla di cosa mangia chi si allena. Questa prima parte non usa servizi esterni: alimenti inseriti a mano.

## Opzioni
1. Tabelle proprie (V17) con i valori copiati in ogni riga del diario.
2. Righe di diario che puntano all'alimento. Scartata: modificando un alimento cambierebbe la storia.

## Decisione
Opzione 1. I target sono **stime generali, non un consiglio medico**.

| Regola | Valore | Fonte e verifica (2026-12-29) |
|---|---|---|
| Metabolismo basale (BMR) | uomo: 10·kg + 6,25·cm − 5·anni + 5; donna: … − 161 | Mifflin et al., Am J Clin Nutr 1990 (498 adulti, 19-78 anni), https://pubmed.ncbi.nlm.nih.gov/2305711/. Verificata solo dal riassunto di una ricerca web: la pagina non si è aperta. |
| Fabbisogno | BMR × fattore di attività scelto dall'utente, da 1,2 a 2,4 | FAO/WHO/UNU 2004 dà livelli di attività 1,40-2,39 (https://www.fao.org/3/y5686e/y5686e07.htm, visto dal riassunto di ricerca), riferiti a un'altra stima del basale. I moltiplicatori 1,2-1,9 usati di solito con Mifflin: non verificati. |
| Definizione | −15% | Scelta nostra, non verificata. |
| Massa | +10% | Iraki et al., Sports 2019 (10-20%), https://www.mdpi.com/2075-4663/7/7/154 (testo letto). |
| Proteine | 1,8 g/kg | Stessa fonte: 1,6-2,2 g/kg, per bodybuilder fuori gara. |
| Grassi | 0,8 g/kg | Stessa fonte: 0,5-1,5 g/kg. |
| Carboidrati | il resto (4 kcal/g; grassi 9), per difetto, mai sotto 0 | Fattori di Atwater: non verificati. |
| Minimo | mai sotto il BMR né sotto 1200 kcal | Linee guida NHLBI 1998: 1000-1200 kcal per le donne in dieta (https://www.nhlbi.nih.gov/files/docs/guidelines/prctgd_c.pdf, visto dal riassunto di ricerca). Il limite è una scelta prudente. |

- Peso: quello dell'obiettivo, altrimenti l'ultima misura corporea. Sesso, anno di nascita e altezza vengono dal profilo. Se manca qualcosa si dice cosa e non si danno numeri; con sesso `OTHER` la formula non si applica.
- Niente deficit con indice di massa corporea (kg/m²) sotto 18,5 (soglia del sottopeso OMS, non verificata).
- Se proteine e grassi calcolati superano le calorie, si riducono nella stessa proporzione, ma mai sotto la metà del valore normale (0,9 g/kg di proteine, 0,4 g/kg di grassi); i valori manuali restano (regola nostra, non verificata). Lo dice `notes`; se nemmeno al minimo ci stanno, `notes` dice che i valori manuali superano le calorie. Con tutti e quattro i valori manuali non c'è nulla di calcolato e il controllo non si fa.
- Si conosce solo l'anno di nascita: niente deficit finché `anno corrente − anno di nascita <= 18`.
- I valori manuali sostituiscono quelli calcolati; le calorie manuali sotto 1200 sono rifiutate (400); il limite del BMR vale solo per le proposte di Ghisa. Quando il deficit non è consigliato (età, sottopeso) `GET`/`PUT goal` lo spiegano in `notes`, anche con calorie manuali (che restano); lo stesso quando il minimo alza il valore. Con tutti e quattro i valori manuali il profilo non serve.
- Gli id vengono dal client. La copia di un giorno e la registrazione di un pasto salvato ricavano gli id dall'origine (la seconda da `requestId`), così ripetere non duplica.
- Al coach: obiettivo, target e media dei giorni registrati tra i 7 precedenti a oggi (chat, schede, programma, piano; non per gli infortuni).

## Conseguenze
- Cibo, peso e target non vengono mai scritti nei log.
- Niente ricerca di alimenti né codici a barre: servirebbe un servizio esterno e una nuova decisione.
- Un giorno registrato a metà abbassa la media.
