# Installare Secret Hitler al tavolo

**Si gioca dal vivo, in presenza, con 5–10 persone nella stessa stanza.** Non c’è una modalità di gioco online a distanza. Il sito distribuisce i ruoli, raccoglie i voti e aggiorna la plancia. Le discussioni avvengono al tavolo.

Per giocare senza ospitare il sito puoi usare [secrethitler.laurice.it](https://secrethitler.laurice.it/), salvo disponibilità del servizio.

Se qualcuno ha già aperto la partita, inquadra il QR sulla plancia. Non devi installare nulla sul telefono. Per ospitare il gioco scegli una delle due modalità seguenti.

## 1. Sul PC di casa

Ti servono Git, Node.js (consigliata la versione 24 LTS) e npm. Apri PowerShell, Terminale o una shell Linux nella cartella in cui vuoi scaricare il progetto.

```sh
git clone https://github.com/castorboom/secret-hitler-tavolo.git
cd secret-hitler-tavolo
npm ci
npm test
npm start
```

Dopo i test lascia aperto il terminale. Sul PC visita <http://localhost:3000>. Su tablet e telefoni usa **l’indirizzo di rete locale stampato dal server**. Collegali allo stesso Wi-Fi del PC. Se il computer indica `192.168.1.20`, ad esempio, apri:

- Telefono: `http://192.168.1.20:3000/gioca`
- Tablet: `http://192.168.1.20:3000/board`

Apri la plancia con l’indirizzo di rete anche se la mostri sul PC. Il QR usa quell’indirizzo e `localhost` sul telefono rimanderebbe al telefono stesso.

Internet serve per scaricare il progetto e le dipendenze. Con il server locale e senza servizi esterni puoi poi giocare sulla rete di casa. **Ctrl+C** ferma il server. Senza Redis le stanze sono in memoria e si perdono al riavvio.

## 2. Su Vercel con Upstash Redis

Con questa opzione ogni dispositivo ha bisogno di Internet. La partita resta in presenza. Un indirizzo HTTPS è comodo anche per la funzione che mantiene acceso lo schermo.

1. Apri il [README del progetto](https://github.com/castorboom/secret-hitler-tavolo#pubblica-la-tua-istanza) e scegli **Deploy con Vercel** in cima alla pagina. Accedi con GitHub e scegli il nome del progetto.
2. Imposta `LEGAL_NAME` e `LEGAL_EMAIL` con il nome del titolare e un contatto reale. Questi due valori saranno pubblici.
3. Collega un database Upstash Redis dal Marketplace. Per avvicinarlo alle funzioni Vercel in `fra1`, scegli Francoforte se disponibile.
4. Controlla in **Settings → Environment Variables** che ci sia una coppia completa: `KV_REST_API_URL` e `KV_REST_API_TOKEN`, oppure `UPSTASH_REDIS_REST_URL` e `UPSTASH_REDIS_REST_TOKEN`. Mantieni i token sul server, fuori da Git e dai file pubblici.
5. Se hai configurato le variabili dopo la prima pubblicazione, esegui **Redeploy**. Apri il dominio assegnato da Vercel.

**Redis è necessario su Vercel.** La memoria delle singole funzioni non è condivisa. Se usi anche le anteprime, assegna loro un database separato. Per giocare su un server Node singolo Redis è facoltativo. Il progetto usa le API REST di Upstash.

## 3. Verifica e prima partita

- Apri `/api?op=legal`. Su Vercel verifica che `upstash` e `vercel` siano `true`. Il primo indica che il backend Redis è configurato. Per verificare la connessione crea una stanza e prova a entrarci da un altro dispositivo.
- Controlla `/privacy` e `/cookie`. Prima di pubblicare, verifica che informative, fornitori, tempi di conservazione e trattamento dei dati corrispondano alla tua installazione.
- Sul telefono scegli **Crea una stanza**. Il Game Master è facoltativo e non rientra nei 5–10 giocatori.
- Sul tablet apri **Plancia** e inserisci il codice. Fai inquadrare il QR agli altri presenti. Verifica che i nomi compaiano sul tablet.
- Se scegliete i posti, tutti devono selezionarne uno. Senza posti si segue l’ordine di ingresso. Avvia la partita e tieni premuto per vedere il ruolo.

## 4. Problemi frequenti

**Porta occupata (EADDRINUSE).** Scegli un’altra porta. Su PowerShell:

```powershell
$env:PORT = "3001"
npm start
```

Su macOS e Linux:

```sh
PORT=3001 npm start
```

Usa la stessa porta su tutti i dispositivi.

**La plancia non si apre.** Verifica Wi-Fi, indirizzo del PC e firewall della rete privata. Una rete ospiti può impedire ai dispositivi di comunicare.

**La stanza sparisce su Vercel.** Verifica che tutti usino lo stesso dominio, controlla il collegamento Redis e ripubblica. Le stanze scadono 24 ore dopo l’ultima scrittura.

**Lo schermo va in standby.** Su un IP locale in HTTP il browser può bloccare la funzione. Anche il risparmio energetico può impedirla.

## 5. Licenze e pubblicazione

Adattamento italiano non ufficiale per uso non commerciale. Il gioco originale è di Goat, Wolf, & Cabbage. Grafica da secrethitler.online. Il progetto usa CC BY-NC-SA 4.0, i font SIL OFL. Musiche ed effetti sono riservati a Il Laurice e si possono usare solo nel gioco. Consulta [crediti, condizioni e note per la pubblicazione](https://github.com/castorboom/secret-hitler-tavolo#crediti-e-licenze).
