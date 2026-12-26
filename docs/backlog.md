# Backlog

The roadmap to release 1.0: what is done and what comes next, in order. These phases replace the ones in [brief.md](brief.md), which still describes many of the features in more detail. Each step is flown and approved by the user before the next one begins. Steps keep their numbers when they move. The rules of all wind and weather effects are in [wind-and-weather.md](wind-and-weather.md); a step that changes them updates that file.

## Phase 0: repo and port

- [x] Port of the proof of concept, tests, publishing to GitHub Pages

## Phase 1: flight model

- [x] **1. Saving and the 2.5 km view.** One journey per world, autosave, files. Only clear days show the full distance; mist and storm close in, sky included.
- [x] **2. Tunable burner and flight feel.** W/S move a lever that stays where it is set, Space gives a full blast, Shift vents. Each lever position belongs to a height, and a line on the gauge marks the one that keeps level. Heat fades fast: the balloon climbs another 55 m after an 11 s burn, where it was 128 m. Chosen by the user from four versions.
- [x] **3. Wind readable in the world.** Clouds, four flocks of birds, leaning plants with gusts, and streaks each show the wind at their own height. Smoke bends at every wind layer. It came from lone camps until the user had them removed in phase 3; now it rises from landmarks.
- [x] **4. Valleys that channel wind.** Near the ground it follows the valley and speeds up in narrow passes. Added at the user's wish: air rises up mountain sides facing the wind and sinks, more gently, behind them. The user flew it and kept the strength of the lift.
- [x] **5. Wind rivers.** Narrow streams of 90 km/h, drawn as a few faint ribbons around an open middle. They come from the seed, stay in place and never end. One set runs at about 90 to 140 m, the other crosses it at about 190 to 230 m, and both rise over mountains; neighbours flow in opposite directions. The river holds the balloon sideways, so staying in means minding the height. The user later had the mark for the nearest river's height taken off the wind panel. The user approved it after halving the number and opacity of the ribbons, and chose equally see-through clouds.
- [x] **6. Rising air over sunny slopes,** depending on sun, slope and hour: up to 2.2 m/s over slopes that face the sun, most from about noon to 15:30, none at night, less under clouds. Large birds circle where it is strong. The user flew it: fine for now.
- [x] **9. Landing and take-off,** with collisions for trees and rocks. The wind calms in the lowest 15 m. Hard landings bounce, a light balloon skids, a cold one stays put, and E drops an anchor that holds in any wind. Branches slow the balloon but let it through; trunks and rocks are solid. On water it floats and drifts, which does not count as landed. All of this chosen by the user, who flew it: fine for now. Nothing takes damage yet; the user may want some later, and `Balloon.jolt` already holds the speed of each hit.

Done when the user can pick a visible spot a few kilometres away, reach it using only height, land there, and enjoy doing it.

## Phase 2: first playable (now)

- [x] **First landmarks.** 18 kinds: two for each large biome, and for mountains, rivers and lakes. Rarity chosen by the user: common about every 1.5 km, rare every 3 km, legendary every 10 km; more levels can follow. Bridges and moored boats come on top. No names and no extra visibility in haze, also the user's choice. All are solid; the table rock is flat enough to land on. Each world begins with a tall one in view. The land of existing worlds stays as it was. Sizes follow `src/data/scale.ts`; for that the animals shrank to two thirds. New kinds: use the `create-landmark` skill. The user flew it: fine for now.
- [x] **10. Sound:** burner and wind, and at the user's wish a hiss while venting and occasional gusts. All are made in code, without audio files. The burner follows its power and the distance to the eye, the wind its real speed; the gusts are only sound. M turns the sound off. The user's music can join here if the tracks are ready.
- [x] **Settings window,** at the user's wish: loudness of burner and wind, wind and debug panels, a view distance from 0.6 km up to today's 2.5 km for slower computers, and shadows in three steps. A slider for music joins when there is music.
- [x] **First-flight hints and UI review.** Three short hints replace the long help text at the start, above all that height is how you steer. Each waits until the player has tried it, and they are told once per browser. Controls and flying hints can be read again in the settings. At the user's wish the burner is a round knob, the wind panel also shows the wind at the balloon, and the label "Above ground" is gone. The distance flown moved to the settings; a short message tells it at 1, 5, 10, 25 and 50 km, then every 50 km. The user approved it. Wording from [wind-and-weather.md](wind-and-weather.md).
- [x] **Flying higher,** at the user's wish. The fixed limit of 290 m is gone: above 200 m cold, thin air weakens the burner, and the seven wind layers lie farther apart the higher they are. The target height is 400 m, where the top layer lies. The burner gives out only near 450 m; those 50 m are margin for rising air, and later for turbulence in storms. The user approved it.
- [x] **Compass,** at the user's wish. The panels name directions, such as "60 km/h north-east", but nothing on screen showed where north is. A small dial next to the burner knob turns with the view, and its arrow shows where the balloon drifts. The user approved it.
- [ ] **Test with a new player,** with the frame rate on a real graphics card and a long flight.

Done when someone new can open the link, fly to a landmark and land there without help.

## Phase 3: the land and its animals

- [x] **World generator review,** at the user's wish: sizes of the biomes, the rules for where each one lies and what borders on it, and the like. Comes first, because the other steps of this phase build on it. The world should feel vast: biomes are about three times as large, mountains form long ranges with foothills and are a biome of their own, lakes are kilometres wide and rivers cross the whole land, joined by side rivers and small streams. It is colder near ranges, marshes lie in wet land by the water, and steppe turns green along rivers. Sizes vary by region, with lone mountains, meadows between peaks, and now and then a huge range or marsh. Numbers in `src/data/generator.ts`.
- [x] **Herds by chance.** Each biome has a list of herds with odds, sizes and hours in `src/data/animals.ts`, and there are seven body shapes. The first part of the species system of phase 4, because the biome steps need it. Built together with the first biome.

### One biome at a time

At the user's wish, instead of one round each for plants, landmarks and animals. The larger world needs more to discover, and that matters more than new mechanics. Each step looks at the whole biome: its land and colours, plants, animals from common to very rare, landmarks, and one or two rare small places, some of them fantasy. Each starts with a list of ideas the user picks from, and ends with a flight. In brackets, what is there today.

- [x] **Meadow.** Complete for now: flower fields (sparse, with ragged edges, never round), old oaks, birch groves; hares, sheep, wild horses, wild boar, white stag at dawn; storks (in the grass, on nests, circling) and skylarks over the flower fields; Grovewalker (house-sized tortoise with a meadow on its shell, by day) and Moon hare (giant antlered hare with glowing marks, on clear nights); shepherd's hut, water mill beside rivers, chalk horse, fairy ring, butterfly hollow. Ideas left over: lapwing (draft in `preview/`), orchards, hedgerows, tall grass, foxes, haystacks, aqueduct, sunken garden, flower maze.
- [x] **Wild wood,** at the user's wish in place of the Autumn wood: an old, overgrown forest. Complete for now, in two sets. First set: closed forest of tall beeches and limes with clearings, copper beeches, wild cherries at the edges, old giants, ferns and foxgloves on dark ground; foxes, bears with cubs, wild boar, deer, white stag at dawn; jays, ravens and great owls; Living tree (by day) and Old antlered one (by night); forest pools as small places, and the witch's hut besides the abbey ruin, leaning tower and giant tree. Second set: treehouse village with smoking chimneys (rare), and the Heart of the wood (legendary), a ring of enormous trees around a forest pool, with a gap in the leaves to sink through. The legendary landmarks share one place per 10 km, all kinds together, at the user's wish. Also, kept simple at the user's wish: charcoal burner's hut (common; the smoke of its kiln shows the wind) and sunken stairway (rare). Ideas left over: lantern grove, giant mushroom hollow, overgrown watchtower, stone head, squirrels, badgers, lynx, wild cattle, fireflies.
- [x] **Pine forest.** A cool, pointed northern forest, in two sets like the Wild wood. First set: closed forest of tall spruces with clearings and young trees at their edges, old Scots pines on rises, blueberries and mossy boulders; moose (alone or with calves), wolves from dusk to dawn that howl, capercaillies that burst up before the balloon, foxes, bears, deer; Mossback (giant moose with trees on its back, by day) and Northern wolf (giant with marks like northern lights, on clear nights); forest bogs with dark pools, crooked pines and cotton grass as small places. Landmarks there today: lookout tower, rock needles. Second set: woodcutters' camp (common), stave church (rare), Sleeping giant (legendary, a mossy stone figure among the trees whose breath shows the wind). Ideas left over: larch groves, windblown patches with fireweed, lynx, eagle's nest, stone troll, hot spring, medieval mine, totem poles.
- [x] **Heath.** The open, windy land, in two sets like the forests. First set: a patchwork of blooming heather, old heather and golden grass that shows from high up, gorse, pines bent by the wind, grey granite; shaggy ponies, long-haired cattle, black grouse that burst up, ground squirrels that dive into their burrows, hares, foxes, larger deer herds; a cloud of starlings at dusk; the pooka, a black horse with golden eyes, very rarely among the ponies at night; birch dells with a dark pool as small places, with wisps over the water on clear nights. No new giants, at the user's wish: there are enough of them. Second set, landmarks: peat cutter's hut and rune stone (common), ship graves with a king's ship in the middle and a faint blue light at night, longhouse with ponies and a granite tor to land on (rare); the stone circle and the stone giant stay. Ideas left over: harrier, white pony, grouse dance, ring fort, stone tomb, beacon, glowing hollow; marmots for the Mountains.
- [x] **Dry steppe.** Central Asian rather than African, and almost bare, at the user's wish: plants only in patches far apart. In two sets. First set: ground in pale gold, grey-green and stony brown, feather grass, wormwood, saxaul, lone elms, flat stones; large herds of antelopes and horses, great bustards that burst up, vipers that bask and crawl, foxes, deer, wolves at night; golden eagles over sunny slopes, also a rare lone one over the Meadow and the Wild wood; salt lakes with cranes as small places. Very rare: the wind horse, a pale horse a little larger than the others, among a herd at dawn. Legendary, both by day: the earth serpent (55 m, with grass and stones on its back) and a herd of centaurs. Second set, landmarks: stone cairn with blue ribbons that stream with the wind and burial mound with stone figures (common), clay fortress with a court to land in (rare), city of blue domes with a gate to fly through (legendary); table rock and rock arch stay. No yurts and no caravanserai: the user finds that they do not fit the other buildings. Ideas left over: wild tulips, small dunes, camels.
- [x] **Snowfield.** A bare, empty snow land where every find stands out, at the user's wish: almost no plants and few herds, and animals that exist in new colours where possible. In two sets. First set, built: ground in fresh snow, wind-packed snow and a little stony ground, snowy pines only in rare groups, blocks of ice, drifting snow that follows the wind; small frozen lakes to land on, while large lakes and rivers stay open, and rare hot springs with steam as small places; reindeer, white hares, arctic foxes and polar bears with cubs, musk oxen, snow grouse that burst up, white wolves at night. Legendary: a herd of mammoths, by day. No dragon, at the user's wish. Second set, built: hunter's cabin and ice spires as a cluster of crystals (common), an igloo, and a group of snowmen that look up at the sky with scarves in the wind (rare); giant ribs stay. The user chose a plain cabin without a storehouse or hides, one igloo instead of two, and ice that does not glow. Idea left over: ship locked in ice.
- [x] **Mountains** and their foothills, green below and harsh on top, in three sets. First set, done: land that changes with height (foothills with pine and larch groves and flower meadows, then bent pines, alpine roses and broken stone below the cliffs, then layered rock, moss and snow), chamois, ibex, marmots, brown bears, golden eagles, and the griffin (legendary, by day, on a high ledge). Second set, done: waterfalls and mountain lakes, see below. Third set, done: prayer flags in the Tibetan style on high points (common; the user chose them over a summit cross); wizard tower with a window that changes its colour at night, castle ruin redone and cliff monastery (rare); dwarf gate (legendary). The old chapel is gone. No alpine hut. Last, before the Marshes and at the user's wish, the air of the mountains: snow plumes in strong wind, a sea of mist in the valleys after some calm nights, peaks that glow at sunrise and sunset, rare cloud caps, and the balloon's shadow in rings of colour on the mist. Mountain wind of its own stays with step 7, and post-processing was left out: none of this needs it.
- [ ] **Marshes,** from small ones to the great marsh (reeds, dead trees; cranes). Agreed with the user, not built yet: a maze of shallow water, about a third of the marsh, with gold reed beds, wet meadow, mud, dead trees and a few old willows; calm by day, a little eerie at night. In two sets. First set: cranes in larger groups, grey herons, ducks that burst up, moose, wild boar; white crane at dawn (very rare); lantern beast (legendary, by night, only its green light shows from afar, never attacks); giant water lily (rare plant); thick morning mist, fireflies on clear nights, frogs after rain and at dusk. Second set, landmarks: fallen trees (common), hag's hut on giant bird legs (legendary). Drafts of the new models are in `preview/marsh.ts`. Turned down: bog hulk, hydra, tree-high heron, hut in a dead tree, giant sundew.
- [ ] **Lakes, rivers and streams,** with islands and banks (no plants or animals of their own; lighthouse, bridge, viaduct, boats)

### Then

- [x] **Waterfalls,** at the user's wish, as the second set of the Mountains: mountain streams from a spring or a mountain lake down to the nearest river or lake, with falls of 7 to 95 m along the way, very high ones rare. Only this water lies above height 0; the rivers stay as they are. The balloon can float on the lakes. Spray drifts with the real wind, falls are heard close by, and a low sun behind you puts a faint rainbow in the spray. Idea left over: whole rivers that come down in steps.
- [ ] **Villages,** as small biomes. They look lived in before any people exist: chimney smoke in the morning, windows lit at dusk that go out one by one, washing on lines, turning windmills. Fires are ready in `src/data/fires.ts`: torches, campfires and bonfires whose flames bend in the wind.

Done when every biome feels distinct, has its own animals, and something interesting is usually in sight. Changes to what a seed generates belong in phases 2 and 3, so that worlds stay stable afterwards.

## Phase 4: animals

- [ ] **Living animals:** the rest of the species system, driven by data: behaviour, shyness, and weather. Which animals live where comes with the biomes of phase 3. Animals follow the day and the weather: herds go to water at dusk and lie down at night, birds return to their roosts in the evening, and rain sends animals under trees.
- [ ] **Very rare animals** that belong to no single biome, some of them fantasy. Idea with a draft in `preview/`: a petal dragon drifting on the wind.
- [ ] **Small surprises,** at the user's wish: geese that fly beside the basket for a while, a small bird that rests on its rim, a flock bursting from a tree, fish rings, fireflies over a marsh, and rarely a huge back rising in a large lake.
- [ ] **Looking glass,** at the user's wish: a close look at distant animals and landmarks from the basket. The photo mode of phase 5 can build on its aim and zoom.

Done when animals behave in their own ways and a rare sighting feels special.

## Phase 5: photos and journal

- [ ] **Photo mode** from the basket, with aim, zoom and shutter.
- [ ] **Recognising** the animals and landmarks in a photo.
- [ ] **Journal** with the best photo of each discovery, and dark silhouettes for animals still missing. Animals carry over between worlds; landmarks belong to each world.

Done when filling the journal makes the player want to fly on.

## Phase 6: living wind and weather

- [ ] **7. Daily wind rhythm.** At night and in the early morning cold air slides down slopes and flows out along valleys, often against the wind above, so a flight can go out at one height and come back at another ("the box"). By day the valley wind turns and blows uphill. Near the ground, dawn and dusk are calm and midday is lively. Builds on the sun and valley code of steps 4 and 6.
- [ ] **8. Weather that changes the flight.** Each weather affects the winds and how the balloon behaves, for example strong, dramatic winds in a storm. Today weather only scales the wind speed (storm 1.75 times, mist 0.55 times). It has to stay forgiving: bad weather costs time, never the flight. One idea: gusts that spread out ahead of a storm.
- [ ] **Mist and moving light,** at the user's wish: cloud shadows crossing the land, sunbeams through gaps, moonlight on the water. Built: low mist over lakes and low land from evening to morning, and haze that glows towards the sun; thicker mist that follows the ground in the Wild wood, the Pine forest and the Heath. Cloud shadows come next, because they change every view and need no new models.
- [ ] **Wind on open ground,** at the user's wish: waves through tall grass, ripples on lakes, blown leaves, seeds and petals. Like all wind cues, they show the simulation's wind at their place.
- [ ] **Night sky,** at the user's wish: constellations, planets and comets. Today the stars are scattered at random. The looking glass of phase 4 can show them closer. Rare sights belong here too. Built: northern lights on some clear nights over cold land. Still to come: meteor showers, and northern lights mirrored in lakes.
- [ ] **Rainbow.** A faint arc in clear colour bands opposite the sun, when rain gives way to sun; none after snow. A low sun lifts it high, a high sun puts it below the horizon, where it shows only from the air, and high up it can close to a full circle. It needs dark clouds behind it to show. Rare kinds with the same model: a pale moonbow, and a white fogbow in mist. Pictures for the user first.
- [ ] **Storm and rain from afar.** Distant lightning: the sky and the soft light brighten briefly, stronger in one direction; soft, rare, and with a setting to turn it off, because flashes can harm some people. Rain curtains: a few large, faint sheets under dark clouds.
- [x] **Snow over snowy land,** at the user's wish: wherever the land below is white, it snows instead of raining, with a gradual change between the two.
- [ ] **More frost,** besides the frost at the edges of the picture high up, which is built: pale frost on the ropes, the basket rim and the top of the envelope, and frost lower down in cold land and snowstorms.

Done when morning, noon, night and storm each fly differently, and none of them ends a flight.

## Phase 7: release 1.0

- [ ] **Music.** The user provides the tracks as OGG files. They will be publicly downloadable, so their licence has to allow that.
- [ ] **Ambience by biome.** Sounds rise from below as the balloon descends, such as village bells, sheep, surf, wind in the trees, and frogs after rain. High up it is almost silent, so height also changes what the player hears.
- [ ] **Wind and weather guide** for the player, beyond the first-flight hints. Wording from [wind-and-weather.md](wind-and-weather.md).
- [ ] **Performance** and visual tuning.
- [ ] **Bug fixing and a final test with players.**

Done when a stranger can play for an hour without problems.

## After 1.0

- Star rating of photos, and records.
- New weather: snowing as a weather of its own (today it is only what rain turns into where it is cold), hail and the like.
- **One combined post-processing pass,** only if the weather still lacks something without it: colours by weather, subtle raindrops on the lens, sunbeams through gaps if they cannot be done more cheaply. All in one shader, because the pass itself is the main cost; measure it on a 4K screen, and give it a setting. No bloom, ambient occlusion, depth of field, motion blur or film grain: they cost much or work against the crisp, wide view.
- Cities, at the user's wish, as a late step after the villages of phase 3. They change what a seed generates, so existing worlds need a thought then.
- Skipping time while landed. Until then time controls are debug only.
- **Events in the world,** at the user's wish: larger scenes the player happens to drift over, such as a ship that arrives, loads and leaves, hunters who bring a deer to the village, or, rarely, orcs at a village. They are ambience: no tasks, markers or rewards, and no combat for the player. Needs the villages of phase 3 and the species of phase 4.
  - Each event is looked up from a timetable, not played out: who is where follows from the seed, the place and `sim.time`. So the player can arrive at any moment of it, and saves and skipped time need nothing extra.
  - First the ship, as a test: it shuttles between two jetties on one lake, so it never has to appear or vanish in view. A lake without a good route gets no ship. Then the hunters, and the orcs last.
  - Everyday events repeat all day; rare ones last long and leave traces. Each needs a sign that shows from afar, such as sails, smoke or torches.
  - Still open: how dark the orcs may get, and whether people do more than look up and wave.
- **Everyday life of people,** at the user's wish, ambience like the events: a shepherd with a flock, a fisher in a rowboat, a cart on the road, children who wave or run along below, a barking dog, a lantern that answers at night. Its people models can serve the events too.
- **Other balloons,** at the user's wish: now and then a distant one, drifting on the same winds.
- **Rare wonders,** at the user's wish: mushrooms or water that glow at night, a slow giant walking on the horizon. Glowing places may come earlier, with the small fantasy places of phase 3.

## Not scheduled

- Fuel, balloon health, events on landing. Do not build yet, only avoid blocking them.
