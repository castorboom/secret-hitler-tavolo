# Secret Hitler · al tavolo

**Dal vivo, in presenza.** Per 5–10 amici seduti allo stesso tavolo. Non è prevista una modalità online a distanza. Il sito sincronizza telefoni e plancia mentre i giocatori discutono faccia a faccia.

[Wiki di installazione](wiki/Home.md) · [Come si gioca](#come-si-gioca) · [Crediti e licenze](#crediti-e-licenze)

[![Deploy con Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fcastorboom%2Fsecret-hitler-tavolo&project-name=secret-hitler-tavolo&repository-name=secret-hitler-tavolo&env=LEGAL_NAME,LEGAL_EMAIL&envDescription=Titolare%20del%20trattamento%20mostrato%20in%20Privacy%20e%20Cookie%20policy%3A%20nome%20o%20ragione%20sociale%20(LEGAL_NAME)%20ed%20email%20di%20contatto%20(LEGAL_EMAIL).&envLink=https%3A%2F%2Fgithub.com%2Fcastorboom%2Fsecret-hitler-tavolo%23note-legali-per-chi-pubblica&stores=%5B%7B%22type%22%3A%22integration%22%2C%22integrationSlug%22%3A%22upstash%22%2C%22productSlug%22%3A%22upstash-kv%22%2C%22protocol%22%3A%22storage%22%7D%5D)

Versione italiana di **Secret Hitler**, il gioco di deduzione sociale per 5–10 persone, pensata per giocare
**nella stessa stanza**:

- ogni giocatore usa il **proprio telefono** per entrare nella stanza, vedere in segreto il ruolo, votare e compiere le azioni;
- **TV e tablet** mostrano i tabelloni (pagina `/board`, adatta anche a Chromecast e AirPlay);
- un **Game Master** opzionale detta i tempi; senza Game Master li detta il gioco.

Regole come nel gioco da tavolo: i **Liberali** vincono con 5 leggi liberali o uccidendo Hitler; i **Fascisti**
vincono con 6 leggi fasciste o facendo eleggere Hitler Cancelliere dopo la terza legge fascista.
Sono implementati il Presidente a rotazione, il voto Ja!/Nein!, il segnatempo delle elezioni (caos al terzo
governo fallito), i limiti di mandato, i poteri presidenziali (indagine sulla lealtà, elezione speciale,
sguardo sulle prossime tre carte, esecuzione) e il **veto** dopo la quinta legge fascista.

| Giocatori | 5 | 6 | 7 | 8 | 9 | 10 |
| --- | --- | --- | --- | --- | --- | --- |
| Liberali | 3 | 4 | 4 | 5 | 5 | 6 |
| Fascisti (+ Hitler) | 1 | 1 | 2 | 2 | 3 | 3 |

## Come si gioca

1. Uno crea la stanza dal telefono (spuntando "Faccio il Game Master" se vuole solo condurre).
2. Su TV / tablet si apre `/board`, si inserisce il codice: compare il QR per far entrare gli altri.
3. Con 5–10 giocatori l'host (o il Game Master) avvia la partita.
4. Alla rivelazione dei ruoli la carta resta nascosta: **tieni premuto** "Guarda il tuo ruolo" per vederla,
   rilasciando si nasconde subito (utile se il telefono passa di mano).

Tabelloni: `/board?room=ABCD&view=tutto` (entrambe le vie), `view=liberal` (liberali), `view=fascist` (fascisti).
Esempio: TV con `view=fascist`, iPad con `view=liberal`. Per Chromecast/AirPlay basta trasmettere la
scheda o duplicare lo schermo: la pagina è a schermata unica, senza scroll.

**Schermo acceso.** Telefono e plancia richiedono al browser di evitare lo standby
fin dalla pagina iniziale e riprovano quando si torna alla pagina. Sui dispositivi
mobili usa HTTPS. Con un indirizzo HTTP della rete locale (es. `http://192.168.1.10:3001`)
il browser normalmente non offre la Screen Wake Lock API. Il risparmio energetico
può impedire il blocco anche su HTTPS.

Ritmo di gioco (scelto in sala d'attesa):
- **Automatico**: i risultati (voto, legge, esecuzione) restano a schermo alcuni secondi, poi si prosegue.
- **Manuale**: si prosegue solo quando il Game Master (o l'host) preme "Avanti".

### Game Master

Il Game Master ha un cruscotto dedicato sul telefono: pulsante **Avanti** in alto, punteggi (Liberali /
Fascisti / Elezioni), comandi per il ritmo automatico/manuale, elenco giocatori con espulsione e registro
della partita. I ruoli sono nascosti di default: un pulsante con lucchetto li mostra accanto ai nomi (con
avviso visivo) e li nasconde di nuovo.

## Pubblica la tua istanza su Vercel (un clic)

Premi **Deploy con Vercel** qui sopra. Vercel:

1. copia questa repo sul tuo account GitHub;
2. ti chiede `LEGAL_NAME` e `LEGAL_EMAIL`, cioè chi gestisce l'istanza (vedi [Note legali](#note-legali-per-chi-pubblica));
3. ti fa creare un database **Upstash Redis** dal Marketplace (piano gratuito), che imposta da solo
   `KV_REST_API_URL` e `KV_REST_API_TOKEN`. Scegli la regione **Frankfurt (eu-central-1)**: i dati restano in UE;
4. pubblica il sito su `https://<nome>.vercel.app`.

Basta il piano **Hobby** gratuito, che Vercel riserva a usi non commerciali, come richiede la licenza del gioco.
Le funzioni sono già impostate sulla regione `fra1` (Francoforte) in `vercel.json`.

Senza Redis l'archivio resta in memoria: va bene in locale o su un server Node sempre acceso, **non** su
Vercel, dove le stanze sparirebbero tra una richiesta e l'altra.

### Altrove o in locale

```bash
npm ci
npm test
npm start        # http://localhost:3000 (stampa anche l'indirizzo in rete locale; porta da PORT)
```

| Variabile | Serve a |
| --- | --- |
| `LEGAL_NAME`, `LEGAL_EMAIL` | Titolare del trattamento mostrato in `/privacy` e `/cookie` |
| `KV_REST_API_URL`, `KV_REST_API_TOKEN` (oppure `UPSTASH_REDIS_REST_URL` / `_TOKEN`) | Archivio Redis; senza, l'archivio è in memoria |
| `PORT` | Porta del server Node (default 3000) |

## Note legali per chi pubblica

Il gioco è pensato per rispettare GDPR e normativa italiana sui cookie già così com'è:

- **Privacy policy** (`/privacy`) e **Cookie policy** (`/cookie`), linkate in fondo alla home. Il titolare
  viene preso da `LEGAL_NAME` / `LEGAL_EMAIL`; se mancano, la pagina mostra un avviso;
- **niente cookie, analytics o pubblicità**: il browser salva solo preferenze tecniche in `localStorage`,
  che non richiedono consenso (art. 122 Codice privacy), quindi **niente banner**;
- **nessuna risorsa di terzi**: font (licenza OFL) e QR sono serviti dal sito stesso, così l'IP dei
  giocatori non va a Google o ad altri;
- **pochi dati e per poco**: un soprannome e i dati di partita, cancellati da soli 24 ore dopo l'ultima mossa;
- **dati in UE**: funzioni Vercel a Francoforte, Redis su Upstash Frankfurt.

Pubblicando un'istanza **diventi tu il titolare del trattamento** dei dati dei giocatori. In pratica:

1. imposta `LEGAL_NAME` e `LEGAL_EMAIL` con dati veri e un'email che leggi;
2. Vercel e Upstash sono tuoi responsabili del trattamento: i loro DPA (accordi sul trattamento dei dati)
   si accettano con i termini di servizio;
3. se aggiungi analytics, Vercel Web Analytics, font esterni o altro, aggiorna `public/privacy.html` e
   `public/cookie.html` (e valuta se serve un banner di consenso);
4. un'istanza per amici e serate di gioco non commerciale non richiede partita IVA né altre note legali.

Le pagine sono un punto di partenza scritto con cura, non una consulenza legale.

## Crediti e licenze

**Il gioco.** *Secret Hitler* è © 2016–2021 **Goat, Wolf, & Cabbage** (Max Temkin, Mike Boxleiter, Tommy Maranges,
Mac Schubert), rilasciato con licenza [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/)
([secrethitler.com](https://www.secrethitler.com/)). Questo progetto è un'**adattazione non ufficiale**,
amatoriale e non affiliata agli autori. Come richiede la licenza:

- **BY**: gli autori originali sono citati qui e nella schermata *Crediti e licenze* del sito;
- **NC**: nessun uso commerciale, e niente pubblicazione su app store;
- **SA**: codice, testi e adattamento sono distribuiti con la **stessa licenza CC BY-NC-SA 4.0** (vedi [`LICENSE`](LICENSE)).

**Grafica.** Carte ruolo, leggi, voto, tabellone, logo e palette in `public/img/` provengono da
secrethitler.online (CC BY-NC-SA 4.0).

**Font.** Germania One e Montserrat, [SIL Open Font License](public/fonts/) (testi in `public/fonts/`).

**Musiche ed effetti sonori** (`public/audio/`): © **Il Laurice**, realizzati con [Suno](https://suno.com/) su
licenza commerciale. **Non** rientrano nella CC BY-NC-SA: tutti i diritti sono riservati. Puoi usarli solo
dentro questo gioco, senza estrarli, ridistribuirli o modificarli. Per usi diversi chiedi all'autore.
Senza la cartella `public/audio/` il gioco usa suoni sintetizzati.

## Struttura

| File | Cosa fa |
| --- | --- |
| `lib/game.js` | Motore di gioco puro (stato JSON, nessun I/O) |
| `lib/rooms.js` | Stanze, Game Master, ritmo, viste pubblica/privata |
| `lib/store.js` | Archivio: memoria oppure Upstash Redis, con scrittura a controllo di versione |
| `lib/api.js` | API HTTP (`GET /api?op=state\|qr\|legal`, `POST /api`) |
| `api/index.js` | Ingresso per Vercel |
| `server.js` | Server Node autonomo |
| `public/` | Landing (`index.html`), wiki (`wiki.html`), telefono (`gioca.html`, `app.js`) e tabellone (`board.html`, `board.js`) |
| `public/privacy.html`, `public/cookie.html`, `public/legal.js` | Pagine legali |
| `public/audio.js`, `public/audio/` | Audio della plancia: sintesi in tempo reale, musiche ed effetti |
| `public/fonts/` | Font ospitati in locale, con licenza |
| `test/` | Test (`npm test`) |

I segreti (ruoli, leggi in mano) non escono mai nella vista pubblica: il tabellone non li riceve.

## Contribuire

Le pull request sono benvenute: per modifiche grandi apri prima una issue. I contributi sono accettati con
la stessa licenza CC BY-NC-SA 4.0. Prima di aprire una PR lancia `npm test`.

### Aggiornare la wiki

Modifica [wiki/Home.md](wiki/Home.md) e rigenera la pagina con `sh wiki/build.sh`
(richiede Pandoc). Includi anche `public/wiki.html` nel commit. Chi installa il
gioco non deve eseguire questo passaggio.
