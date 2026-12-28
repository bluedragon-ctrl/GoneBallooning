# Balloon flight over a fantasy land: kickoff prompt

> **Kept as a record.** This is the prompt the project began with, and phase 0 is long done. The current rules are in [CLAUDE.md](../CLAUDE.md), the current phases in [backlog.md](backlog.md). Still useful here: details of phases that are not built yet, such as photos and the journal.

You are turning a single-file proof of concept into a maintainable PC browser game. The POC is `poc/balloon-poc.html` in this repo. Open it in a browser and read it in full before you plan anything.

## The game

The player flies a classical hot air balloon over an endless low poly fantasy land. They discover biomes, landmarks and many kinds of animals, some very rare, and photograph them.

**The core is the flight mechanic.** When a feature competes with flight feel for time or complexity, flight wins.

## Decided: do not change without asking me

- **No direct steering.** The player only heats (burner) and vents. Sideways movement comes only from the wind. Never add thrust or a steering key.
- **Wind streams by altitude.** Each height layer has its own direction and speed. Choosing a height is how you steer.
- **Low poly look:** flat-shaded facets and models generated in code.
- **Endless world from a seed,** built in chunks around the balloon. A flight of 60 minutes or more in one direction must work.
- **One world per seed.** A new game gets a random seed, and the player can type one in instead. The seed is shown in the game so it can be shared.
- **Trees and animals may despawn** behind the player and be generated fresh.
- **Large biomes plus small ones** placed inside them: lakes and marshes now, villages later.
- **One endless journey.** The player saves at any time, also in mid-air, and continues from there. Landing does not end the game.
- **What pulls the player onward:** filling the journal, landmarks on the horizon, and distance and records. No photo requests, and no quests but one kind: optional post deliveries are allowed, without deadlines, markers or penalties.
- **Day and night cycle, and weather.**
- **Grounded land with rare wonders.** Most of the land looks natural, so the few magical places and creatures feel special.
- **Calm but skilful flight.** Slow and forgiving, yet reaching an exact spot takes real wind reading. Not a strict simulation.
- **Rare animals depend on conditions and luck.** The right place, time and weather make a sighting possible; chance decides whether it happens. No clue trails, and no stealth mechanic around burner noise.
- **PC first:** keyboard and mouse. A long view distance matters more than phone performance.

## What the POC already does

| Area | How it works | Where to look |
|---|---|---|
| Tuning | All main numbers in one place | `CFG` |
| Land | Height and biome weights are a pure function of (x, z) and the seed | `land()` |
| Large biomes | Six points in warmth/wetness space, blended by distance; each lists its plants, colours and animals | `BIOMES` |
| Small biomes | At most one per 620-unit map cell | `SITES`, `sitesAround()` |
| Chunks | 180 units, three detail levels, built within a time budget per frame, nearest first | `grow()`, `build()`, `terrain()` |
| Precision | World positions are plain JS numbers; drawing is shifted near zero | `O`, `recentre()` |
| Wind | Seven layers, 45 m apart, turning with height and drifting over land and time | `layerWind()`, `wind()` |
| Flight | Envelope heat gives lift; the balloon eases towards the local wind; ground contact adds friction | `fly()` |
| Sky | Colour keyframes by hour, sun, moon and stars | `DAY`, `daylight()` |
| Weather | Five states with smooth transitions; rain turns to snow where it is cold | `WEATHER`, `NEXT`, `stepWeather()` |
| Animals | Herds placed per chunk; they graze, look, walk and flee | `makeAnimal()`, `wildlife()`, `stepAnimal()` |

1 unit = 1 m. POC keys: Space burner, Shift vent, F fast-forward, C camera, N next weather, T skip two hours. `window.game` exposes internals for testing.

### Details that are easy to break in a port

- **Instanced plants share one geometry across chunks.** On unload, dispose only the chunk's terrain geometry and its instanced meshes, never the shared geometry.
- **Terrain vertices are jittered by a hash of their global grid index,** so neighbouring chunks meet. Vertical skirts hide the seams between detail levels.
- **`land()` returns one reused object.** Read what you need before calling it again.
- **Water lies at height 0 everywhere.** Lakes and rivers exist because the land dips below it.
- **Colours assume three.js r128 without colour management.** Newer releases change colour handling and light intensity, so an upgrade alters the look. Read the migration guide and compare screenshots.
- **`window.claude?.hot` calls** belong to the page the POC was hosted on. Remove them.

### Known gaps

- The balloon passes through trees and rocks.
- There is no sound, lasting save system, photo mode or landmarks.
- The seed is fixed in `CFG`. Weather changes and animal behaviour use `Math.random()`, so they are not reproducible.
- Everything sits in one closure with no automated tests.
- Frame rate has only been checked with software rendering, not on a real graphics card.

## Phases

Work on one phase at a time. At the end of each, stop, show me how to try it, and wait for my go-ahead.

### Phase 0: repo and port

- Set up TypeScript, Vite, three.js from npm, and Vitest. Propose alternatives only if you have a strong reason.
- Split the POC into modules, for example `flight`, `wind`, `world`, `biomes`, `sky`, `weather`, `animals`, `camera`, `ui`. Keep simulation code free of three.js so it can be tested without a browser.
- Use a fixed simulation time step, separate from drawing.
- Keep biomes, animals and weather as data files, not code branches.
- Accept numbers or text as a seed. Derive land, landmarks, starting place, wind, weather and rare animal rolls from the seed and game time, each from its own random stream, so adding a feature to one does not change the others. Small animal movements may stay random.
- Store the seed and a world generator version in every save, because changing the generator changes existing worlds.
- Write a short `CLAUDE.md` with the commands, architecture, conventions and the "Decided" list above. Add a `README.md`.
- Leave `poc/` untouched as the reference.

**Done when** the port looks and flies like the POC side by side, and tests cover the wind, flight and `land()` for a fixed seed, including that the same seed gives the same world.

### Phase 1: flight, the core

- Add basic saving: seed, generator version, position, heat, hour, weather and distance flown.
- Tune burner, vent, inertia and wind until flying is satisfying with nothing else to do.
- Make wind readable in the world, not only in the panel: streaks, clouds, birds, treetops, smoke.
- Add these three wind features. They are planned parts of the game, not throwaway prototypes. Build them in this order, and let me fly each before you start the next:
  1. **Valleys that channel wind:** near the ground, wind bends to follow the valley and speeds up in narrow passes.
  2. **Wind rivers:** narrow, fast, visible streams at a certain height that carry the player over long distances. Entering and leaving them takes skill.
  3. **Rising air over sunny slopes:** gentle lift that depends on sun, slope and hour, so morning, noon and night fly differently.
- Keep all of it readable and forgiving: a missed stream costs time, never the flight.
- Make landing and take-off feel good, with collisions for trees and rocks.
- Add sound: burner, wind and ambience by biome.

**Done when** I can choose a visible spot a few kilometres away, reach it using only height, and enjoy doing it.

### Phase 2: fantasy land and landmarks

- Keep the large biomes natural and varied. Put the fantasy into rare small biomes and landmarks, such as a glowing forest or a giant's skeleton. Propose a list with a one-line idea each before building.
- Add landmarks: rare, large, seeded places visible from far away, which give the player a reason to choose a wind. The same seed must always put them in the same place.
- Space them so there is usually something interesting in sight or on the horizon.

### Phase 3: animals

- Build a data-driven species system: biomes, hours, weather, herd size, behaviour, shyness and rarity.
- Include many species, from common to very rare, with some fantasy ones. For a very rare one, the place, hour and weather must fit first, then a chance roll decides. Tie that roll to the area and the game day, so flying back and forth cannot repeat it.
- Animals may still run when the balloon comes very low, as in the POC. Don't build a stealth system around it.

### Phase 4: photos

- Photo mode from the basket with aim, zoom and shutter.
- Detect what is in the frame: species or landmark, size in frame, visibility and behaviour.
- Rate each photo with 1 to 3 stars for size in frame, framing and what the animal is doing. No detailed score.
- A journal that keeps the best photo of each discovery. **Animals carry over** between worlds as one lifelong collection; **landmarks and visited places belong to each world.** Store the two separately.
- An animal not yet photographed shows as a dark silhouette. Its place, hour and weather appear after the first photo.
- Records, for example total distance, farthest point from the start, longest time without landing, and longest ride on a wind river. Propose the final list.

### Later, do not build yet

Fuel, balloon health, villages, and events on landing. Don't add placeholder systems for these. Just avoid design choices that would block them.

## Technical targets

These are proposals. Tell me if they are unrealistic.

- 60 fps at 1080p on a mid-range PC graphics card, with no visible hitch when new land appears.
- Memory stays flat during a simulated 60-minute flight. Add an automated test for this.
- If building chunks ever causes hitches, move `land()` and terrain building to a Web Worker.

## How to work

- Commit in small steps with clear messages. Use a branch per phase.
- Look at the result in a real browser after visual changes; don't rely on passing tests alone.
- Keep a debug panel in development builds: jump to a biome, set the hour and weather, fast-forward, show wind layers.
- Ask me when a choice affects how the game feels. Decide technical details yourself and tell me briefly.

## Start here

1. Read the POC and run it.
2. Tell me in a few lines what you would keep, change and watch out for.
3. Ask me any questions that would change Phase 0 or Phase 1.
4. Propose the Phase 0 plan and wait for my approval before writing code.
