<div align="center">

<img src="public/img/logo512.png" alt="" width="120">

# Secret Hitler in italiano · Gioca dal vivo con gli amici

**Il gioco di deduzione sociale per 5–10 persone, in italiano, da giocare nella stessa stanza.**<br>
Versione non ufficiale per giocare in presenza. Ogni telefono mostra il ruolo e raccoglie il voto in segreto. La plancia è condivisa su tablet o TV.

**[Gioca subito](https://secrethitler.laurice.it/)** (salvo disponibilità) · **[Sito del progetto](https://castorboom.github.io/secret-hitler-tavolo/)** · **[Regolamento in italiano](https://github.com/castorboom/secret-hitler-tavolo/wiki/Regole-in-breve)** · **[Installazione locale](https://github.com/castorboom/secret-hitler-tavolo/wiki/Self-hosting)**

[![Deploy con Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fcastorboom%2Fsecret-hitler-tavolo&project-name=secret-hitler-tavolo&repository-name=secret-hitler-tavolo&env=LEGAL_NAME%2CLEGAL_EMAIL&envDescription=Titolare%20del%20trattamento%20mostrato%20in%20Privacy%20e%20Cookie%20policy%3A%20nome%20o%20ragione%20sociale%20%28LEGAL_NAME%29%20ed%20email%20di%20contatto%20%28LEGAL_EMAIL%29.&envLink=https%3A%2F%2Fgithub.com%2Fcastorboom%2Fsecret-hitler-tavolo%2Fwiki%2FPrivacy-e-conformit%C3%A0-UE&stores=%5B%7B%22type%22%3A%22integration%22%2C%22integrationSlug%22%3A%22upstash%22%2C%22productSlug%22%3A%22upstash-kv%22%2C%22protocol%22%3A%22storage%22%7D%5D)

[![Licenza: CC BY-NC-SA 4.0](https://img.shields.io/badge/licenza-CC%20BY--NC--SA%204.0-e05b2b)](LICENSE)
![Node 18+](https://img.shields.io/badge/node-18%2B-5a9ba6)
![Nessun cookie](https://img.shields.io/badge/cookie-zero-3fb27f)
![GDPR](https://img.shields.io/badge/GDPR-privacy%20by%20design-f6b53f)

[Come si gioca](https://github.com/castorboom/secret-hitler-tavolo/wiki/Come-si-gioca) · [Pubblica la tua istanza](https://github.com/castorboom/secret-hitler-tavolo/wiki/Deploy-su-Vercel) · [Privacy e UE](https://github.com/castorboom/secret-hitler-tavolo/wiki/Privacy-e-conformit%C3%A0-UE) · [Wiki](https://github.com/castorboom/secret-hitler-tavolo/wiki)

</div>

<p align="center">
  <img src="docs/screenshots/board-game.png" alt="La plancia sulla TV durante una votazione: leggi liberali e fasciste, giocatori intorno al tavolo" width="100%">
</p>

**In English** · An unofficial Italian companion app for playing Secret Hitler in person with 5–10 people. Use phones for hidden roles and voting, and a shared tablet or TV for the board. [Self-hosting guide in Italian](https://github.com/castorboom/secret-hitler-tavolo/wiki/Self-hosting).

## Perché questa versione

Il gioco da tavolo ha bisogno di buste, carte e di qualcuno che tenga il conto. Qui ci pensa il browser,
ma si resta **intorno allo stesso tavolo**, a guardarsi in faccia:

- 📱 **Il telefono è segreto.** Ruolo, voto e leggi in mano compaiono solo sul tuo schermo. Per vedere il ruolo tieni premuto, e rilasciando sparisce.
- 📺 **La plancia è di tutti.** TV, tablet o proiettore mostrano tabellone, governi, voti e cronaca. Funziona anche con Chromecast e AirPlay.
- 🎩 **Game Master facoltativo.** Una persona può condurre senza giocare e dettare i tempi; altrimenti il ritmo è automatico.
- 🎻 **Atmosfera anni '30.** Musiche ed effetti originali sulla plancia, animazioni e scrutinio progressivo.
- 🔒 **Niente account, niente cookie, niente tracciamento.** Un soprannome, e la stanza si cancella da sola dopo 24 ore.
- 🚀 **Un clic per averlo tuo.** Bottone Deploy su Vercel, piano gratuito, dati in UE.

## Screenshot

<table>
  <tr>
    <td align="center" width="33%"><img src="docs/screenshots/phone-home.png" alt="Home sul telefono"><br><sub><b>Home</b>: entra con il codice o crea una stanza</sub></td>
    <td align="center" width="33%"><img src="docs/screenshots/phone-vote.png" alt="Voto Ja! / Nein! sul telefono"><br><sub><b>Voto</b>: Ja! o Nein!, in segreto</sub></td>
    <td align="center" width="33%"><img src="docs/screenshots/phone-gm.png" alt="Cruscotto del Game Master"><br><sub><b>Game Master</b>: punteggi, ritmo, ruoli</sub></td>
  </tr>
  <tr>
    <td colspan="3" align="center"><img src="docs/screenshots/board-lobby.png" alt="Sala d'attesa sulla plancia con QR e posti al tavolo"><br><sub><b>Sala d'attesa sulla plancia</b>: si entra inquadrando il QR, ognuno sceglie il suo posto</sub></td>
  </tr>
</table>

## Come si gioca in 30 secondi

1. **Crea la stanza** dal telefono. Spunta *Faccio il Game Master* se vuoi condurre senza giocare.
2. **Apri la plancia** su TV o tablet (`/board`) e inserisci il codice: compare il QR.
3. **Gli altri inquadrano il QR**, scrivono un nome e scelgono il posto al tavolo.
4. Con 5–10 giocatori si **avvia la partita**: ognuno guarda il proprio ruolo in segreto, poi si eleggono governi e si approvano leggi.

I **Liberali** vincono con 5 leggi liberali o uccidendo Hitler. I **Fascisti** vincono con 6 leggi fasciste
o facendo eleggere Hitler Cancelliere dopo la terza legge fascista. Ci sono tutte le regole del gioco: limiti di
mandato, segnatempo delle elezioni, poteri presidenziali e veto. Dettagli nella pagina
[Regole in breve](https://github.com/castorboom/secret-hitler-tavolo/wiki/Regole-in-breve) della Wiki.

| Giocatori | 5 | 6 | 7 | 8 | 9 | 10 |
| --- | :-: | :-: | :-: | :-: | :-: | :-: |
| Liberali | 3 | 4 | 4 | 5 | 5 | 6 |
| Fascisti (+ Hitler) | 1 | 1 | 2 | 2 | 3 | 3 |

## Pubblica la tua istanza

**Su Vercel, con un clic:** premi **Deploy con Vercel** in alto. Vercel copia la repo sul tuo GitHub, ti chiede
chi gestisce l'istanza (`LEGAL_NAME`, `LEGAL_EMAIL`) e ti fa creare un database Upstash Redis gratuito:
scegli la regione **Frankfurt**. Basta il piano Hobby. Guida passo passo: [Deploy su Vercel](https://github.com/castorboom/secret-hitler-tavolo/wiki/Deploy-su-Vercel).

**Sul tuo computer o server:**

```bash
npm install
npm start        # http://localhost:3000, stampa anche l'indirizzo in rete locale
npm test
```

Senza Redis l'archivio resta in memoria: va bene in locale o su un server sempre acceso. Vedi
[Self-hosting](https://github.com/castorboom/secret-hitler-tavolo/wiki/Self-hosting).

```mermaid
flowchart LR
  P1[📱 Telefoni] -- azioni segrete --> API[(Server<br>Node / Vercel)]
  API -- vista personale --> P1
  API -- vista pubblica --> B[📺 Plancia TV / tablet]
  API <--> S[(Stanze<br>memoria o Redis, 24 h)]
```

I segreti (ruoli, leggi in mano) non arrivano mai alla plancia: riceve solo la vista pubblica.

## Privacy e conformità UE

Già pronto per l'Europa, senza banner: **nessun cookie**, nessuna risorsa di terzi (font e QR serviti dal sito),
dati minimi cancellati dopo 24 ore, funzioni Vercel a Francoforte. Il sito include
[informativa privacy](public/privacy.html) e [cookie policy](public/cookie.html). Chi pubblica un'istanza ne
diventa il titolare del trattamento: leggi [Privacy e conformità UE](https://github.com/castorboom/secret-hitler-tavolo/wiki/Privacy-e-conformit%C3%A0-UE).

## Crediti e licenze

- **Il gioco.** *Secret Hitler* è © 2016–2021 **Goat, Wolf, & Cabbage** (Max Temkin, Mike Boxleiter, Tommy Maranges,
  Mac Schubert), con licenza [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/), sul sito
  [secrethitler.com](https://www.secrethitler.com/). Questa è un'**adattazione non ufficiale, non commerciale**,
  non affiliata agli autori, distribuita con la stessa licenza (vedi [`LICENSE`](LICENSE)). Niente usi commerciali né app store.
- **Grafica.** Carte, tabellone, logo e palette in `public/img/` vengono da secrethitler.online (CC BY-NC-SA 4.0).
- **Font.** Germania One e Montserrat, [SIL Open Font License](public/fonts/).
- **Musiche ed effetti** (`public/audio/`): © **Il Laurice**, realizzati con Suno su licenza commerciale.
  **Non** rientrano nella CC: tutti i diritti riservati. Si possono usare solo dentro questo gioco, senza
  estrarli, ridistribuirli o modificarli. Senza la cartella `public/audio/` il gioco usa suoni sintetizzati.

## Contribuire

Le pull request sono benvenute. Per modifiche grandi apri prima una issue, e lancia `npm test` prima della PR.
I contributi sono accettati con licenza CC BY-NC-SA 4.0. Struttura del codice e scelte tecniche sono nella
pagina [Architettura](https://github.com/castorboom/secret-hitler-tavolo/wiki/Architettura).
