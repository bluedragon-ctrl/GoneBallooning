# Wind bible: what we want, and what we have

**Draft, waiting for the user's approval.** This is the goal for all wind in the game, built and planned, and how far the game is from it. Nothing marked "proposed" is decided.

- [wind-and-weather.md](wind-and-weather.md) stays the source for how the game behaves **today**, with every rule, setting and file. This file says where it should **go**. When a part is built, its rule moves there and its mark changes here.
- Marks: **built** = in the game; **partly** = something is missing; **planned** = in the backlog, not built; **idea** = in no plan, the user decides.

## The goal in five sentences

1. The wind is the only steering, so it has to be worth reading.
2. Every height has its own wind; the player steers by choosing a height.
3. The land bends that wind in ways a player can guess by looking: valleys, slopes, tops, forests.
4. The hour and the weather change it, so the same valley is another flight in the morning, at noon, at night and in a storm.
5. A mistake costs time, never the flight.

Every effect must therefore pass four tests: it moves the air and never the balloon directly; it shows in the world before the player is in it; it is forgiving; it follows from the seed and `sim.time` alone.

## All winds at a glance

| Wind | Mark | Where | What it is good for |
|---|---|---|---|
| Wind layers | built | everywhere, 0 to 400 m | choosing a direction |
| Turning winds | built | everywhere | waiting for a better direction |
| Wind rivers | built | streams at about 90 to 140 m and 190 to 230 m, higher over mountains | travelling far, fast |
| Channelled wind (today "Valley wind") | built | low in valleys | following a valley, speed in passes |
| Slope lift and sink | built | near slopes, in wind | climbing for free, minding the far side |
| Sun lift | built | sunny slopes by day | climbing for free in the afternoon |
| Mountain waves | built | far above high tops | great heights |
| Forest, open land, windy tops | built | low above the ground | slowing down or speeding up |
| Calm near the ground | partly | lowest 15 m | gentle landings; does not change with the hour yet |
| Storm updrafts, rough air, sinking gusts | built | storms, behind tops, passes, steep slopes | height in storms, and respect for mountains |
| **Night wind** | planned, step 7 | slopes and valleys, night to early morning | flying out low and back higher up |
| **Day wind** | planned, step 7 | slopes and valleys, late morning to late afternoon | flying into the mountains |
| **Calm dawn and dusk, lively midday** | planned, step 7 | low, everywhere | the best hours to land, and a reason to care about the hour |
| **Gust front** | planned, step 8 | low, just before a storm | a warning, and one last fast ride |
| Lake breeze, night jet | idea | shores; plains at night | see "Ideas" |

## One day in the air

What a player should meet on a clear day. One game hour is 50 seconds, so a whole day takes 20 minutes. Hours of the planned parts are proposals.

| Hours | Low in valleys and on slopes | Low over flat land | Higher up | Today |
|---|---|---|---|---|
| 5 to 8, dawn | night wind still flows down the valley, and ends | calm | layers | no difference to noon |
| 8 to 11, morning | still for a while, then the wind turns | wakes up | layers; first sun lift on east slopes | only the sun lift |
| 11 to 17, day | day wind blows up the valley | lively, soft gusts | layers; most sun lift | only the sun lift |
| 17 to 20, evening | still for a while, then the wind turns | grows calm | layers; sun lift ends | only the sun lift |
| 20 to 5, night | night wind flows down the valley | calm | layers | no difference to noon |

**The gap in one line:** apart from sun lift, no wind in the game knows what time it is.

## The winds in detail

### Built and as wanted

These need no change for their own sake. Full rules are in [wind-and-weather.md](wind-and-weather.md).

- **Wind layers.** Seven layers, farther apart higher up, each turned about 72° against the one below and usually faster.
- **Turning winds.** All layers swing slowly together. Waiting about 5 minutes usually turns them by about 45°.
- **Wind rivers.** About 90 km/h, fixed in place. A river replaces every other wind inside it, the planned ones too.
- **Channelled wind.** A valley turns the wind along itself. Which of the two ways it blows depends on the free wind above. Straight across, the valley is sheltered; narrow passes are faster.
- **Slope lift and sink.** Wind up a slope lifts up to 4 m/s; behind it the air sinks by up to 2 m/s.
- **Sun lift.** Up to 2.2 m/s over slopes that face the sun, most from about 12:30 to 15:30. The only wind that follows the hour today.
- **Mountain waves.** In strong wind over high tops, above the height where the burner gives out.
- **Kind of ground.** Forests slow the low wind, open heath and tops speed it up.
- **Rough air and sinking gusts.** In storms, behind tops, in narrow passes and behind steep slopes. Never near the ground.

### Night wind and day wind (planned, step 7)

- **Night, proposed:** once the sun is gone, slopes cool and the air on them becomes heavy. It slides downhill, gathers in the valley and flows out towards low land. It begins about 20:00, is strongest from about 23:00 to 6:00 and is gone about 9:00.
- **Day, proposed:** the sun warms the slopes and the valley breathes in: the wind blows up the valley. It begins about 10:00, is strongest from 13:00 to 16:00 and is gone about 19:00. It is a little weaker than the night wind but reaches higher.
- **Between them** the valley is still, for about an hour each time. The slopes turn first, the valley a little later.
- **The point, "the box":** drop into the valley and drift out, climb and come back on a layer above. The layers can already do this by luck. The new wind makes it something the player **knows**, from the hour and the shape of the land, without looking at the panel.
- **Strength, proposed:** about 3 to 5 m/s in a good valley, about 2 m/s on open slopes. A night of about 8 minutes of good wind then carries a balloon about 2 km.
- **Against the free wind:** the valley wind should mostly **replace** the channelled wind on calm, clear nights, or the way it blows would still depend on the wind above, and the player could not rely on it.
- **Weather:** clouds weaken it, wind and rain nearly stop it, and in a storm there is none.
- **Rising and sinking:** only level wind. By day the rise is already there as sun lift, and counting it twice would be too much. At night the air must not press a balloon onto the ground.
- **How the player sees it:** long ribbons along the valley floor, chimney smoke that lies down the valley under clouds that go the other way, low mist that drifts out of the valley at dawn, plants and water.
- **Player:** At night the air flows down the valleys, by day it blows up them. In between it is still.

### Calm near the ground (partly; the rest is step 7)

- **Today:** the lowest 15 m are calmer, 35 % of the wind at the ground itself, the same at every hour.
- **Wanted:** around dawn and dusk the calm is deeper and reaches higher, proposed up to about 40 m. Around midday it is thin, and the low wind comes in soft gusts.
- **Limit:** the gusts change only the speed of the level wind. The lowest metres stay as gentle as today, and nothing bumps up or down there. This is the user's earlier choice, and midday must not break it.
- **Player:** Early and late the air near the ground is still. These are the best hours to land.

### Weather and wind (partly; the rest is step 8)

| Weather | Today | Wanted |
|---|---|---|
| Clear | normal wind | also the full daily rhythm |
| Cloudy | 1.15 times the wind, less sun lift | also a weaker daily rhythm |
| Rain, snow | 1.25 times, almost no sun lift | almost no daily rhythm; steady wind |
| Storm | 1.75 times, updrafts, rough air | also a gust front that announces it |
| Mist | 0.55 times | very still; good as it is |

- **Gust front, proposed:** about half a minute before a storm, one band of strong, cold wind passes low over the land. It comes from one side, is seen first as dark water, bending plants and flying leaves, and lasts 20 to 30 seconds. It is level wind only, fades close to the ground, and can be avoided by climbing or landing.
- **Player:** When the grass bends in a line far off, a storm is behind it.

## Which wind wins

Today's order, with the planned parts in **bold**:

1. The free wind of the layers, times the weather.
2. The valley turns it. **Night or day wind takes its place, as strongly as the hour and weather allow.**
3. Slopes make it rise or sink, and sun lift is added. **Slopes use the free wind without the daily wind, so nothing counts twice.**
4. **A gust front is added.**
5. The ground calms it, **more or less by the hour**; tops, forests and open land change it.
6. Waves, storm updrafts, rough air and sinking gusts are added, away from the ground.
7. Inside a wind river, the river replaces everything.

## What stands between the game and the goal

Measured on 30,000 places in six worlds, each 30 by 30 km.

| Finding | Meaning for the goal |
|---|---|
| Valleys cover about 15 % of the land: 46 % of the Mountains, 12 % of the Snowfield, 9 % of the Meadow, and only 2 to 8 % elsewhere. | Night and day wind will be a feature of the **mountains**. Elsewhere only the calm hours can be felt. See question 1. |
| Half of all valleys are less than 28 m deep. Channelled wind there is full only up to about 20 m and gone at about 60 m, while the lowest 15 m are calmed. | Too thin to fly in. The daily wind needs a height of its own, proposed at least 50 m and more in deep valleys. |
| The game knows which way a valley runs, but not which end is **down**. | Has to be added. Over 600 m the floor drops 24 m in half of all valleys, which is clear enough. In 13 % it drops less than 3 m, mostly because all rivers lie at height 0. There, the lie of the land farther around has to decide, or there is no daily wind. |
| The way of a valley wind can flip where two valleys meet or at a pass. | At such places the daily wind has to fade to nothing instead of jumping. |
| Weather comes everywhere at once; it has no place on the map. | A gust front cannot come from a storm cloud. It has to be a band that crosses the land around the balloon shortly before the weather changes. |
| The panel calls today's channelled wind "Valley wind", the usual name for the planned one. | Names have to change. See question 4. |
| Skipping time while landed moves the hour. | Good as it is: resting until night or noon becomes a way to choose a wind. |

None of this changes what a seed generates, so existing worlds stay as they are.

## Ideas

In no plan. Both are real winds; neither is needed for step 7.

- **Night jet.** On clear nights the low air over plains goes still, and the wind just above it, at about 100 to 200 m, gets faster. It would give flat land a night of its own.
- **Lake breeze.** By day the low wind blows from large lakes onto the shore, at night back out.

## Questions for the user

1. **Should flat land feel the hour too?** Proposed: yes, by the calm dawn and dusk and the lively midday first. Decide on the night jet after flying that.
2. **How sure should the valley wind be?** Proposed: on clear, calm nights it always flows down, whatever blows above, so the player can plan on it.
3. **How lively is midday?** Proposed: soft gusts that change speed only, and landing as gentle as today.
4. **Names in the wind panel?** Proposed: "Night wind" and "Day wind" for the new ones, and "Along the valley" for what is called "Valley wind" today.
5. **Is a gust front wanted at all,** as the last part of step 8? Proposed: yes, but after step 7.

## Proposed order of building

Each part is flown and approved before the next.

1. **Night and day wind** in valleys and on slopes, with the panel names, ribbons and player hints.
2. **Calm dawn and dusk, lively midday.**
3. **Mist that drifts out of the valleys** at dawn, as the sign of the night wind.
4. **Gust front,** which ends step 8.
