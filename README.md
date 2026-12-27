# Ålands energilabb – website and the game Energiön

The whole website for Ålands energilabb (Högskolan på Åland). It replaces the previous homepage.

| Page | Address | Contents |
|---|---|---|
| Start | `/` | What the lab is, and three ways in |
| Drift | `/drift/` | The lab's microgrid: simulated data for one day now, live data (MQTT) later |
| Teknik | `/teknik/` | The wiki: one article per technology, e.g. `/teknik/#vatgas` |
| Spel | `/spel/` | The 3D game Energiön |

## The game: Energiön

A 3D first-person game for Ålands energilabb (Högskolan på Åland). You walk around a coastal park full of station models, as on the lab's physical table model, and keep the island's grid in balance using the sliders on each station.

The game is a series of small levels with one idea each. The first levels have no numbers: you see what happens on the island and keep the needle straight up. There is no stress and no game-over.

## Play

- **Click in the view** to start walking (the mouse gets captured; Esc releases it).
- **W A S D** or the arrow keys walk, **Shift** runs, the mouse looks around.
- Aim the dot at a station's **slider**, **hold the mouse button and drag** sideways. The scroll wheel adjusts in 0.5 MW steps.
- Lines on the ground: **green** = production, **orange** = delivered to a consumer, **blinking yellow** = demand that can't be met.
- The **grid panel** in the middle shows frequency (50 Hz) and voltage (230 V) on all four sides.
- **Hydrogen** has its zero in the middle: right runs the fuel cell (makes electricity), left runs the electrolyser (fills the tank).
- The **battery** is connected and disconnected with its lever; when connected it evens out the difference on its own.

## Develop

```bash
npm install
npm run dev      # local dev server with live reload
npm test         # simulation tests
npm run build    # builds the finished website into dist/
```

## Publish

- **GitHub Pages:** every push to `main` is built and published automatically (`.github/workflows/deploy.yml`).
- **Your own server:** run `npm run build` and copy the contents of `dist/` to any static web server (nginx, Caddy, Apache). There is no database and no server-side code. The site works from any folder.

## Folders

| Folder | Contents |
|---|---|
| `index.html`, `drift/`, `teknik/`, `spel/` | One HTML file per page |
| `src/site/` | Shared menu and look for all pages |
| `src/pages/` | Code for the Start, Drift and Teknik pages |
| `src/content/tech.ts` | **All technology texts** (the wiki, Drift and the game use this one file) |
| `src/drift/source.ts` | Drift data: the simulated day, and where an MQTT source plugs in later |
| `src/sim/` | The grid simulation: pure logic, no graphics, tested in `tests/` |
| `src/missions/` | Levels as data, and the engine that plays them step by step |
| `src/stations/` | Station models, the control sign with slider and display |
| `src/gridpanel/` | The four-sided grid panel in the middle |
| `src/scene/` | Landscape, sea, sky, energy lines, walking |
| `src/ui/` | The left game panel and overlays (HTML/CSS) |
| `src/i18n/sv.ts` | All Swedish text in one place |
| `assets/` | Old hydro plant model and Blender script (not used; hydro was replaced by hydrogen) |
