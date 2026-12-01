# Energiön (Energy Island)

A 3D first-person game for Ålands energilabb (Högskolan på Åland). You walk around a coastal park full of station models, as on the lab's physical table model, and keep the island's grid in balance using the sliders on each station.

The game follows the structure of Autolab: each mission starts with a short chapter, then has a checklist that ticks itself off as you play. There is no stress and no game-over.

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
npm run build    # builds the finished game into dist/
```

## Publish

- **GitHub Pages:** every push to `main` is built and published automatically (`.github/workflows/deploy.yml`).
- **Your own server:** run `npm run build` and copy the contents of `dist/` to any static web server (nginx, Caddy, Apache). There is no database and no server-side code. The game works from any folder.

## Folders

| Folder | Contents |
|---|---|
| `src/sim/` | The grid simulation: pure logic, no graphics, tested in `tests/` |
| `src/missions/` | Missions as data: start state, goals, chapter text |
| `src/stations/` | Station models, the control sign with slider and display |
| `src/gridpanel/` | The four-sided grid panel in the middle |
| `src/scene/` | Landscape, sea, sky, energy lines, walking |
| `src/ui/` | The left game panel and overlays (HTML/CSS) |
| `src/i18n/sv.ts` | All Swedish text in one place |
| `assets/` | Old hydro plant model and Blender script (not used; hydro was replaced by hydrogen) |
