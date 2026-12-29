---
name: create-plant-or-animal
description: Add, change, review or speed up a plant (tree, bush, flower, reed) or an animal (herd, bird, giant) in Gone Ballooning, or make a biome fuller or emptier. Use for any work on src/data/plants.ts, src/render/plants/, src/render/animals/, src/data/animals.ts, the plants and herds in src/data/biomes.ts, or how many facets such models have.
---

# Create a plant or an animal

For buildings and wonders use the skill [create-landmark](../create-landmark/SKILL.md).

| What | Where |
|---|---|
| Pieces of all models: `part`, `leaves`, `loft`, `merge` | [geometry.ts](../../../src/render/geometry.ts) |
| All facts about each plant but its model: what the balloon feels, size group, bending, shadow, room | [data/plants.ts](../../../src/data/plants.ts) |
| Plant models, one file per biome, and their helpers | [render/plants/](../../../src/render/plants/models.ts), [parts.ts](../../../src/render/plants/parts.ts) |
| What grows where | [biomes.ts](../../../src/data/biomes.ts): `BIOMES`, `SITES` |
| How plants are placed | [sim/plants.ts](../../../src/sim/plants.ts) |
| How plants are drawn by distance | [chunks.ts](../../../src/render/chunks.ts), [farLand.ts](../../../src/render/farLand.ts), [planting.ts](../../../src/render/planting.ts) |
| Animal pieces and models | [parts.ts](../../../src/render/animals/parts.ts), [models.ts](../../../src/render/animals/models.ts) |
| Species, herds, giants | [animals.ts](../../../src/data/animals.ts) |
| Birds, butterflies and lights that are only drawn: how many, where, when | [smallLife.ts](../../../src/data/smallLife.ts) |
| Named colours of each animal model | [coats.ts](../../../src/data/coats.ts) |
| How animals live, and how they are posed | [sim/animals.ts](../../../src/sim/animals.ts), [animalView.ts](../../../src/render/animalView.ts) |
| Birds that are only drawn | [birdView.ts](../../../src/render/birdView.ts), [woodBirds.ts](../../../src/render/woodBirds.ts), [airBirdView.ts](../../../src/render/airBirdView.ts) |

## 1. Agree on the look first

The user sees every new animal as a picture and approves it before it goes into the game. Do the same for new plants, and for any change of a model that can be seen.

1. Write the draft in `preview/`, as a function that returns `Part[]`, like those in [preview/animals.ts](../../../preview/animals.ts).
2. Add a sheet to `sheets` in [preview/main.ts](../../../preview/main.ts), with `person()` for scale and a known tree or animal beside it.
3. Start the `game` server and open `/preview/?only=name`. Look at it yourself first, then show it to the user and wait.
4. If it should be heard, draft its call in `preview/calls.ts` in two or three versions and let the user listen on `/preview/calls.html`; approved ones go to `src/sound/callSounds.ts` and `src/data/calls.ts`.
5. Once approved, move the model to `src/` and delete the draft. Nothing in `src/` may import from `preview/`.

What makes a good model
- Its outline says what it is, from the air and against the light. Large, simple shapes and flat facets.
- Two or three tones of one colour, darker below than above, so that a crown looks deep.
- Sizes follow [scale.ts](../../../src/data/scale.ts), not real life. Trees of the open land are 4 to 12 m, those of the Pine forest up to 17 m, those of the Wild wood 6.5 to 23 m, elders 33 m. A grown deer has its back at 1.75 m.
- Common things are grounded. Fantasy is for the rare ones.

## 2. Mind the cost

Plants are most of the triangles drawn: 84 % in a meadow, 96 % in the Wild wood. A near plant is drawn up to three times, once in the view and once in each of two shadow zones.

- **Draws count more than facets.** Every kind of plant in a chunk costs one draw per pass. For another colour, use the tints of a kind that exists.
- **Do not build what nobody sees.** In crowns of overlapping balls 20 to 35 % of the facets lay inside other parts. [unseen.ts](../../../src/render/unseen.ts) leaves them out of `near` and `mid`, but only inside closed parts, so give tubes their ends. Fewer balls that overlap less are better still. Animals hide only 2 to 16 % and skip this step.
- **Trees have up to three versions** in their model, by distance:

| Version | Distance | Facets of a common tree, hidden ones left out |
|---|---|---|
| `near` | up to about 300 m, small plants 230 m (`CFG.world.plain`); 400 m for a tree without `mid` | up to 500, a limit set by the user for every plant and checked by a test |
| `mid` | up to 700 m (`CFG.world.mid`) | up to 250; only worth it when `near` has more than about 400 |
| `far` | beyond, tens of thousands at once | 20 to 46 |

- `mid` is the recipe of `near` with `d = 0`: balls of detail 0, fewer sides, no branches. `far` keeps the outline and the average colour. Balls of detail 0 are smaller; make them a little larger where the top or the width shrinks.
- Small plants (`small` in a biome) shrink away between about 300 and 375 m (`FADE` in sway.ts) and need just `near`, up to about 110 facets. One that covers a biome gets a `mid` too, like heather.
- Rare plants keep to the limit too: an elder has 483.
- Shadows use simpler geometry by themselves: `mid` for near trees, and beyond 400 m (230 m for trees with a `mid`) 10 to 16 facets made from the plant's `shape`, and none once it is only a few pixels large. Look at the shadow of a new tree too.
- Small plants cast no shadows: `low()` in data/plants.ts.
- **A bird has about 180 to 300 facets,** as it is shown, so that flocks can be large and all birds look equally fine (decided by the user). The limit is soft: more only for what makes a bird special, such as the fan of a capercaillie, with the reason beside `BIRDS` in the test in `tests/drawing.test.ts`. How to keep to it stands at the top of [birds.ts](../../../src/render/animals/birds.ts).
- Any other animal has about 200 to 1,300 facets, a giant up to 3,400, counting the figure that is shown. [crowd.ts](../../../src/render/crowd.ts) draws each part of all animals with the same look in one go, so fewer moving parts and fewer looks mean fewer draws. Parts that lie outside the view or a shadow zone are skipped, all of one kind together. A look is a species, or one of its `coats`; sizes cost nothing.

## 3. Add a plant

1. Add it to data/plants.ts with `tree()`, `rock()` or `low()`. A tree or rock has a shape: branches slow the balloon, trunks and rocks stop it. `off` is for a crown that hangs to one side. **Change shape and model together.** `tall` is the size group in scale.ts that the tests hold it to. `flex` is how far the wind bends it: stiff trees 0.005, thin ones 0.013, grass 0.045, 0 for none.
2. Add its model to the file of its biome in render/plants/ (`common.ts` if it grows in several); TypeScript asks for it. It stands on y = 0; start trunks 1 to 2 m below, or gaps show on slopes.
3. Let it grow: in `big` (solid, seen from afar) or `small` (close by only) of a biome or a small biome, in `gardens` around a landmark or pool, or in both. An entry can have `grove`, `edge`, `rise`, `leans` (all turned about the same way), `by` (another kind in each patch of a biome with `patches`, like the Heath, or `null` for nothing, like the Dry steppe), `instead`, or `company`, which brings more of its kind close by where the tries of a chunk are too few (spruces, blueberries); `room` in data/plants.ts keeps others away from a lone giant.
4. Watch the places in a chunk. The counts of `big` together must stay within `TRIES_BIG` (360), those of `small` within `TRIES_SMALL` (240); what comes last is lost otherwise, and `tests/mountains.test.ts` fails. The Mountains (360) are full and the Wild wood (356) nearly; among `small` the Heath (240) is full. Kinds of different zones can share places through `by`.
5. Any change of what grows where changes existing worlds: counts, kinds, sizes, order, tries. Raise `GENERATOR_VERSION` in [save.ts](../../../src/sim/save.ts), update the snapshot in [simulation.test.ts](../../../tests/simulation.test.ts), and tell the user. A change of the model alone needs none of this.

## 4. Add an animal

### Another colour or size of an animal that exists

No new model: only data in animals.ts. Start from the base of its kind and name what differs.

```ts
polarBear: { ...bear, name: 'Polar bear', colors: { coat: '#f1ead9', muzzle: '#dccfb8', feet: '#d3c7b2' }, size: 1.3 },
```

- `colors`: only the names that differ from the model's own in `COATS` (coats.ts). Look at all of them: a white fox also needs pale `legs` and `ears`. White fur wants a warm or grey tone, or it is lost on snow.
- `size`: a kind that is larger or smaller, also its young.
- `sizes`: how much animals of one species differ, `SIZES` (8 % either way) for all common ones. Not for giants, whose `room` and `top` fit one size, nor for vipers, whose crawl fits theirs. Something based on a common kind but one of a kind itself sets it to `undefined`.
- `soars` and, in `GIANTS`, `ledge`: a giant that rests high up and flies around the balloon, like the griffin.
- `coats`: several looks met in one herd, each with its share, like the dark arctic fox. Use species of their own instead where the herd should say how many there are of each, as with horses, or where the size or marks differ too.
- Look and size come from where the animal is first met (`ownLook` in sim/animals.ts), never from the stream of the herds, which would change every herd.
- A part whose colour cannot be changed yet: give it a name in `COATS` with its colour of today, and use it in the model. The giants, the pooka and the wind horse have no names; add them when one is needed.

Then let it live somewhere, steps 4 to 6 below.

### A new model

1. Write a function that returns a `Shape`, in the file of its kind: [hoofed.ts](../../../src/render/animals/hoofed.ts), [beasts.ts](../../../src/render/animals/beasts.ts), [birds.ts](../../../src/render/animals/birds.ts), [shore.ts](../../../src/render/animals/shore.ts) or [giants.ts](../../../src/render/animals/giants.ts). It takes `Palette<'kind'>`, all named colours of its model, and faces +x and stands on y = 0. Helpers: `tube`, `ball`, `both`, `fourLegs`, `wingPair`.
   How it moves is in the `Shape` too: `moves` says how far the head goes down to eat, how high it bounds, and whether it stays upright on slopes.
2. Add its colours to `COATS` (coats.ts), which also makes its `BodyKind`, and its line to `MAKERS` (models.ts): `bird` for one that flees through the air, with its shoulders in `WING` (birds.ts), `tall` for one that flies and also has a neck or legs that move, `digger` for one with a burrow.
3. Add it to `SPECIES`: size, `sizes`, `lowest` ground it walks on (below 0 it wades), how fast it walks and runs.
4. Let it live somewhere:
   - `HERDS`: `share` is its chance against the other herds of the same land. `hours` if it is met only at some time of day, `warm` if only in land of some warmth, such as reindeer in the cold part of the Pine forest.
   - `flies` or `digs` in its species if it flees through the air or into a burrow.
   - `travels` if its herds go from place to place, or `outings` if it is bound to a burrow or a bank. `flights` as well if its flocks fly from water to water.
   - `GIANTS`, for the very rare: it also needs `room` and `top` in its species, and rests until the balloon comes near. Add new ones at the end; their places depend on the order. `herd` makes it a whole herd that shows from afar, `share` rarer than the others.
5. Changing herds or giants changes which ones the player meets in existing worlds. Tell the user.
6. Place, time, weather and chance decide who meets it. No clue trails and no stealth.

Birds that always fly are only drawn, but for those that show the wind and rising air (`AIR_BIRDS` in smallLife.ts, moved by src/sim/airBirds.ts), which photos recognise: their models are in birds.ts, their colours in `AIR_COATS` (coats.ts), their numbers in smallLife.ts. The rest belongs in `src/render/`; they read the wind with `sim.windAt()` at their own height and keep clear of the balloon.

## 5. Check and hand over

- Look at it in the game: `game.goTo('Wild wood')` or `game.goToAnimals('Foxes')` in the console, or the lists in the debug panel. See it near by, at 250 m and at 500 m, by day, at night if it shines, and against the light. Fly towards a tree once and watch its versions change places.
- When making a model cheaper, build the old and the new version, put both at the same place and time and compare the pictures. Hide everything but land and plants first, because clouds and birds differ by themselves. Measure time per frame, not only facets.
- Tests for this: [scale](../../../tests/scale.test.ts), [landing](../../../tests/landing.test.ts) (shape against model), [drawing](../../../tests/drawing.test.ts) (versions, bounds), [meadow](../../../tests/meadow.test.ts) and [wildwood](../../../tests/wildwood.test.ts) (groves, herds, giants; every species has a model that stands on the ground, and only colours its model has):

  ```
  npx vitest run tests/scale.test.ts tests/landing.test.ts tests/drawing.test.ts tests/meadow.test.ts tests/wildwood.test.ts
  ```

  Then all tests, `npm run typecheck` and `npm run build`.
- Update [backlog.md](../../../docs/backlog.md), then stop so that the user can look. Name a seed and the entry in the debug panel.
