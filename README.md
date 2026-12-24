# 🔍 Cluedo-etsivä — Pelattava Cluedo (Self-hosted)

Täysin itsenäisesti hostattava, suomenkielinen ja ilman ulkoisia riippuvuuksia toimiva **Cluedo**-peli sekä automaattinen **etsivävihko**.

## Ominaisuudet

- **Pelattava Cluedo-peli tekoälyvastustajia vastaan (3–6 pelaajaa)**:
  - Interaktiivinen 15×15-kartanon pelilauta, 9 huonetta, ovet ja salakäytävät (Keittiö ↔ Työhuone, Viherhuone ↔ Oleskeluhuone).
  - Nopanheitto (2d6), korostetut sallitut liikkeet, huoneissa epäilyt, korttien myötäpäiväinen kumoaminen ja lopullinen syytös.
  - Tukee sekä klassista painosta (*Rouva Valkoinen*) että uutta painosta (*Tohtori Orkidea*).
- **Automaattinen päättelytaulukko (`Taulukko`)**:
  - Päättelee automaattisesti ohitetuista pelaajista, näytetyistä korteista ja salaisista johtolangoista puuttuvat kortit ja ratkaisun.
  - Voit myös tehdä omia merkintöjä napauttamalla soluja (`tyhjä → ✕ → ✓ → ?`).
- **Etsivävihko-tila**:
  - Asetuksista voi vaihtaa tilaan, jossa sovellusta käytetään fyysisen lautapelin rinnalla.
- **Vaalea & tumma teema** sekä automaattinen tallennus selaimen `localStorage`-muistiin.

## Self-hosting / Käynnistys

Sovellus koostuu pelkistä staattisista tiedostoista (`index.html`, `style.css`, `game.js`, `app.js`).

### 1. Docker Compose (suositeltu)

```bash
docker compose up -d --build
```

Avaa selaimessa: `http://localhost:8080`

### 2. Python

```bash
python3 -m http.server 8080
```

### 3. Node.js

```bash
npx serve -l 8080 .
```

### 4. Suoraan selaimessa

Voit myös avata `index.html`-tiedoston suoraan selaimessa ilman palvelinta.

## Testit

```bash
node --test tests/game.test.mjs
```
