# BAIA — MVP con traffico reale · guida alla pubblicazione

La spiaggia giusta in Liguria: **meteo del mare reale** + **affollamento previsto** + **viabilità A12 reale** (TomTom).

## Struttura del pacchetto
```
/index.html                       ← il sito (meteo live + legge il traffico dalla function)
/netlify.toml                     ← dice a Netlify dove sta la function
/netlify/functions/traffic.js     ← interroga TomTom, tiene nascosta la chiave, cache 10 min
```

---

## Passo 1 — Metti tutto su GitHub (necessario per le Functions)

> Netlify Drop (trascinamento) NON basta piu: le Functions richiedono un sito collegato a un repo.

1. Crea un repo su GitHub, es. `baia-liguria`
2. Caricaci **la struttura completa** qui sopra, mantenendo le cartelle (`netlify/functions/traffic.js` deve stare in quel percorso esatto)

## Passo 2 — Collega il repo a Netlify

1. Netlify -> **Add new site -> Import an existing project -> GitHub** -> scegli il repo
2. Build command: **vuoto** · Publish directory: **`.`**
3. Deploy

## Passo 3 — Incolla la chiave TomTom (il passo che rende reale il traffico)

1. Netlify -> il tuo sito -> **Site configuration -> Environment variables**
2. **Add a variable**
   - Key: `TOMTOM_API_KEY`
   - Value: la tua chiave TomTom (quella della key "spiaggeliguria")
3. Salva, poi **Deploys -> Trigger deploy -> Deploy site** (serve un nuovo deploy perche la variabile venga letta)

> La chiave vive solo qui, lato server. Non e mai nel codice ne visibile nel browser.

## Passo 4 — Verifica

- Apri il sito: il badge in alto nel riquadro viabilita deve diventare **"traffico reale · TomTom"**
- Se resta "traffico offline", controlla: la variabile si chiama esattamente `TOMTOM_API_KEY`? Hai rifatto un deploy dopo averla aggiunta?
- Puoi anche aprire direttamente `https://iltuosito.netlify.app/.netlify/functions/traffic` — deve restituire un JSON con `"ok": true` e i quattro corridoi.

## Passo 5 — Sicurezza chiave (subito dopo il primo deploy)

Nel portale TomTom la key e ora "No domain restrictions". Poiche la chiave sta nella function (server-side) il rischio e basso, ma e buona norma tenerla solo nella env var e mai nel front-end. Se vorrai restringerla, tieni presente che le chiamate partono dal server Netlify, non dal browser.

---

## Come funziona il traffico (approccio A)

`traffic.js` interroga **4 punti-sentinella** con TomTom Traffic Flow (uno per corridoio: Genova, A12 Recco, A12 Rapallo, A12 Sestri). Per ogni punto confronta `currentSpeed` con `freeFlowSpeed`:

| rapporto velocita | stato |
|---|---|
| >= 80% | Scorrevole |
| 55-80% | Rallentato |
| < 55% o strada chiusa | In coda |

Lo stato pesa sul punteggio delle spiagge servite dal corridoio e attiva il suggerimento treno dove la stazione e <= 800 m. La cache di 10 minuti fa si che tutti gli utenti condividano la stessa risposta: pochissime chiamate a TomTom, largamente dentro il free tier.

I **comandi manuali** restano attivi: puoi forzare uno stato per simulare uno scenario. Appena ricarichi, torna il dato reale.

## Da tarare
- Coordinate dei 4 punti-sentinella in `traffic.js` (ora su tratte A12 approssimate) -> affina sui punti che ingorgano davvero
- Soglie 80% / 55% -> calibra su qualche domenica reale
- Il resto del modello (folla, ripari, pesi) come gia discusso
