# Gone Ballooning

Browser game: a hot air balloon over an endless seeded low poly land. TypeScript, Vite, three.js, Vitest. Roadmap: `docs/backlog.md`. `docs/brief.md` is the prompt the project began with; where it differs, this file and the backlog are right. Work goes step by step, each on its own branch; stop after each and wait for the user's go-ahead.

## Commands

- `npm run dev`: game with debug panel; `window.game` has the simulation (`sim`), the view and tools such as `goTo('Heath')`
- `npm test`: all tests, takes several minutes; `npx vitest run tests/simulation.test.ts` for one file
- `npm run typecheck`, `npm run build`, `npm run preview`
- `node scripts/survey-land.mjs <folder> [seed ...]`: measures the land and draws a map of each world; use it when tuning the generator
- `/preview/` on the dev server: pictures of draft models from `preview/`, for the user's approval; `/preview/calls.html`: animal calls to listen to, drafts from `preview/calls.ts` and those in the game. Never part of the build, and nothing in `src/` may import it.
- `npm run record-poc`: records reference numbers from the POC again (only if the script changes)

## Architecture

Each file says at its top or beside its parts what it does and how. This is the map, with what the code alone does not tell.

### Data: `src/config.ts` and `src/data/`

Add content here, not as code branches. The top of the larger files lists where the formulas and the drawing are.

- `config.ts`: main tuning numbers, `CFG`. Wind, weather and all sights in the air are in `windAndWeather.ts` and read as `CFG.wind` and so on.
- `light.ts`: sky colours, day and night, everything that glows. `fires.ts`: fire and smoke. `nightSky.ts`: the night sky. `smallLife.ts`: birds, butterflies and lights that are only drawn, and the birds that show the wind. Put a new number of these sorts there, not into the drawing code.
- `generator.ts`: all numbers of the land. Peaks must stay below the wind rivers (`CFG.rivers.heights`).
- `biomes.ts`: large and small biomes, their ground, water, banks, air, mist and what grows there. `plants.ts`: all facts about a plant or rock but its model. Change a model and its solid shape together.
- `animals.ts`: species, `HERDS` and the very rare `GIANTS`; `coats.ts`: their colours; `shores.ts`: herds at the water; `fish.ts`, `fishLooks.ts`: fish; `calls.ts`: which animals call. Coat and size come from where an animal is first met, never from the stream of the herds.
- `landmarks.ts`: the list of landmarks and all fields they can have; `blocks.ts`: the pieces they are made of; `scale.ts`: sizes. The large ones have a file per land: `wildwood.ts`, `pinewood.ts`, `heathland.ts`, `steppeland.ts`, `snowland.ts`, `mountland.ts`, `marshland.ts`, `lakeland.ts`; bridges, mills and other buildings in the look of the villages are in `countryside.ts`, the castle ruins in `castle.ts`, the elven village in `elven.ts`, the lake palace in `waterCastle.ts`, the cliff monastery in `monastery.ts`, the abbey and the leaning tower in `ruins.ts`. Buildings of people look medieval like the villages (decided by the user): their beams, roofs and windows are in `timber.ts`. The elven village (`elven.ts`) has a look of its own, without people for now (decided by the user). Legendary ones share one place per 10 km, all kinds together (decided by the user).
- `villages.ts`: how often villages lie in which land, how large they are, and their buildings. One medieval style for Meadow, Wild wood and Pine forest, in the woods in a clearing and always with a bell tower without signs, hidden until one is close (all decided by the user). Up to 13,000 facets for buildings and ground of one. Fruit trees and crops are plants. When people rise, cook and go to bed is in `VILLAGE_DAY`.
- `villagers.ts`: the people of the villages, their clothes and day (`LIVES`), and the animals they keep, which are species in `animals.ts`. Looks approved by the user; no cats.
- `photos.ts`: what a photo recognises, its rules for the stars, and the size of each animal model. A new body needs its size there, a new young animal its place in `YOUNG`.
- `records.ts`: when a flight begins and ends, and from where on records are told.
- `hints.ts`: every hint of the game, its text and, for those shown in flight, when it comes and for how long. New hints go here. A hint stays its time, and nothing the player does ends it; the journal shows all of them on its own page, also those not yet told (decided by the user).
- `landing.ts`: the landing screen. A new species needs a name in its list of herds, or a place in `RARE_ANIMALS`.

New plants and animals: skill `create-plant-or-animal`. New landmarks: skill `create-landmark`.

### Simulation: `src/sim/`

The whole game without drawing. **Never import three.js or touch the DOM here.** `Simulation.step()` always advances `CFG.step` seconds. On the landing screen `sim.rest()` takes its place: the flight stands still, clock and weather go on.

- **Wind:** `sim.windAt()` is the wind at a place, with all that the land and the wind rivers do to it; `sim.wind` is only the free wind; `sim.treetopWind()` is that at the height of treetops. How they combine: `docs/wind-bible.md`.
- **Land:** `land.ts` works out the large shapes on a 30 m map and adds detail on top. `falls.ts` adds mountain streams with waterfalls and shapes the land around them. Finding falls is slow, so searches over large areas use `land.bare` and check only the place they pick with `land.untouched()`. `Land.at(x, z, true)` is the ground as drawn, a little behind each cliff; the balloon feels the cliff itself (`stopAtFall`).
- **Highland:** snow lies only on highland beside the ranges, 80 m up, with a cool belt around it, no small patches, and canyons where rivers cross (all decided by the user). `Land` works it out on coarse maps (`Cold` in `land.ts`). `Land.at().lift` is how far it lifts a place and `level` the height a small biome there lies at: measure heights of plants, animals or ice from these.
- **Dry steppe:** lies away from water: hardly any lakes, no side rivers or streams, and a green valley about 600 m wide on each side of the large rivers that cross it; salt lakes are its own water. Pelicans live there and at lakes in the green land up to 1 km from the steppe (all decided by the user). Numbers in `dryLand` in `generator.ts`.
- **Flight:** `flight.ts`, with ground, water and the anchor. `obstacles.ts`: trees, rocks and landmarks as the balloon feels them.
- **Villages:** `villages.ts` finds the place, `villagePlan.ts` lays out roads, houses, fields and orchards there. They give way to landmarks and never move one. `villageLife.ts` says when hearths smoke and windows are lit, from the village and the hour alone. `villageFolk.ts` moves people and animals there, along ways found by `villageWays.ts`; they exist only near the balloon, are never saved and never move it. `landmarks.covers()` without a list and `landmarks.built()` include them, so ask these for anything that must keep out of buildings.
- **Animals:** `animals.ts` for all that can be met, also at shores (places from `shores.ts`). `travels.ts` decides where herds go and who follows whom (`travels` of each species); giants, penned flocks and animals bound to a burrow or den do not travel. `outings.ts` is what the latter do instead: vanish in burrows, swim out and dive (`outings` of each species). `flights.ts` takes birds through the air from one water or feeding place to another and back to their roosts (`flights` of each species; a flock with one that cannot fly, such as swans with young, stays); fleeing through the air is still in `animals.ts`. Schools of fish (`fish.ts`) go about like herds: they stay in a loop, swim along the water to another one and come back the same way (`travels` of each kind in `src/data/fish.ts`); those at landmarks stay. They, fishing eagles and all sights of the sky follow from the seed and `sim.time` alone and are never saved.
- **Birds that show the air:** `airBirds.ts`, flocks that fly with the wind and birds that circle in rising air. They are part of the simulation so that glass and photos know them; the other small birds are only drawn. `wanderers.ts` adds single birds that never land and do not show the wind (albatross, bearded vulture, red kite, snow petrel; their looks approved by the user), numbers in `WANDERERS` in `smallLife.ts`.
- **Burner noise** (`burnerNoise.ts`, numbers in `BURNER_NOISE` in `src/data/balloon.ts`): a strong blast makes those on the ground look up. Only a glance, never a reason to flee.
- **Small birds** (`smallBirds.ts`): where storks at nests, ravens, skylarks, jays, owls and starlings are, so that photos and drawing see the same.
- **Photos:** `recognise.ts` tells what is in a photo, from the simulation alone, when the shutter is pressed. Where each fish of a school swims and jumps is worked out in `fish.ts`, for photos and drawing alike. Decided by the user: 1 to 3 stars by size in the picture, zoom counts; one less if cut off or partly hidden, one more for a special moment; landmarks and giants get the third star only from close by; sights of the night sky have a name but no stars, constellations only when they are in the picture as a whole, single stars never; nothing shows while the player aims.
- **Sights** that never move the balloon: `aurora.ts`, `marshAir.ts`, `mountainAir.ts`, `nightSky.ts`, `showers.ts` (far rain, lightning, rainbows: they have a direction but no place).

### Drawing: `src/render/`

Draws a `Simulation`, reads it and never changes it. `Frame` carries what modules need per frame.

- **Wind cues** always show the simulation's wind at their own height: read it with `sim.windAt()`. `airPaths` draws short ribbons in the free wind and long ones only where the land shapes it; what blows about near the ground is in `blownLeaves.ts` (also the leaves of a gust front) and `groundDrift.ts`; the ribbons of `riverView` look like those of `airPaths` but are longer and in bundles. The colour of the air never tells its kind (all decided by the user).
- **Looking glass** (`glass.ts`): magnifies by a narrower field of view. Decided by the user:
  - It holds on to the place or animal it is aimed at, but never moves it to the middle by itself.
  - The camera stays at the balloon instead of moving closer, so far things keep their haze.
  - Any change of view keeps the same thing in the middle of the picture (`pitchTo` in `cameraRig.ts`).
  - The balloon itself is not drawn in the glass, only its shadow.
  - It zooms closer than the camera: 8 times against 6.
- **Camera** (`photo.ts`, `src/ui/camera.ts`): a view of its own, aimed by the same `Glass`. Decided by the user: photos are always 3:2, whatever the screen, and the flight goes on while one is taken; a finished photo looks like an instant photo, with its caption and buttons on it and no window around it. Files are saved without the frame. A photo is drawn once more at its own size, so it does not depend on the screen. Ask `isHeld(view)` for what glass and camera share.
- `Frame.glass` says where the glass or camera looks: land, plants and shadows are drawn there as detailed as if the balloon were so many times closer. Whatever ends at a distance should end `closerIn(f)` times farther away.
- **Night sky** (`nightSky/`). Decided by the user: the same zoom for land and sky, no lines between the stars of a figure, which share a size and a tint instead, no creatures in the sky, black holes only in about one world in five, planets that show their surface only near the most zoom and fill no more than a quarter of the opening.
- **Rain, snow and frost on the balloon** (`balloonCoat.ts`): its looks are in `COAT` in `src/data/balloon.ts`, its rules in `docs/weather.md`.
- **Damage of the balloon** (`src/sim/damage.ts`, `damageView.ts`), numbers in `DAMAGE` in `src/data/balloon.ts`. Decided by the user: 100 points, only a look without effect on the flight, the worst look for the last 10; dragging through trees costs little; repaired only by the button on the landing screen, an hour for 10 points, and then without a trace.
- **Haze and mist:** `haze.ts` extends the fog shader of three.js, `softShadows.ts` its shadow shader (high setting). Look at both after updating three.js.
- **Dithering** (`dither.ts`): new shaders with soft gradients should end with `dithered()`. `WorldView.touches` lets the debug panel switch it, the sun flare and the sunbeams off.
- **Cloud shadows** (`cloudShadows.ts`): the light shader of three.js is extended too, so every material that the sun lights gets them. Give one the define `NO_CLOUD_SHADOW` to leave it out.
- **Lightning** (`lightning.ts`): flashes can harm some people. Keep them soft, never more than two in a second, none while the clock runs fast, and all of them behind the one setting.
- **Villages** (`villageView.ts`): two meshes each, one for all that stands and one for fields and paths, built in pieces while still far away; washing (`washing.ts`) is apart, and the lit windows of all villages with their light are two instanced meshes (`villageLights.ts`). The smoke is in `smokeView.ts`. People are in `folkView.ts`; village animals are drawn and recognised like wild herds.
- **Water:** its colour is that of its bed, painted in `terrain.ts` and seen through the surface of `water.ts`.
- **Cost:** drawing is limited by the number of draw calls, not triangles, and most triangles are plants. `farLand` joins all chunks beyond `CFG.world.near` into blocks, `crowd` draws moving models part by part (add new herds and flocks there), `puffs` draws clouds and smoke. Never give one material to both instanced and single meshes (`stage.ts`).
- **Shadows of plants** come from simpler geometry: `plantMeshes` adds a second mesh on `SHADOW_LAYER`, which only the light sees.
- **Nothing jumps:** what appears or ends at a distance fades, shrinks or grows, before its chunk changes detail (`sway.ts`).
- How far to draw comes from `Frame.reach`, never straight from `CFG.world.view`, which is the most it can be.

### Sound and interface

- `src/sound/`: all made in code, no audio files. Reads a `Simulation` and never changes it. `levels.ts` decides what is heard, `voices.ts` how it sounds; the mix is `CFG.sound`. Animal calls: `callers.ts` picks who calls, only animals that are really there; `callSounds.ts` has the calls, made in a worker because some take long enough to make the picture stutter. The bells of the villages (`bells.ts`, hours in `BELLS` in `villages.ts`) are played like calls; only at 6, 9, 12, 15 and 18 and once in the evening, decided by the user.
- `src/ui/`: HTML panels, input, seed dialog, landing screen (opens when the anchor drops, decided by the user), debug panel (loaded in development, from the settings, or with `?debug`).
- `src/ui/touch.ts`: touch controls do what the keys do, through `Input`. The burner slider is also there for the mouse, and one button opens the window to save, load and start a new world (both decided by the user). Any text that names a key needs a second wording for touch; `touch-only` and `keys-only` in `index.html` show what belongs to one of them. Decided by the user: no buttons for full burner and camera there; the view button also leads to the camera, and the journal has a button.
- `src/ui/settings.ts`: the player's choices, the same in every world. `src/ui/saves.ts`: one journey per world in browser storage; the format is in `src/sim/save.ts`.
- `src/ui/photos.ts`: photos of all worlds in IndexedDB, because the storage of the journeys is too small; `src/ui/album.ts` shows them. Kept are the newest 100 and all favourites (decided by the user). What is known about a photo lies apart from its picture; when that changes, keep reading older ones. What was recognised is kept by id (`subjects`), so never give an id of an animal, landmark or sight another meaning.
- **Journal:** one for all worlds, in the same database, with its own copies of the best photos (`Entry` in `photos.ts`); the album window shows it. Decided by the user: only what is found and how many there are, never what is missing (the page of hints shows all of them); a herd is one discovery; a photo the player chose is never replaced; "Rare" and "Legendary" are told as words, common not at all (`rarityOf`). `src/ui/photoFile.ts` puts album and journal into the file of a journey; loading only adds.
- **Records:** one set for all worlds. `src/sim/trip.ts` follows the flight that goes on and is part of the save, `src/sim/records.ts` holds the best and its format, `src/ui/recordBook.ts` compares, words and keeps them; numbers are in `src/data/records.ts`. Decided by the user: distance flown, farthest point from the start, longest flight, longest ride on a wind river, top speed, greatest height (above water level), highest landing. They show on the fourth page of the journal; a new one says nothing during the flight, only the landing screen tells a longest flight, river ride or highest landing that beats an earlier one. They are in the file of a journey, and adding records never lowers one.
- `src/ui/opening.ts`: the starting screen (its look decided by the user). It stands in `index.html` and moves by CSS alone, so it shows before any script runs and stays alive while the page is busy. Behind it `WorldView.opening()` builds land in pieces up to `CFG.world.first`; the haze then opens for the rest. Controls, clock, sound and saving begin only when it leaves.
- `src/main.ts`: fixed-step loop; drawing blends between the last two steps.

## Conventions

- Wind: `docs/wind-bible.md` is the single source. Every detail about wind goes there and nowhere else, built or planned, also texts shown to the player (decided by the user). Read it before any work on wind, write a new wish there before building it, and change it in the same commit as the behaviour. `docs/weather.md` is the same for weather, mist, thin air and sights in the air. Both name settings; the numbers are in `src/data/windAndWeather.ts`. The hints in `src/data/hints.ts` repeat some of them.
- 1 unit = 1 m. Water lies at height 0; lakes exist because the land dips below it. Only mountain lakes and streams (`src/sim/falls.ts`) and the frozen lakes and hot springs of the highland lie higher: `Land.at().water` is the height of the water at a place, and `Land.footing()` says how high dry ground lies or how deep it is under any water. Use these, never compare a height with 0.
- `Land.at()` returns one reused object. Read what you need before calling it again.
- Randomness: each system draws from its own `Stream`, made with `stream('name')` in the constructor of `Simulation`. A new system gets a new name and never draws from another's. Only decoration may use `Math.random()`.
- Land is built in small pieces over several frames, by generators (`Pieces` in `src/sim/pieces.ts`): ground, plants, then the whole chunk at once. Others use the land in between, so read `Land.at()` again after every `yield`.
- Things that lie one to a map cell are remembered in `CellMap` or `Recent.of` (`src/sim/recent.ts`); ground on a circle is read with `circleOf`, a pick by shares made with `pickBy`. Cloth that streams at a landmark extends `Streamers` (`src/render/streamers.ts`), instanced meshes written anew each frame go in with `addEmpty`, and ribbons in the air with `veilMesh`. Use these instead of writing the same again.
- Everything that depends on time uses `sim.time` (seconds since the world began), never wall clock. Hour and day come from `sim/time.ts`.
- Changing what a seed generates (noise, streams, land, biomes, sites, plants) breaks existing worlds: raise `GENERATOR_VERSION` in `sim/save.ts` and update the snapshot in `tests/simulation.test.ts`.
- `tests/poc-parity.test.ts` keeps the wind formulas equal to the POC; land and flight have moved on. When a wind formula is changed on purpose, retire the test.
- Browser storage keys start with `gone-ballooning/`. Go through `SaveStore`, or `PhotoStore` for photos, which never throw. When `SaveData` changes, raise `SAVE_FORMAT` and keep reading older saves.
- Plant, water and animal geometry is shared. On chunk unload dispose only the chunk's terrain geometry and its instanced meshes.
- World positions are plain numbers; drawn positions are relative to `origin`.
- `merge()` in `render/geometry.ts` shades the facets of a model, and each model starts the same sequence. The order of blocks in a landmark still matters: rough blocks take their shape from their number.
- Colours are used without colour management and lights carry a factor of pi, see `render/stage.ts`. Import that file before anything that makes a colour.
- Look at the result in a real browser after visual changes.
- Leave `poc/` untouched.

## Decided: do not change without asking the user

- No direct steering. The player only heats, with a lever that stays where it is set, and vents. Sideways movement comes only from the wind, which blows differently at every height: choosing a height is how you steer.
- Low poly look: flat-shaded facets, models generated in code.
- Endless world from a seed, in chunks. A flight of 60 minutes or more in one direction must work.
- One world per seed. A new game gets a random seed, or the player types one. The seed is shown.
- Trees and animals may despawn behind the player and be generated fresh.
- The world feels vast and open: large biomes that vary in size, long mountain ranges, large lakes, broad rivers, and rare extremes, with small biomes inside the large ones. What lies where follows natural logic.
- One endless journey: save at any time, also in mid-air. Landing does not end the game.
- Pull onward: journal, landmarks, distance and records. No photo requests, and no quests but one kind: optional post deliveries are allowed, without deadlines, markers or penalties.
- Grounded land with rare wonders.
- A relaxing travel game. What keeps the player interested is exploration and discovery, not challenging mechanics. That takes plenty of varied content: land from the generator, plants, animals and landmarks come before new mechanics. This is the general rule for all future work.
- Calm but skilful flight, not a strict simulation. Flight feel wins over other features.
- New wind and weather effects may bring the balloon down to the ground, as long as the player can hold against them with the burner. No rule that an effect never forces a landing.
- Rare animals depend on place, time, weather and chance. No clue trails, no stealth mechanic.
- PC first: keyboard and mouse. Phones and tablets can play too; not every control needs to be there.
- Clear-day view range of about 2.5 km. The player can lower it in the settings, not raise it.
- Keep the screen free for the view: few texts and panels. Buttons are icons with a tooltip and an `aria-label`; anything not needed while flying goes into a window or the settings.
- Full wind panel by default, which a key or the settings hide; with touch controls it is closed at first.
- Time can only be skipped on the landing screen, while landed. All other time controls are debug only. Rare landmarks far off are only hinted at there, and rare animals without a direction.
- Hosted on GitHub Pages, so static files only and saves in the browser.
- Every new animal and landmark is shown to the user as a picture first. It goes into the game only after they approve how it looks.
- Every new animal call is heard and approved by the user first, on the listening page. No recordings in the game; one may be measured as a model.

Ask the user when a choice affects how the game feels. Decide technical details yourself and say so briefly.
