---
name: create-landmark
description: Add, change or review a landmark in Gone Ballooning (towers, ruins, rocks, bridges, boats, wonders), or judge whether models have believable sizes next to people, animals and trees. Use for any work on src/data/landmarks.ts, src/data/blocks.ts or the files of large landmarks beside them (wildwood.ts, pinewood.ts, heathland.ts and so on), landmark rarity or placement, and for new buildings such as villages.
---

# Create a landmark

A landmark is a reason to choose a wind: seen from far away, reached by height alone, landed beside. For plants and animals use the skill [create-plant-or-animal](../create-plant-or-animal/SKILL.md).

| What | Where |
|---|---|
| The list of landmarks, all fields with comments, most models | [landmarks.ts](../../../src/data/landmarks.ts): `LandmarkKind`, `LANDMARKS` |
| Pieces they are made of | [blocks.ts](../../../src/data/blocks.ts) |
| Large ones made from steps, for the Wild wood, the Pine forest, the Heath, the Dry steppe, the Snowfield, the Mountains and the Marshes | [wildwood.ts](../../../src/data/wildwood.ts), [pinewood.ts](../../../src/data/pinewood.ts), [heathland.ts](../../../src/data/heathland.ts), [steppeland.ts](../../../src/data/steppeland.ts), [snowland.ts](../../../src/data/snowland.ts), [mountland.ts](../../../src/data/mountland.ts), [marshland.ts](../../../src/data/marshland.ts), [lakeland.ts](../../../src/data/lakeland.ts) for lakes and rivers, [elven.ts](../../../src/data/elven.ts) for the elven village, [countryside.ts](../../../src/data/countryside.ts) for buildings in the look of the villages, [ruins.ts](../../../src/data/ruins.ts) for old walls with ivy |
| Medieval houses: `frame`, `roof`, `pane`, `door`, `chimney`, `cottage` | [timber.ts](../../../src/data/timber.ts) |
| Sizes | [scale.ts](../../../src/data/scale.ts) |
| Placement | [sim/landmarks.ts](../../../src/sim/landmarks.ts), `CFG.landmarks` in [config.ts](../../../src/config.ts) |
| What the balloon feels | [obstacles.ts](../../../src/sim/obstacles.ts) |
| Drawing, and what moves or shines | [landmarkModels.ts](../../../src/render/landmarkModels.ts), [landmarkView.ts](../../../src/render/landmarkView.ts) |

## 1. Agree on the idea and the look

The user decides what gets built.

1. **Ideas.** Before any code, offer a short list with, for each idea: its outline from 1.5 km, where it stands, its rarity, its height, and what it does for flying (land on it, fly through it, read the wind from it). Recommend some and wait for the answer.
2. **Picture.** Build it on a branch and show the user pictures from near and far, see step 4. It is only merged after they approve how it looks.

A good idea
- has an outline no other landmark has: needle, block, bow, dome, comb, cross. Squint test: black on white and 30 pixels tall, is it still clear what it is?
- belongs to its biome, and each biome keeps at least one common kind;
- is medieval fantasy, never modern, if it is a building: stone, timber, plaster and tiled roofs; no concrete, steel, large glass or machines (decided by the user);
- is grounded if common. Wonders are rare or legendary.

| Rarity | About one per | Meant for |
|---|---|---|
| common | 1.5 km | things people build or nature does everywhere |
| rare | 3 km | worth a detour |
| legendary | 10 km, all kinds together (decided by the user) | wonders, 40 m and taller |

Common ones whose `place` is not `ground` have a map of their own and come on top. A new level of rarity needs an entry in `Rarity`, `CFG.landmarks.cell` and `LAYERS` in sim/landmarks.ts, rarest first.

## 2. Sizes

Measure against `SCALE`, never against real life: trees here are about half as tall as real ones and people a little taller. Being roughly right is enough, but nothing may look absurd beside a person, a deer or a tree.

| Thing | Metres |
|---|---|
| Person | 2.3 |
| Buck | back 1.75, antlers 3.3 |
| Railing, parapet | 1.2 |
| Door | 3 high, 1.6 wide |
| Window | 1.7 to 2.2 high; church windows 3 |
| House | walls 5.4 or more, ridge 9 to 11, 10 to 13 long |
| Floor to floor in a tower | 4.5 |
| Trees | open land 4 to 12, Wild wood 6.5 to 23, old oak 17, elder 33 |
| Balloon | 14.3 high, 9 wide |
| Small landmark for a closer look (stone circle) | 6 to 16 |
| Building seen from afar | 25 to 55 |
| Natural or legendary wonder | 40 to 95 |

- Everything built for people gets a door or windows of the normal size. They tell the eye how large the rest is. Never scale a door or window up with the building; add more of them.
- New buildings of people use the parts in timber.ts, so that they match the villages (decided by the user). Walls of houses rise above the antlers of the largest animal (`SCALE.eaves`).
- Make things larger by adding storeys, arches or columns, not by stretching the parts.
- In the Wild wood, whatever should be seen from afar has to rise well above 23 m.
- To fly through an opening it must be at least 16 m wide and 20 m high.

## 3. Build it

A landmark is a list of blocks and a line in `LANDMARKS`. Blocks are drawn and solid at once, so there is no separate collision shape. A large one made of many steps gets a function of its own, like `elvenVillage()` in elven.ts, split into named parts such as `pavilion` and `bridge`.

- Helpers in blocks.ts: `round` (tower, rock, cone), `box`, `limb` (chain of leaning pieces for arms, ribs, branches), `ring`. In landmarks.ts: `door`, `pane`. In steppeland.ts: `put`, to move and turn a group of blocks. Look there before writing a new one.
- y counts from the foot. Start blocks at `DEEP`, or gaps show on slopes. The front looks along +z.
- `thin: true` for what should not stop the balloon: doors, windows, sails, masts, railings.
- `logs` are round trunks that lie along the ground, which blocks cannot. They are only drawn: hide blocks inside them.
- `hidden: true` for a block that is solid but not drawn: it stands for logs, or for what turns.
- `other` is a second way to build a kind, and how many have it, such as bridges with a gate tower. Use `blocksOf(l)` for what stands at a place, not `landmarkKind(l.kind).blocks`.
- `crowns` are clouds of leaves: they slow the balloon and let it through.
- `rough` for rock and ruins, 0.03 to 0.13; `bands` for layers; a few colours from the constants at the top. Rough blocks take their shape from their number in the list, so putting one in between changes those after it.

**Placement**
- `place`: `ground`, `water`, `across` a river (with `road`, the height of its road at the banks; it is stretched to fit), `bank` (river in front), `pool` (around a forest pool), `marsh` (in shallow water; `level` is then the highest ground around it, below 0 for water), `shore` (in the water, with the shore behind it) or `shoal` (on a sandbank or flat shore).
- `needs` lists places in the model where the ground has to lie between two heights: under a house on a bank, below a boat.
- `radius` is the room it needs, `level` the height difference it accepts. Too strict and it hardly appears; loosen `level` and reach deeper with the foot.
- `high` looks for a high spot, `slope` for a hillside, `against` for one that stands with its back to a hillside and brings its own rock, `hollow` for a dip. `open` keeps trees away.
- Stay within `WIDEST` (100 m from the middle). Placement already keeps clear of wind rivers and other landmarks.
- Never change the land for a landmark. If an idea needs that, ask the user: it means a new `GENERATOR_VERSION`.

**Life around it.** These are fields in the data, already drawn by the game:

| Field | What it does | Example |
|---|---|---|
| `sails`, `wheel`, `afloat` | move with wind or water | windmill, waterMill, boats |
| `turns` | blocks that turn into the wind with the sails | windmill |
| `fires` | flames that bend in the wind, with light at night; kinds and looks are in fires.ts (torch, campfire, bonfire, bowl, beacon) | woodcutters, dwarfGate |
| `glow`, `magic` | shine at night; `glow` has blocks, a colour and lights; `magic` changes its colour | witchHut, wizardTower |
| `smoke` | rises and shows the wind at every height | charcoal, witchHut |
| `ribbons` | stream with the wind, hang down when it is calm; with a `color` of their own if you like | cairn, snowmen |
| `flags` | lines of small flags from a pole to the ground, moved by the wind | prayerFlags |
| `gardens` | plants around it | fairyRing, heart |
| `pen`, `nest`, `ravens`, `butterflies` | animals that belong to it | shepherd, storkNest, abbey |
| `chalk` | lines on the ground, needs no blocks | chalkHorse |

For something new, add a field to `LandmarkKind` and draw it in landmarkView.ts. Anything that moves in the wind reads `sim.windAt()` at its own height.

- No names on the screen, and no exception from the haze (decided by the user).

**Cost.** A common landmark has at most 1,000 facets, what glows counted too, because it is the most often drawn (decided by the user). The limit is soft, as for birds: more only for what makes it special, with the reason beside `LANDMARK_LIMITS` in the test in `tests/drawing.test.ts`. Rare and legendary ones are free: small ones have 200 to 4,000 facets, large ones up to 8,000, the clay fortress and the city of domes 11,000 and 16,000. There is no simpler version for far away, so this is drawn at every distance. The two largest are the Heart of the wood (about 40,000) and the elven village (kept below 20,000, decided by the user); ask before going there. Large crowns cost most, with 320 facets each.

## 4. Look at it

Start the `game` server, open a throwaway seed such as `?seed=sheet` and run [contact-sheet.js](contact-sheet.js) in the page:

```js
await import('/.claude/skills/create-landmark/contact-sheet.js');
await landmarkSheet([['windmill', 62, 10], ['wizardTower', 90, 40, 22]]); // kind, metres away, metres above its foot, hour (14 if left out)
```

It draws up to six pictures at once, each with a person and two deer in front of the landmark. Some may stand behind a tree or outside the picture; move closer or farther then. Check:
1. Would the person fit through the door? Is the house clearly larger than the deer?
2. Is it recognisable from 1.5 km (`['windmill', 1500, 60]`)?
3. No gaps under it on a slope, no plants inside, no flickering faces.
4. At night (hour 22), if it shines.
5. From the other side too: `game.goToLandmark('windmill', 80, 15)`, then turn the view.

## 5. Check and hand over

- The tests find new kinds by themselves: [landmarks](../../../tests/landmarks.test.ts) (placement, spacing, size of the model), [landmark-touch](../../../tests/landmark-touch.test.ts) (whether the balloon gets stuck), [scale](../../../tests/scale.test.ts). [meadow](../../../tests/meadow.test.ts) and [wildwood](../../../tests/wildwood.test.ts) check what single kinds promise; add a test there for what is special about yours.

  ```
  npx vitest run tests/landmarks.test.ts tests/landmark-touch.test.ts tests/scale.test.ts tests/meadow.test.ts tests/wildwood.test.ts
  ```

  Then all tests, `npm run typecheck` and `npm run build`.
- A kind meant for a closer look goes into the `low` list in scale.test.ts.
- Adding or changing kinds moves landmarks in existing worlds. Tell the user.
- Update [backlog.md](../../../docs/backlog.md), then stop so that the user can fly there. Name a seed and the debug panel's "Landmark" list.
