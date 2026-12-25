---
name: create-landmark
description: Add, change or review a landmark in Gone Ballooning (towers, ruins, rocks, bridges, boats, wonders), or judge whether models have believable sizes next to people, animals and trees. Use for any work on src/data/landmarks.ts, landmark rarity or placement, and for new buildings such as villages.
---

# Create a landmark

A landmark is a reason to choose a wind: seen from far away, reached by height alone, landed beside.

## 1. Agree on the idea first

The user decides what gets built. Before any code, offer a short list with, for each idea: its outline from 1.5 km, where it stands, its rarity, its height, and what it does for flying (land on it, fly through it, read the wind from it). Recommend some and wait for the answer.

A good idea
- has an outline no other landmark has: needle, block, bow, dome, comb, cross. Squint test: black on white and 30 pixels tall, is it still clear what it is?
- belongs to its biome, and each biome keeps at least one common kind;
- is medieval fantasy, never modern, if it is a building: stone, timber, plaster and tiled roofs; no concrete, steel, large glass or machines (decided by the user);
- is grounded if common. Wonders are rare or legendary.

| Rarity | About one per | Meant for |
|---|---|---|
| common | 1.5 km | things people build or nature does everywhere |
| rare | 3 km | worth a detour |
| legendary | 10 km | wonders, 40 m and taller |

Bridges and boats have cells of their own and come on top. A new level needs an entry in `Rarity`, `CFG.landmarks.cell` and `LAYERS` in `src/sim/landmarks.ts`, rarest first.

## 2. Sizes

Measure against `SCALE` in `src/data/scale.ts`, never against real life: trees here are about half as tall as real ones and people a little taller. Being roughly right is enough, but nothing may look absurd beside a person, a deer or a tree.

| Thing | Metres |
|---|---|
| Person | 2.3 |
| Buck | back 1.75, antlers 3.3 |
| Railing, parapet | 1.2 |
| Door | 3 high, 1.6 wide |
| Window | 1.7 to 2.2 high; church windows 3 |
| House | walls 5.4 or more, ridge 9 to 11, 10 to 13 long |
| Floor to floor in a tower | 4.5 |
| Grown trees | 4 to 12 |
| Balloon | 14.3 high, 9 wide |
| Small landmark for a closer look (stone circle) | 6 to 12 |
| Building seen from afar | 25 to 55 |
| Natural or legendary wonder | 40 to 95 |

- Everything built for people gets a door or windows of the normal size. They tell the eye how large the rest is. Never scale a door or window up with the building; add more of them.
- Use `house()`, `door()` and `pane()` in `src/data/landmarks.ts` instead of plain boxes. `house()` starts at walls that rise above the antlers of the largest animal.
- Make things larger by adding storeys, arches or columns, not by stretching the parts.
- To fly through an opening it must be at least 16 m wide and 20 m high.

## 3. Build it

Only `src/data/landmarks.ts` needs a new entry: a list of blocks and a line in `LANDMARKS`. The blocks are drawn and solid at once, so there is no separate collision shape.

- Helpers: `round` (tower, rock, cone), `box`, `gable`, `limb` (chain of leaning pieces for arms, ribs, branches), `ring`, `house`, `door`, `pane`.
- y counts from the foot. Start blocks at `DEEP`, or gaps show on slopes. The front looks along +z.
- `thin: true` for what should not stop the balloon: doors, windows, sails, masts, railings.
- `rough` for rock and ruins, 0.03 to 0.13; `bands` for layers; a few colours from the constants at the top.
- `radius` is the room it needs, `level` the height difference it accepts. Too strict and it hardly appears; loosen `level` and reach deeper with the foot.
- `place`: `ground`, `water` or `across` a river. `high: true` looks for a high spot. `open` keeps plants away.
- Stay within `WIDEST` (100 m from the middle). Placement already keeps clear of wind rivers and camps.
- Moving or glowing parts go in `src/render/landmarkView.ts`, driven by a field in the data, like `sails` and `fire`. Anything that moves in the wind reads `sim.windAt()` at its own height.
- Never change the land for a landmark. If an idea needs that, ask the user: it means a new `GENERATOR_VERSION`.
- No names on the screen, and no exception from the haze (decided by the user).

## 4. Look at it

Start the `game` server, open a throwaway seed such as `?seed=sheet` and run in the page:

```js
await import('/.claude/skills/create-landmark/contact-sheet.js');
await landmarkSheet([['windmill', 62, 10], ['chapel', 58, 10]]); // kind, metres away, metres above its foot
```

Each picture has a person and two deer in front of the landmark. Some may stand behind a tree or outside the picture; move closer or farther then. Check:
1. Would the person fit through the door? Is the house clearly larger than the deer?
2. Is it recognisable from 1.5 km (`['windmill', 1500, 60]`)?
3. No gaps under it on a slope, no plants inside, no flickering faces.
4. From the other side too: `game.goToLandmark('windmill', 80, 15)`, then turn the view.

## 5. Check and hand over

- `npx vitest run tests/landmarks.test.ts tests/landmark-touch.test.ts tests/scale.test.ts`, then all tests, `npm run typecheck` and `npm run build`. The tests find new kinds by themselves: placement, spacing, whether the balloon gets stuck, sizes.
- A kind meant for a closer look goes into the `low` list in `tests/scale.test.ts`.
- Adding or changing kinds moves landmarks in existing worlds. Tell the user.
- Update `docs/backlog.md`, then stop so that the user can fly there. Name a seed and the debug panel's "Landmark" list.
