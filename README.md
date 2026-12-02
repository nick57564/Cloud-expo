# Cloud Expo – interactieve plattegrond

Interactieve plattegrond van de Cloud Expo-beursvloer. Tik op een stand om te zien welke exposant(en) er staan en wat ze doen.

- Zoeken op exposant, standnummer of trefwoord (bijv. "backup", "firewall")
- Filteren op categorie (Security, Cloud & hosting, Storage & backup, …)
- Pinch/scroll om te zoomen, slepen om te verschuiven
- **📍 Waar ben ik?** Tik op de knop en daarna op de kaart, of gebruik "Ik sta hier" bij een stand. De app onthoudt je positie en tekent een stippellijn naar de stand die je zoekt.
- Deelbare links per stand, bijv. `/#stand=412`, en een link die je positie zet, bijv. `/#hier=1208` (handig voor QR-codes bij standen)

## Structuur

| Bestand | Inhoud |
|---|---|
| `index.html` | Pagina |
| `css/style.css` | Opmaak (mobile-first) |
| `js/booths.js` | Plattegrond: positie en maat van elke stand |
| `js/exhibitors.js` | Exposanten: naam, standnummer(s), categorie, omschrijving |
| `js/app.js` | Tekenen, pan/zoom, zoeken, filters en infopaneel |

Omschrijving aanpassen of aanvullen? Pas de regel in `js/exhibitors.js` aan. Een lege omschrijving toont "Nog geen omschrijving" met een zoeklink.

## Deployen op Vercel

Statische site, geen build nodig:

1. Ga naar [vercel.com/new](https://vercel.com/new) en importeer deze repository.
2. Framework preset: **Other**. Build command en output directory leeg laten.
3. Deploy.

Lokaal bekijken: open `index.html` in de browser, of `npx serve .`.

> De plattegrond is schematisch nagetekend van de borden op de beurs; posities zijn bij benadering.
