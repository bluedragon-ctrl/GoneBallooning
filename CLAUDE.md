# Gone Ballooning

Browser game: a hot air balloon over an endless seeded low poly land. TypeScript, Vite, three.js, Vitest. Full brief: `docs/brief.md`. Roadmap: `docs/backlog.md`; its phases replace the ones in the brief. Work goes phase by phase, one branch per phase; stop after each and wait for the user's go-ahead.

## Commands

- `npm run dev`: game with debug panel; `window.game` exposes the simulation and view
- `npm test`: all tests; `npx vitest run tests/simulation.test.ts` for one file
- `npm run typecheck`, `npm run build`, `npm run preview`
- `node scripts/survey-land.mjs <folder> [seed ...]`: measures the land and draws a map of each world; use it when tuning the generator
- `/preview/` on the dev server: pictures of draft models from `preview/`, for the user's approval. Never part of the build, and nothing in `src/` may import it.
- `npm run record-poc`: records reference numbers from the POC again (only if the script changes)

## Architecture

- `src/config.ts`: main tuning numbers. Those of wind, weather and all sights in the air are in `src/data/windAndWeather.ts`, with the kinds of weather and the names of the wind effects; `CFG` takes them in, so they are read as `CFG.wind` and so on. `src/data/`: biomes, small biomes, species, weather, light. Add content there, not as code branches.
- Settings that belong together are in one file each, whose top lists where the formulas and the drawing are: `windAndWeather.ts` (wind, weather, mist, haze, sights in the air), `light.ts` (sky colours, day and night, everything that glows), `fires.ts` (kinds of fire, smoke), `smallLife.ts` (birds, butterflies and wisps that are only drawn: how many, where, when). Put a new number of that sort there, not into the drawing code. When small animals are out follows from `src/sim/daylight.ts` for all of them.
- `src/data/generator.ts`: all numbers of the world generator, with comments. The formulas are in `src/sim/land.ts`, which works out the large shapes on a 30 m map and adds detail on top. Side rivers and streams (`digBranches`) are found by where they join, and each is walked once to see how far it can reach; `tests/generator.test.ts` checks the rules, such as marshes near water and cold around mountains. Peaks must stay below the wind rivers (`CFG.rivers.heights`).
- `src/sim/`: the whole game without drawing. **Never import three.js or touch the DOM here.** `Simulation.step()` always advances `CFG.step` seconds.
- `src/sim/flight.ts` also handles ground, water and the anchor; `src/sim/obstacles.ts` handles trees and rocks, with shapes from `src/data/plants.ts`. Change a plant model and its shape together. The balloon's own size, drawn and felt, is in `src/data/balloon.ts`.
- `src/data/plants.ts`: all facts about each plant and rock but its model: solid shape, size group, how far it bends, shadow, room. What grows where is in `src/data/biomes.ts`; models are in `src/render/plants/`, one file per biome, with helpers in `parts.ts` and the finished geometry in `models.ts`.
- `src/render/`: draws a `Simulation`, reads it and never changes it. `Frame` carries what modules need per frame.
- Wind cues in `src/render/` (`streaks`, `flocks`, `soarers`, `smokeView`, the smoke and flames of landmarks, `ribbons` on cairns and snowmen, `prayerFlags`, clouds in `weatherView`, plants in `sway`) always show the simulation's wind at their own height. Read it with `sim.windAt()`, which includes what the land does to it (`src/sim/relief.ts`: valleys, passes, lift, and air warmed by `src/sim/sun.ts` over sunny slopes) and the wind rivers, which win over both (`src/sim/rivers.ts`, drawn by `riverView`); `sim.wind` is only the free wind. `sway` keeps a map of the wind at the ground around the balloon.
- `src/render/fireView.ts`: all open fires of landmarks (`fires`, each with a `kind` from `src/data/fires.ts`) and their light at night, in two draw calls; flames bend with the wind at their place.
- `src/render/snowDrift.ts`: snow that drifts low over the Snowfield with the wind at the ground. A small biome with `ice`, `rings` or `steam` in `src/data/biomes.ts` is a frozen lake or a hot spring; `herdShare` makes a biome emptier of animals.
- Lakes and rivers: bays, islands, river mouths, sandbanks and banks are `lakes`, `rivers` and `banks` in `src/data/generator.ts`; how much cliff, gravel and reeds a biome has, and the colours of its water, are `banks` and `water` in `src/data/biomes.ts`. `Land.at()` gives `rock`, `gravel` and `reeds` for a bank; `sim/plants.ts` puts reeds and boulders there (`addShores`). The colour of the water is that of its bed, painted in `render/terrain.ts` and seen through the surface; `render/water.ts` draws the surface, the wind on it (`waterWind` in `src/data/windAndWeather.ts`) and the shine of sun and moon.
- Fish: `src/data/fish.ts` says which schools there are, where, and how they jump; `src/data/fishLooks.ts` has shapes and colours; `src/sim/fish.ts` finds their places and loops from the seed, always one at landmarks on the water. They follow `sim.time` alone and are never saved. `render/fishView.ts` draws them, bent by a shader, and the giant fish of `GIANTS` (`deep` in a species: metres below the surface; the balloon floats over them). The long neck rises as the balloon comes near, `poseLongNeck` in `render/animalView.ts`.
- Animals of the shores: `src/data/shores.ts` says which herds live at which water and in which biome, and has the numbers of beaver lodges and fishing eagles; `src/sim/shores.ts` finds the places, with a stream of its own, so that the herds of the land stay as they are. They live in `sim/animals.ts` (`populateShores`): `dives` slips into the water and under (`stepDive`), `flock` in `flies` makes a herd go up as one. The eagle is only drawn, `fishing()` in `sim/shores.ts` gives its flight from `sim.time`; `render/shoreView.ts` draws it and the lodges, `render/fishView.ts` all splashes and rings.
- The Marshes are a small biome with `patches` and `mud` in `src/data/biomes.ts`; their ground, with pools and in a great marsh a maze of channels, is `marsh` in `src/data/generator.ts` (`marshFloor` in `sim/land.ts`). `between` on a plant names the heights it grows at. A species with `swims` lives on water (ducks, the lantern beast), and `lowest` is then the highest ground under it. `render/marshView.ts` draws fireflies and giant water lilies, whose places come from `src/sim/lilies.ts`. Their mist: `marshMist` in `src/data/windAndWeather.ts`; `src/sim/marshAir.ts` chooses the nights with green mist, `render/haze.ts` draws banks and green, `render/marshMist.ts` the drift and the wisps.
- The Mountains have zones by height, `patches` with `byHeight` in `src/data/biomes.ts`: bare rock, broken stone, high meadows, wooded foot, measured from the snow line (`src/sim/snow.ts`), which lies higher in warm land. Herds name their zones with `patches`. The foothills belong to the biome where they are strong enough (`mountains.foothills.from`).
- `src/sim/falls.ts`: mountain streams with their waterfalls, some from a mountain lake. Each follows the slope of the bare land down to a river or lake, is cut into quiet steps and falls, and then shapes the land around it (`waterfalls` in `src/data/generator.ts`). `render/fallsView.ts` draws water, cliffs, the spray that drifts with the wind, and a rainbow where a real one would stand. The ground is drawn a little behind each cliff (`Land.at(x, z, true)`), because its mesh is too coarse for one; the balloon feels the cliff itself (`stopAtFall`). Chunks with such water are drawn one step finer. Finding falls is slow, so searches over large areas (landmarks, giants, the start) use `land.bare` and check only the place they pick with `land.untouched()`.
- `src/sim/mountainAir.ts`: when the sights of the mountain air show; none moves the balloon. `src/sim/peaks.ts` finds the tops. `render/peakView.ts` draws snow plumes and cloud caps, `render/mistShadow.ts` the balloon's shadow with rings on thick mist; the sea of mist in the valleys is part of `groundMist.ts`, the pink light on high ground part of `haze.ts`.
- `src/render/haze.ts` adds low mist to the fog shader. `src/render/groundMist.ts` keeps a map around the balloon of where it lies and how thick it is; a biome with `mist` in `src/data/biomes.ts` has it on the ground, all others at water level.
- `src/data/coats.ts`: the named colours of each animal model, and in `AIR_COATS` those of birds that are only drawn. A species changes them with `colors`; `coats` gives it several looks, and `sizes` lets its animals differ in size. Both come from where the animal is first met, not from the stream of the herds.
- `src/data/animals.ts`: species, `HERDS` (which herds a biome has, with odds and hours) and `GIANTS`, very rare animals with fixed places in the world that rest until the balloon comes near. Shapes are in `render/animals/`, grouped by kind of animal, with helpers in `parts.ts` and the list of makers in `models.ts`; poses in `render/animalView.ts`, with the numbers of each model beside it (`moves`). A giant with `herd` is a whole herd that shows from as far (centaurs, mammoths), and `share` makes one rarer still (legendary). The earth serpent (`long`) remembers where its head has been, `trail` in `sim/animals.ts`; `render/serpentView.ts` bends its model along it. Capercaillies and black grouse (`flies`) flee through the air, ground squirrels and marmots (`digs`) into their burrows; the griffin (`soars`, `ledge`) circles around the balloon and glides home, `stepSoaring`, and never touches it: `stepFlight` and `stepBurrow` in `sim/animals.ts`.
- Landmarks: `src/data/landmarks.ts` lists them, `src/data/blocks.ts` has the pieces they are made of, and `src/data/wildwood.ts`, `src/data/pinewood.ts`, `src/data/heathland.ts`, `src/data/steppeland.ts`, `src/data/snowland.ts`, `src/data/mountland.ts` and `src/data/lakeland.ts` the large ones of the Wild wood, the Pine forest, the Heath, the Dry steppe, the Snowfield, the Mountains, and the lakes and rivers. `against` puts one with its back to a hillside (cliff monastery, dwarf gate). `place: 'pool'` puts one around a forest pool as it lies, `place: 'marsh'` one in the shallow water of a marsh (`src/data/marshland.ts`). `place: 'shore'` puts one in the water with the shore behind it (fishing hut), `'shoal'` one on a sandbank or flat shore (shipwreck); `needs` names places in the model where the ground must lie between two heights. `waterTries` in `CFG.landmarks` gives rare ones on water more looks. `windows` in `glow` makes shining parts dark by day. `logs` are lying trunks, only drawn, with blocks hidden inside that stop the balloon. The legendary ones share one place per 10 km, all kinds together (decided by the user).
- `src/sim/flowers.ts`: flower fields, in meadows and high in the Mountains, which also tint the ground (`render/terrain.ts`) so that they show from the air. Landmarks can bring plants (`gardens`), animals (`pen`), and things that are only drawn (`chalk`, `glow`, `wheel`, `butterflies`, `nest`), all as fields in `src/data/landmarks.ts`. `SOARERS.eagles` in `src/data/smallLife.ts` says where the birds of `soarers` are golden eagles. `render/birdView.ts`: storks at nests, and skylarks that hover against the wind over flower fields. `render/woodBirds.ts`: jays and owls in the treetops of the Wild wood, ravens at landmarks with `ravens`. `render/starlings.ts` and `render/wisps.ts`: starlings over the Heath at dusk, lights over the pools of its birch dells on clear nights.
- Drawing is limited by the number of draw calls, not triangles. `farLand` joins all chunks beyond `CFG.world.near` into blocks, `crowd` draws moving models (animals, flocks) part by part; add new herds and flocks there. Plants are most of the triangles: each has up to three versions by distance, `unseen` leaves out facets hidden inside other parts, and `plantMesh` gives each mesh tight bounds so that shadow zones skip it. New plants and animals: skill `create-plant-or-animal`. Never give one material to both instanced and single meshes (`render/stage.ts`). Clouds and smoke read the wind only every few frames; both are drawn by `puffs`, which gives each puff its own colour and far ones fewer facets.
- Shadows come in three steps, `CFG.shadows`. High uses `render/softShadows.ts`, which extends a shader of three.js; look at it after updating three.js.
- `src/sound/`: burner, vent, wind, waterfalls and the frogs of the Marshes, made in code, no audio files. Reads a `Simulation` and never changes it. `levels.ts` decides what is heard, `voices.ts` how it sounds; the mix is `CFG.sound`. The wind heard is the simulation's wind at the ear.
- `src/ui/`: HTML panels, input, seed dialog, debug panel (loaded in development, from the settings, or with `?debug`).
- `src/ui/settings.ts`: the player's choices, the same in every world. How far to draw comes from `Frame.reach`, never straight from `CFG.world.view`, which is the most it can be.
- `src/ui/saves.ts`: one journey per world in browser storage, autosave, and which world to open. The format is in `src/sim/save.ts`.
- `src/main.ts`: fixed-step loop; drawing blends between the last two steps.

## Conventions

- Rules of wind and weather: `docs/wind-and-weather.md` is the single source, also for texts shown to the player. Change it in the same commit as the behaviour. It names settings; the numbers are in `src/data/windAndWeather.ts`.
- 1 unit = 1 m. Water lies at height 0; lakes exist because the land dips below it. Only mountain lakes and streams (`src/sim/falls.ts`) lie higher: `Land.at().water` is the height of the water at a place, and `Land.footing()` says how high dry ground lies or how deep it is under any water. Use these, never compare a height with 0.
- `Land.at()` returns one reused object. Read what you need before calling it again.
- Randomness: each system draws from its own `new Stream(seed, 'name')`. A new system gets a new name and never draws from another's. Only decoration may use `Math.random()`.
- Everything that depends on time uses `sim.time` (seconds since the world began), never wall clock. Hour and day come from `sim/time.ts`.
- Changing what a seed generates (noise, streams, land, biomes, sites, plants) breaks existing worlds: raise `GENERATOR_VERSION` in `sim/save.ts` and update the snapshot in `tests/simulation.test.ts`.
- `tests/poc-parity.test.ts` keeps the wind formulas equal to the POC; land and flight have moved on. When a phase changes a formula on purpose, retire that part of the test.
- Browser storage keys start with `gone-ballooning/`. Go through `SaveStore`, which never throws. When `SaveData` changes, raise `SAVE_FORMAT` and keep reading older saves.
- Plant, water and animal geometry is shared. On chunk unload dispose only the chunk's terrain geometry and its instanced meshes.
- World positions are plain numbers; drawn positions are relative to `origin`.
- `merge()` in `render/geometry.ts` shades the facets of a model, and each model starts the same sequence. The order of blocks in a landmark still matters: rough blocks take their shape from their number.
- Colours are used without colour management and lights carry a factor of pi, see `render/stage.ts`. Import that file before anything that makes a colour.
- Look at the result in a real browser after visual changes.
- Leave `poc/` untouched.

## Decided: do not change without asking the user

- No direct steering. The player only heats and vents; sideways movement comes only from the wind.
- Wind streams by altitude; choosing a height is how you steer.
- Low poly look: flat-shaded facets, models generated in code.
- Endless world from a seed, in chunks. A flight of 60 minutes or more in one direction must work.
- One world per seed. A new game gets a random seed, or the player types one. The seed is shown.
- Trees and animals may despawn behind the player and be generated fresh.
- The world feels vast and open: large biomes that vary in size, long mountain ranges, large lakes, broad rivers, and rare extremes. What lies where follows natural logic.
- Large biomes plus small ones inside them: ponds and marshes now, villages later.
- One endless journey: save at any time, also in mid-air. Landing does not end the game.
- Pull onward: journal, landmarks, distance and records. No quests or photo requests.
- Day and night cycle, and weather.
- Grounded land with rare wonders.
- A relaxing travel game. What keeps the player interested is exploration and discovery, not challenging mechanics. That takes plenty of varied content: land from the generator, plants, animals and landmarks come before new mechanics. This is the general rule for all future work.
- Calm but skilful flight, not a strict simulation. Flight feel wins over other features.
- Rare animals depend on place, time, weather and chance. No clue trails, no stealth mechanic.
- PC first: keyboard and mouse.
- Clear-day view range of about 2.5 km, from Phase 1 on. The player can lower it in the settings, not raise it.
- Tunable burner: the player raises and lowers its strength gradually (Phase 1).
- Keep the screen free for the view: few texts and panels. Buttons are icons with a tooltip and an `aria-label`; anything not needed while flying goes into a window or the settings.
- Full wind panel by default; a key or the settings hide it.
- Skipping time comes later, while landed. Until then time controls are debug only.
- Performance and visuals are tuned later, when they become an issue.
- First hosting: GitHub Pages, so static files only and saves in the browser.
- Every new animal and landmark is shown to the user as a picture first. It goes into the game only after they approve how it looks.

Ask the user when a choice affects how the game feels. Decide technical details yourself and say so briefly.
