# Ålands energilabb website + Energy Island

This repo is the **whole website** of Ålands energilabb and fully replaces the old homepage. It is a Vite multi-page site: Start (`/`), Drift (`/drift/`), Teknik (`/teknik/`, the wiki, with articles at `#id`) and Spel (`/spel/`, the game). A shared top menu (`src/site/nav.ts`) uses `data-root` on `<body>` for relative links.

- **Content in one place:** `src/content/tech.ts` holds all technology texts (lab and island). The wiki, Drift and (later) the game's fact cards read from it. `onIsland` marks what exists in the game. Biopower is on the island but not in the lab, so it is not on Drift.
- **Drift:** `src/drift/source.ts` defines a `DataSource` interface. `SimulatedSource` plays back one simulated day (priority: surplus → battery → electrolyser → export; shortage → battery → fuel cell in the evening → diesel only during the load test → import). An MQTT source can be added later with the same interface.
- Icons are inline SVG (`src/content/icons.ts`), not font glyphs.

## The game

Web-based 3D first-person game about balancing electricity production and consumption on an island, for Ålands energilabb at Högskolan på Åland. It follows the **Autolab** concept by a colleague (permission given to reuse their code freely): a calm digital twin with missions, a chapter before each mission, automatic goal checklists, and later certificates. No stress and no game-over.

## Decisions (agreed with the user)

- **Stack:** Vite + TypeScript + plain Three.js. No React. HTML/CSS for the left panel and overlays. Vitest for the simulation.
- **Movement:** first person is the main mode, desktop with keyboard and mouse. Eye height 1.65 m, walk 2 m/s, Shift to run. The player stays inside the park and can't walk through stations.
- **Layout:** like the physical table model, eight stations stand in an even ring (one every 45°) around the grid panel, the "control tower". The tower has four big faces (2.6 × 2.1 m, centred 2.85 m up, readable from the stations) pointing diagonally: a big Hz meter, a coloured status bar (I balans / Underskott / Överskott), production and consumption in big digits, and a small V meter. Text on signs must be heavy and glow-free, drawn at double resolution (`crispTexture`), or it looks fuzzy. Every station sign also has a small analog Hz meter on an arm, like the meters on the table model. Each model stands directly on the ground (built at table size, scaled ×1.8). Its slider and display sit on a small sign on two posts *beside* the model, on the outer side and facing outward, so the player looks in toward the tower while adjusting. Energy lines leave from the model's tower side. A walkway ring runs outside the stations.
- **Interaction:** aim the crosshair at a slider, hold the mouse button and drag sideways (camera look freezes while dragging). Scroll = ±0.5 MW. Set points snap to 0.5 MW.
- **Language:** Swedish first. All strings live in `src/i18n/sv.ts`, structured so English can be added like in Autolab.
- **Look:** simple but not boxy. Soft rounded shapes and a matte "3D-printed exhibition model" palette. All models are written as Blender Python scripts in `assets/blender/` (`kit.py` = shapes, moving parts, baking, export; `parts.py` = shared walls, windows, plots, plants; one script per model) and built with `assets/blender/build.sh <name>` into `src/models/<name>.glb` (ambient occlusion baked into vertex colours, no textures). `PREVIEW=out.png` also renders a quick picture. **All eight stations, the tower, plants and harbour are done in this style.** Moving parts are named nodes (rotor_0, gear_1, fan_0, vane, gull ...); parts that light up are named materials (window_0.., fire, cells, soc_0..). `src/stations/models.ts` connects them to the simulation, `src/scene/nature.ts` plants trees and swaying grass, `src/scene/life.ts` moves boats and gulls, `src/scene/smoke.ts` draws smoke. Smoke must not drift in front of the tower's needle. There are no STL files of the physical models.
- **Drawing cost:** about 1.2 million triangles and 480 draw calls per frame in Skarp (`window.__game.cost()`), down from 3.7 million and 1,100 after the user found the game too heavy. Keep it there:
  - **Never redraw a big canvas while playing.** Dials are drawn once and needles are real 3D parts (`Needle` in `gauge.ts`). Digits and status are small patches, redrawn only when the text changes and at most 6 times a second (`patch` in `gridpanel.ts`, `CanvasDisplay`).
  - **Models are merged when loaded** (`src/stations/glb.ts`): colours move into the vertices, one mesh per surface type. Only moving parts (named in the `loadModel` call) and light-up materials (`LIVE`) stay separate; a new light-up material must be added to `LIVE`.
  - **Shadows are still pictures.** They are redrawn only when `shadows.dirty` is set (a model loaded, the sun moved, quality changed), so moving parts cast no shadow.
  - **No point lights:** they make every surface dearer. Warm light around the village and the boiler is `glow` in `src/scene/shared.ts`.
  - Plants are split into squares, so those outside the view are skipped and distant grass is thinner. Ground, sea and sky are drawn last and use a noise texture.
  - No ambient-occlusion pass: corner shading is baked into the models.
- **Light and effects:** low warm sun from the south-east (`SUN_DIR`), procedural clouds, ground detail in a shader, and a glow in `src/scene/render.ts`. Auto (`src/scene/autoquality.ts`) gives up the glow and some grass first and resolution last, never below 75 %: the user found blur worse than fewer effects. Snabb uses the lightest step and has no shadows. Target: student laptops up to about 5 years old.
- **Housing windows** are split into six groups (`WINDOW_STEPS_MW`) that light up as delivered power rises and flicker when power is missing.
- **No hydro, no cable:** the goal is an island that runs on its own (Åland without the cable to Sweden). Hydro was replaced by **hydrogen** (Vätgas), a two-way station the player controls with a centre-zero slider: right = fuel cell (+, produces), left = electrolyser (−, consumes). The model reads left to right: water → electrolyser → H₂ tank (with a level bar) → fuel cell (with vapour), and balls in the pipes show the flow direction. The old hydro GLB in `assets/` is unused.
- **Island techs follow the lab:** later missions add the lab's technologies as new stations (heat pumps as flexible load, resistive dump load, diesel reserve with CO₂, maybe the cable as a "cable broken" scenario). To be planned.
- **Hosting:** GitHub Pages now (workflow on push to `main`), the user's own Linux server later. Vite `base: './'`, so the same `dist/` works anywhere as static files.
- **Graphics quality:** Auto/Snabb/Skarp (Auto/Fast/Sharp) like Autolab. The button shows the percentage when the resolution is below 100 %.

## Simulation (`src/sim/`, no rendering imports)

- Fixed 20 Hz tick. Production follows the controls; wind also depends on `windiness`.
- Shortage: what exists is shared proportionally (or hospital first, as a setting). The rest is "undelivered" and shown blinking yellow.
- Frequency is driven by **production − demand**, so a shortage also pulls frequency below 50 Hz: df/dt = ΔP/(2·H·S)·f0 − D·(f − f0), with H = 4 s, S = 100 MVA, D = 0.65, clamped to 47–53 Hz. Voltage is about ±1 V per MW of mismatch, with a lag.
- Balanced = |production − demand| ≤ 0.5 MW.
- Hydrogen: slider −30…+30 MW. Tank 600 MWh (energy content), starts at 400. Electrolyser efficiency 65 %, fuel cell 55 %, so about 36 % comes back. Fuel cell output counts as station production. The electrolyser counts as demand and takes its power before consumers.
- Battery: ±20 MW, 0–40 MWh. The player can connect or disconnect it at any time, in free play. When connected it acts as an automatic buffer (mode 'auto'): it covers the mismatch between station production and demand within its limits. `stationProductionMW` and `stationMismatchMW` ignore the battery.

## Stations

Wind 60 MW, Solar 35 MW, Biopower 30 MW, Hydrogen −30…+30 MW (tank 600 MWh), Housing 45 MW, Factory 45 MW, Hospital 10 MW, Battery ±20 MW / 40 MWh (a connect switch, not a slider).

## Core idea and levels (agreed with the user)

**Learning goal: production and consumption must be in balance.** In the user's first game students only matched numbers (12 = 12) without understanding what produced or consumed. Therefore:

- **No numbers in the first levels** (`look: 'lamps'`): only the needle (yellow = too little, green = balance, orange = too much), words on the tower, a row of ten lamps per station (share of that station's own maximum, so lamps cannot be matched between stations) and what the models visibly do.
- **Consumption changes for reasons you can see** (the village wakes up); students do not set it themselves, except in free play.
- **Small levels, one new idea each**, a minute or two. Students sometimes **guess first** which way the needle goes. The world waits until balance is found: no countdown, no failure.
- MW comes in at a later level as a new tool. After that comes **"Kabeln är av"** (the cable got cut): the island leans on the cable to Sweden, loses it and has to manage alone.

Built: 1 *Tänd byn* (evening, start a turbine), 2 *För mycket?* (one turbine too many), 3 *Morgonkaffe* (the village wakes up, then goes to work; biopower follows), and *Fri lek* (everything unlocked, with MW).
Planned next: the wind drops; the factory starts; night and day with the battery; MW introduced; the cable got cut; hydrogen; who gets power first; a whole day. Earlier plans with twelve or six big missions are replaced by this.

Code: levels are data in `src/missions/levels.ts`, played by `LevelRunner` (`runner.ts`, tested). All level texts are in `src/i18n/sv.ts`. Wind = three turbines started one by one (`setTurbine`), output = running turbines × 20 MW × `windiness`. Light presets (evening, morning, day) are in `world.ts`.

## Future (don't block)

Certificate with the student's name (like Autolab), English UI, sounds, Web Serial link to the physical table model, saving progress.

## Working conventions

- The user has limited programming experience. Explain changes in plain language ("what you'll see when you play").
- Keep `npm run build` and `npm test` green.
- Prefer small, playable increments. `window.__game` has test helpers (`open`, `aimAt`, `skip`, `answer`); pointer lock works in headless Chromium, but real mouse input freezes while locked, so dispatch `MouseEvent`s on the canvas instead. Check visuals with Playwright screenshots (headless Chromium renders WebGL).
