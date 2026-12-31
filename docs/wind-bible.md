# Wind bible

The single source for all wind in the game: what we want, how it behaves today, and what is missing. **Every detail about wind belongs here and nowhere else,** built or planned, also the wording for the player.

**How to keep it true**

- A change to the wind changes this file in the same commit. When a planned part is built, its rule moves to "The winds as they are today", in the same parts: rule, seen by, player, use, code.
- A new wish or idea about wind is written here first, before it is built. The backlog only names the step.
- Exact numbers of what is built live only in the code. This file names the setting, for example `sunLift.most`. All settings and the names of the effects are together in `src/data/windAndWeather.ts`, whose first lines also say which file holds which formula. Numbers of planned parts stand here until they are built, and are where tuning begins.
- "Player" lines are written in plain words, so that they can be used in the game as they are.
- Weather, mist, thin air and the sights in the air are in [weather.md](weather.md). What they do to the wind is here.
- Marks: **built** = in the game; **partly** = something is missing; **planned** = decided, not built; **idea** = in no plan, the user decides.

## The goal in five sentences

1. The wind is the only steering, so it has to be worth reading.
2. Every height has its own wind; the player steers by choosing a height.
3. The land bends that wind in ways a player can guess by looking: valleys, slopes, tops, forests.
4. The hour and the weather change it, so the same valley is another flight in the morning, at noon, at night and in a storm.
5. A mistake costs time, never the flight.

Rules for every effect:

- It moves the air, never the balloon directly. There is no steering.
- It is readable in the world before the player is in it, not only in the panel.
- It is forgiving: a mistake costs time, never the flight.
- It follows from the seed and `sim.time`, so the same world behaves the same way.

## All winds at a glance

| Wind | Mark | Where | What it is good for |
|---|---|---|---|
| Wind layers | built | everywhere, 0 to 400 m | choosing a direction |
| Turning winds | built | everywhere | waiting for a better direction |
| Wind rivers | built | streams at about 90 to 140 m and 190 to 230 m, higher over mountains and the snowy highland | travelling far, fast |
| Along the valley | built | low in valleys | following a valley, speed in passes |
| Slope lift and sink | built | near slopes, in wind | climbing for free, minding the far side |
| Sun lift | built | sunny slopes by day | climbing for free in the afternoon |
| Mountain waves | built | far above high tops | great heights |
| Forest, open land, windy tops | built | low above the ground | slowing down or speeding up |
| Calm near the ground | built | lowest 15 m | gentle landings at every hour |
| Storm updrafts, rough air, sinking gusts | built | storms, behind tops, passes, steep slopes | height in storms, and respect for mountains |
| Night wind | built | slopes and valleys, night to early morning | flying out low and back higher up |
| Day wind | built | slopes and valleys, late morning to late afternoon | help on the way into the mountains |
| Day and night over flat land | built | outside valleys, low, and at about 100 to 200 m | by day travel low, at night go up to travel or stay low to drift slowly |
| Lake breeze | built | shores of large lakes | onto the land by day, out over the lake at night |
| Gust front | built | low, about a minute before a storm | a warning |

## One day in the air

What a player should meet on a clear day. One game hour is 50 seconds, so a whole day takes 20 minutes.

The rule behind it: **the hour changes where the wind blows and at which height it is fast. It never switches the wind off.** By day the land pulls the wind in, at night it lets it go. That holds for valleys and shores.

| Hours | Valleys and slopes (built) | Shores of large lakes (built) | Flat land (built) | Higher up |
|---|---|---|---|---|
| 21 to 7, night | night wind flows down the valley | light wind out over the lake | low wind a little slower, faster at 100 to 200 m | layers |
| 7 to 11, morning | the usual wind comes back, then turns up the valley | the usual wind, then onto the land | low wind picks up | layers; first sun lift on east slopes |
| 11 to 17, day | day wind blows up the valley | from the lake onto the shore | low wind faster, with soft gusts | layers; most sun lift |
| 17 to 21, evening | the usual wind comes back, then turns down the valley | the usual wind, then out over the lake | low wind eases, the one above picks up | layers; sun lift ends |

**In one line:** valleys, slopes, flat land and shores all know the hour.

# The winds as they are today

## What the player is told

| Effect | Where | When | Player |
|---|---|---|---|
| Wind layers | everywhere | always | Every height has its own wind. Choose a height to choose a direction. |
| Along the valley | low in valleys | always | Low down, the wind follows the valley. Narrow passes are fast. |
| Night and day wind | valleys and slopes, mostly in the mountains | clear days and nights | On clear nights the air flows down the valleys, by day it blows up them. Morning and evening it turns round. |
| Day and night over flat land | outside valleys | clear days and nights | By day the low wind is lively. At night it is slower, and faster higher up. |
| Lake breeze | shores of large lakes | clear days and nights | By day the wind blows from large lakes onto the land, at night back out. |
| Slope lift | near slopes | when wind blows at them | Air rises where wind meets a slope and sinks behind it. |
| Sun lift | near slopes facing the sun | clear days, most in the early afternoon | Sunny slopes lift you, dry ones most, snowy ones hardly at all. Buzzards and eagles circle there. |
| Mountain waves | far above the highest tops | when strong wind blows over them | High above a tall mountain in strong wind the air rises, higher than your burner can take you. |
| Gust front | low, outside wind rivers | about a minute before a storm | When a dark line runs over the water, or the trees turn pale in a line, a storm is a minute behind. That gust blows hard low down; climb above it or ride it. |
| Storm updrafts | at every height | storms | Storms lift you in wide updrafts. Between them the air sinks, more gently, also low down. |
| Rough air | well above the ground | in storms, and in strong wind behind mountain tops and in narrow passes | The air shakes the balloon. Go lower, or away from the mountain, and it is calm again. |
| Sinking gusts | behind steep slopes | now and then, in strong wind | Behind steep slopes the air can suddenly drop for a few seconds. Cross them with height to spare. |
| Kind of ground | low above forests, heath and tops | always | Forests slow the wind low above them. Over open heath and on mountain tops it blows harder. |
| Turning winds | everywhere | always, slowly | The winds turn slowly through the day. If none blows your way, land and wait a while. |
| Calm near the ground | lowest metres | always | Close to the ground the wind is weak. That makes landing gentle. |
| Wind rivers | narrow streams high up | always, always in the same place | Bundles of long ribbons are fast wind. Match their height to ride along. |
| Weather | everywhere | changes every few minutes | Storms blow harder, mist is slow, and clouds weaken the sun's lift. |

## How they combine

`Simulation.windAt()` works this out for any place and height, in this order:

1. The free wind of the layers, times the weather's wind factor.
2. A valley turns it, and speeds it up or calms it.
3. Slopes make this wind rise or sink. Sun lift is added on top.
4. The hour makes the level wind faster or slower. The breeze takes its place at the shores of large lakes, and night or day wind in valleys, as far as the hour and the weather allow. On open slopes night or day wind is added. Where a valley meets a lake, the wind of the valley goes first.
5. Close to the ground all of it gets weaker, and on tops all of it gets stronger.
6. Low above trees the level wind is slower, and low above open land faster.
7. Before a storm the gust front takes the place of the level wind, before the ground weakens it (step 5).
8. High above tall mountains, mountain waves are added on top. So are storm updrafts, the bumps of rough air and sinking gusts. The bumps stay away from the ground; the ground weakens the storm's drafts and the gusts like all wind.
9. Inside a wind river, the river replaces all of it, softly towards its edges.

Everything that shows wind reads `windAt()`, never one effect alone. Only the circling birds pick their places by sun lift.

The wind can also be heard: louder and higher the faster it blows (`sound.windSpeed`). It is always the wind at the balloon, also while the looking glass shows something far away. Now and then a gust is heard (`sound.gusts`). These gusts are only sound and do not move the balloon. The bumps of rough air do, and are heard as well, because the wind at the balloon changes.

The balloon eases towards the wind around it (`flight.windGrip`), and rising or sinking air carries it up or down.

Pale ribbons run along the way the air takes (`airPaths`). Short ones show the free wind above and below the balloon, each at its own height, and also the wind inside a wind river. Where the land shapes the wind they are long and show from farther away: up a slope and down behind it, up from sunny ground, along a valley, over windy tops, in mountain waves, in storm updrafts, and in the rough air and sinking gusts of the mountains, stronger where the effect is stronger. Night and day wind have them too. A sheltered valley is too calm for any. Wind rivers have ribbons of the same look, but longer, thicker and in bundles, seen from as far as the land (`riverView`). The colour of the ribbons is always the same and says nothing about the effect. Code: `src/render/airPaths.ts`, `landEffect()` in `src/sim/effects.ts`.

- **Player:** Short ribbons show the free wind. Long ones show where the land bends it: where they climb, the air will lift you.

## Names of the effects

The top of the wind panel shows the wind at the balloon: its speed and where it blows to. The rows below show the wind at each height. All arrows are relative to the direction of view.

A bold line in the panel on the left names what shapes the wind at the balloon now. Several can apply at once. Weak lifts that are only felt together go by the name of the strongest one. The names are in `src/data/windAndWeather.ts`, and `src/sim/effects.ts` decides which apply. Below the climb and the speed, above that line, stands whether the air rises or sinks. Both stay when the wind panel is hidden.

While rain or snow on the balloon is felt, "wet" stands after them. It is not wind, see "Wet balloon" in [weather.md](weather.md).

| Name | Meaning |
|---|---|
| Free wind | Only the wind layer of this height. |
| Night wind | Cool air flows down the valley or slope. |
| Day wind | Air blows up the valley or slope towards the warm mountains. |
| Lively day air | By day the low wind is faster and a little gusty. |
| Slow night air | At night the low wind is slower. |
| Fast night air | At night the wind is faster at about 100 to 200 m. |
| Along the valley | A valley turns the wind along itself. |
| Narrow pass | A valley turns the wind and makes it faster. |
| Sheltered valley | The wind blows across the valley, so it is weak down here. |
| Slope lift, slope sink | Wind blows up a slope, or down behind one. |
| Sun lift | A sunny slope warms the air, and it rises. |
| Mountain wave | Strong wind over a high top makes the air rise far above it, or sink behind it. |
| Storm updraft, storm downdraft | A storm makes the air rise in wide places, or sink between them. |
| Rough air | Bumps: the wind around the balloon changes every few seconds. |
| Sinking gust | Behind a steep slope the air drops for a few seconds. |
| Gust front | The band of strong wind that comes before a storm. |
| Slowed by trees | A forest below slows the wind. |
| Open land | Nothing on the heath below holds the wind, so it is faster. |
| Windy top | A hill or mountain top is close below, where the wind is faster. |
| Calm near the ground | The ground slows the wind, so it is weak here. |
| Wind river | The balloon is in a river or at its edge. No other effect counts there. |

## Wind layers

- **Rule:** each layer blows purely at its height in `wind.heights`, measured from water level and not from the ground. The gaps grow with height: low down a few metres change the wind, high up it takes a longer climb and is easier to hold. Each is turned against the one below by about `wind.veer`, and higher ones are usually faster. Between two layers the wind blends. Direction and speed also shift slowly over land and time (`wind.turns`, `wind.speeds`), see "Turning winds".
- **Seen by:** the wind panel, short ribbons, clouds and their shadows on the land, flocks, smoke from landmarks, steam from hot springs, spray of waterfalls, snow plumes on mountain tops, ribbons on stone cairns, prayer flags in the mountains, scarves of snowmen, leaning plants, rain and snow.
- **Use:** climb or sink until the wind blows your way.
- **Code:** `src/sim/wind.ts`

## Turning winds

- **Rule:** the winds of all heights swing slowly to and fro together (`windSwing`), and the seed gives every world a compass of its own. They keep their order, each turned against the one below, so over low land almost every direction is in reach at some height. Over high ground the lowest layers are missing, and often no height blows your way: that is wanted, see "Decided by the user". Waiting about 5 minutes, or 6 game hours, usually turns them by about 45°, and longer waits by more. Sometimes they hardly change for a while. The turn follows from the seed and the time alone, and is hardly ever faster than 40° a minute. Wind rivers do not turn.
- **Seen by:** the arrows of the wind panel, and everything that shows the wind layers.
- **Use:** if no height blows your way, land, drop the anchor and wait, or fly on and try again later.
- **Code:** `windTurn()` in `src/sim/wind.ts`

## Along the valley

- **Rule:** in a valley the wind turns along it (`relief.follow`). Wind that blows along the valley keeps its speed, and narrow passes add up to `relief.pass`. Wind straight across leaves the valley nearly calm. The effect fades out above the valley walls.
- **Seen by:** long ribbons, plants, smoke, and the low rows of the wind panel.
- **Use:** drop into a valley to follow it, or climb out to leave it.
- **Code:** `src/sim/relief.ts`

## Night wind and day wind

- **Night:** once the sun is gone, the air on the slopes cools, becomes heavy, gathers in the valleys and flows out towards low land (`dailyWind.night`).
- **Day:** the sun warms the slopes and the valley breathes in: the wind blows up the valley (`dailyWind.day`). It is a little weaker than the night wind but reaches higher (`dailyWind.valleys.day`, `higher`).
- **Between them** the clock never takes the wind away: as one fades, the wind of "Along the valley" comes back in its place, and gives way again as the next one grows. Where it blows against the daily wind, it is weak for a moment while it turns round. A valley can still be sheltered then, where the free wind blows straight across it. Slopes turn a little before the valleys (`dailyWind.slopes.earlier`).
- **In valleys** it takes the place of the wind that the valley has turned. So on a clear night it always flows down, whatever blows above. It is stronger in deep valleys and in passes, and reaches as high as the valley is deep, at least `dailyWind.valleys.reaches`.
- **Which end is down:** the lowest ground some way off in both directions decides, and the lie of the land farther out, mostly along rivers, which all lie at height 0 (`dailyWind.valleys.floor`, `lie`, `drop`). Where neither end is lower there is no daily wind, and it fades out where its way turns round.
- **On open slopes** it is a light wind on top of the free one, down at night and up by day (`dailyWind.slopes`).
- **Level only:** it never rises or sinks, and slope lift and sinking gusts come from the wind without it, so nothing counts twice and nothing presses a balloon onto the ground at night.
- **Weather:** clouds halve it, rain nearly stops it, and storms have none (`dailyWind.weather`). Mist does not weaken it. It then follows the free wind as described in "Along the valley".
- **Seen by:** long ribbons along the valley, the low rows of the wind panel, the bold line on the left, smoke that lies down the valley under clouds that go another way, plants and water.
- **Player:** On clear nights the air flows down the valleys, by day it blows up them. Morning and evening it turns round.
- **Use, "the box":** drop into the valley and drift out, climb, and come back on a layer above. By day the valley helps you on into the mountains.
- **How well it carries:** in six worlds, about 8 of 10 drifts of 5 minutes, 30 m above a good valley, ended lower than they began. Half of them came about 500 m far, one in ten more than 1.2 km; many valleys are short and end in open land.
- **To try it:** "Night wind" and "Day wind" in the debug panel's list of places.
- **Code:** `src/sim/dailyWind.ts` for the hours, `addDaily()` and `down()` in `src/sim/relief.ts`

## Day and night over flat land

- **Rule:** outside valleys the hour changes how fast the level wind blows, never where to (`dailyWind.flat`). The hours are those of night and day wind. Heights are above the ground.
- **Day:** the sun stirs the air, so the low wind is faster, with soft gusts. It begins above the lowest 15 m and fades out above usual low flight. This stays so on purpose: it only makes the level wind faster, on most days, so near the ground it would make every landing by day harder and add nothing to choose.
- **Night:** the low air slows down, also at the ground, and the wind above it, at about 100 to 200 m, is faster. Wind rivers stay much faster.
- **Between them** the wind has its usual speed.
- **Weather:** clouds halve it, rain nearly stops it, and storms have none, as for night and day wind.
- **Where not:** in valleys night and day wind take its place, and it does not change them. Close above tops the wind stays as it is. Slope lift, sinking gusts and mountain waves come from the wind without it. It never rises or sinks.
- **Seen by:** the rows of the wind panel, the bold line on the left, short ribbons, which are longer in faster air, smoke, and the sound of the wind. At night plants and water are a little calmer. It makes no long ribbons, because it is everywhere.
- **Player:** By day the low wind is lively. At night it is slower, and faster higher up.
- **Use:** by day travel low. At night go up to travel, or stay low to drift slowly.
- **Code:** `flatSpeed()` in `src/sim/dailyWind.ts`, `overHour()` in `src/sim/relief.ts`, `Simulation.hourSpeed()`

## Lake breeze

- **Rule:** at the shores of large lakes a light wind takes the place of the level wind, whatever blows above: by day from the lake onto the land, at night back out over the water (`dailyWind.lakes`). The land warms and cools faster than the water. The hours are those of night and day wind.
- **Where:** full up to about 250 m from the shore, on land and over the water, and gone at about 500 m. Low only (`lakes.reaches`). Large means lakes of more than about 1.4 km², which are some three to nine in 20 by 20 km; the others are less than half that size and have none (`lakes.large`). None in the middle of a lake, in narrow arms, at rivers and at mountain lakes. Islands do not count as shore.
- **Between the two** the usual wind comes back, as in valleys. Where it blows the other way, the wind is weak for a moment while it turns round.
- **Weather:** clouds halve it, rain nearly stops it, and storms have none.
- **What it does not do:** it never rises or sinks, and the livelier or slower wind of the hour does not change it. Slope lift comes from the wind without it. Wind rivers replace it.
- **Seen by:** long ribbons along the shore, "Lake breeze" in the panel on the left, smoke, plants, and calmer water, because it is slower than the usual wind.
- **Player:** By day the wind blows from large lakes onto the land, at night back out.
- **Use:** by day go low to come ashore, at night go low to drift out. Climb above it to leave. While it is full there is less choice of direction near the shore: the widest gap between those in reach is typically about 50 degrees, 30 without it.
- **Code:** `src/sim/lakeBreeze.ts`, `Simulation.breeze()`. Debug panel: "Lake breeze, 14:00".

## Slope lift

- **Rule:** air rises where wind blows up a slope and sinks, more gently, where it blows down one (`relief.lift`, `relief.sink`, at most `relief.maxLift` and `relief.maxSink`). Slopes flatter than `relief.gentle` do nothing. It fades with height above the ground and ends at `relief.liftNone`. It needs wind, not sun, so it also works at night.
- **Why sinking is gentler:** slope sink reaches the ground, but it is only about half as strong as slope lift. This stays so on purpose: it blows behind every slope in any wind, so it should cost a little height, not a landing at each hill. Sinking gusts are the sharp part, now and then.
- **Seen by:** long ribbons that climb the slope or dip behind it, "Air rising" or "Air sinking" in the panel on the left, the level mark on the burner slider, smoke.
- **Use:** let the windward side carry you over a mountain, and heat early before the far side.
- **Code:** `src/sim/relief.ts`

## Kind of ground

- **Rule:** each biome says how its ground shapes the air above it (`air` in `src/data/biomes.ts`): how well the sun warms it, see "Sun lift", and how fast the wind blows low above it. Trees slow it, and over the open heath it is faster. That holds fully up to the first height of `ground.low` above the ground, and ends at the second. It changes only the level wind, not rising or sinking air. Over water nothing slows the wind.
- **Tops:** close above hill and mountain tops all wind is faster, rising and sinking air included, by up to `ground.tops.faster`. A top is ground that lies higher than the land around it (`ground.tops.rise`).
- **Seen by:** the low rows of the wind panel, the bold line on the left, plants that lean less or more, smoke, short ribbons that are shorter in slow air, and long ribbons over tops.
- **Use:** sink low over a forest to slow down or to land gently. Stay low over the heath to travel. Expect a push when crossing a top.
- **Code:** `src/sim/groundAir.ts`, `overGround()` and `overTop()` in `src/sim/relief.ts`

## Calm near the ground

- **Rule:** at the ground, and at the water, only `groundCalm.left` of the wind is left, rising and sinking air included. It grows back to full strength at `groundCalm.top` above the ground.
- **Seen by:** the lowest row of the wind panel, and smoke close to the ground. Water shows the wind too, see "Wind on the water". In the Snowfield, snow drifts low over the ground as the wind blows there, and in dry weather dust does so over the bare ground of the Dry steppe in stronger wind (`groundDrift`, `src/render/groundDrift.ts`); in a calm both lie still. The wind also carries leaves in the Wild wood, white seeds over the Meadow, pale ones over the Dry steppe, and petals from flower fields in the colour of each field (`blown`, `src/render/blownLeaves.ts`). They fly as the wind blows at their own height, more of them in stronger wind, none in a calm, in rain, or over water and snow, and they show only around a low balloon. All of this is only a sight. Plants lean as the wind blows at the height of a treetop (`treetop`), and gusts run over them as fast.
- **Use:** come down early and let the last metres slow you before the basket touches. After take-off, expect the wind to pick up again.
- **Code:** `Simulation.groundCalm()`

## Wind on the water

- **Rule:** lakes and rivers show the wind that blows over them at the height of a treetop. Where gusts touch the water it is rough and dark, and the patches are drawn out along the wind and drift with it (`waterWind.rough`). In still air the water is pale and smooth. Stronger wind makes higher waves (`waterWind.waves`) and white crests (`waterWind.crests`). It is only a sight and does not move the balloon.
- **Seen by:** the water itself, close by and from high up.
- **Player:** Dark patches on the water are gusts. They drift the way the wind blows down there.
- **Use:** read the low wind from above before you come down over a lake.
- **Code:** `src/render/water.ts`, with the map of the wind from `src/render/sway.ts`

## Sun lift

- **Rule:** air rises over slopes that face the sun: east in the morning, south around noon, west later. North slopes and flat land get none. It never makes air sink.
- **Hours:** it begins at `sunLift.from`, is full from `sunLift.full` to `sunLift.fading`, and is over at `sunLift.over`. A stronger sun lifts faster (up to `sunLift.most`) and higher (from `sunLift.low` to `sunLift.high` above the ground).
- **Weather:** clouds weaken it (`sunLift.clouds`), rain nearly stops it, a storm stops it.
- **Ground:** dry land warms the air best, so in the Dry steppe gentler slopes are enough. Forests and marshes warm it less, snow and water hardly at all (`ground.warms`), also snow on mountains.
- **Slopes:** gentler ones count than for slope lift (`sunLift.gentle`, `sunLift.steep`), so plain hills work too.
- **Seen by:** common buzzards and golden eagles circling on still wings, only where it is strong, and everything that shows slope lift. The birds that wander alone (`src/sim/wanderers.ts`) show neither this nor the wind.
- **Use:** climb with little burner in the afternoon, and expect to need more heat at night.
- **Code:** `src/sim/sun.ts`, `src/sim/relief.ts`, `src/sim/airBirds.ts`

## Mountain waves

- **Rule:** when strong wind blows over a high top (`waves.least`), the air far above it rises in a wave that stands still while the wind blows through it. It begins above the lift of the slopes (`waves.above`), reaches from the windward side to a little behind the top (`waves.lift`), and ends far above where the burner gives out (`waves.ends`). Farther behind, the air sinks, more gently (`waves.sink`). Tops close together do not add up: the strongest counts.
- **Wind:** the free wind at the height of the top decides how strong a wave is and which way it lies (`waves.wind`). A usual wind gives a weak one, a strong wind on a clear day a good one, and storms the strongest (`waves.most`). It needs no sun.
- **Seen by:** cloud caps, which sit on such tops in the same wind, long ribbons high above them, "Air rising" or "Air sinking" and the name in the panel on the left, and the level mark on the burner slider.
- **Player:** A smooth cloud cap on a tall mountain means that the air rises high above it.
- **Use:** climb to where the burner gives out before you reach the mountain, come in from the windward side, and keep the burner fully open. The wave then carries you above the usual limit, until the wind blows you out of it.
- **Code:** `src/sim/waves.ts`

## Storm updrafts

- **Rule:** in a storm the air rises in wide updrafts and sinks, more gently, between them (`roughAir.drafts`). They come and go with the wind of the storm (`roughAir.storm`), so rain has none. Each stays over its place while it slowly turns into another, and the wind carries the balloon through one after the other. They reach down to the ground, where they are weakened like all wind (see "Calm near the ground"), and end where mountain waves end. Both add up, so a storm over high mountains takes a balloon highest of all.
- **Seen by:** long ribbons that climb or sink around the balloon, "Air rising" or "Air sinking" and the name in the panel on the left, and the level mark on the burner slider.
- **Player:** Storms lift you in wide updrafts, and the air sinks gently between them, also low down.
- **Use:** climb as high as the burner takes you and keep it fully open while the air rises. Low down, watch the level mark: where the air sinks, a little more burner holds you up. To stay out of them, land and drop the anchor.
- **Code:** `src/sim/roughAir.ts`

## Gust front

- **Rule:** before each storm one band of strong wind crosses the land (`gustFront`). It reaches the balloon about a minute before the storm begins (`gustFront.before`) and comes from a side that chance picks for each storm. Only a storm by the world's own weather has one, not one set in the debug panel.
- **Wind:** in the band 14 m/s takes the place of the level wind, about twice the usual low wind in rain. Full up to 70 m above the ground, gone at 130 m. It never rises or sinks. The ground weakens it like any wind: 3 m up it is about 6 m/s.
- **How long:** the band moves faster than the air in it, so it always passes. A low balloon that rides it is carried for about 20 seconds and 250 m, a landed one feels it for about 10 seconds.
- **Where it is:** weather has no place on the map, so the band is laid out around the balloon when it sets out. Then it runs in a straight line, whatever the balloon does. It is not saved: a loaded journey lays it out again for the same time.
- **How often:** as often as storms, about one in an hour of flight, sometimes two within ten minutes.
- **Seen by:** a dark, rough band on the water, seen from as far as the rain allows; trees and grass that turn pale and lean, within some 400 m; flying leaves around the balloon, long ribbons, "Gust front" in the panel on the left, and the sound of the wind. Distant lightning flashes on the side it comes from.
- **Player:** When a dark line runs over the water, or the trees turn pale in a line, a storm is a minute behind. That gust blows hard low down; climb above it or ride it.
- **Use:** a warning in time to land, or to climb into the updrafts to come.
- **Code:** `src/sim/gustFront.ts`, `WeatherPlan.nextStorm()`, `frontAt()` in `src/render/sway.ts`, `src/render/blownLeaves.ts`. Debug panel: "Gust front, before a storm".

## Rough air

- **Rule:** small bumps push the balloon to all sides, up and down for a few seconds each, and even out over time (`roughAir.bumps`). The air is rough in three places:
  - in storms, everywhere;
  - behind mountain tops, around their height, when the wind blows over them (`roughAir.lee`). It can be felt on usual days, and storms make it worst. Lower tops do it less;
  - in narrow passes, where the wind is squeezed (`roughAir.pass`).
- **Smooth:** the windward side of a top and the mountain wave above it, outside storms. In wind rivers there are never bumps either.
- **Not near the ground:** bumps begin 40 m up and are full at 120 m, in passes at 75 m (`roughAir.low`, `roughAir.near`). This stays so on purpose: they push to the sides at random, so the burner cannot answer them, and they would only spoil landings. The rising and sinking air of a storm and sinking gusts do reach the ground, because the burner can.
- **Seen by:** ribbons that wind up and down behind a mountain and in a pass, the basket and envelope that swing, the changing sound of the wind, and the name in the panel on the left.
- **Player:** In storms, behind mountain tops and in narrow passes the air is rough. Low down there are no bumps.
- **Use:** pass a tall mountain well above it, on its windward side or low in the valley. In a storm the bumps are gone low down, but its air still rises and sinks there. Land and wait to be rid of both.
- **Code:** `src/sim/roughAir.ts`, `lee()` in `src/sim/waves.ts`, `pass()` in `src/sim/relief.ts`

## Sinking gusts

- **Rule:** where wind runs down a steep slope, the usual slope sink now and then grows for a few seconds, up to `roughAir.gusts.most`. The stronger the wind and the steeper the slope, the surer (`roughAir.gusts.spill`). They reach as high as slope lift and down to the ground, which weakens them like all wind in the last metres (see "Calm near the ground"). They can press a low balloon onto the slope, but a full blast is stronger.
- **Seen by:** long ribbons that dip steeply behind a slope, "Air sinking" and the name in the panel on the left, and the level mark on the burner slider, which jumps up.
- **Player:** Behind steep slopes the air can suddenly drop for a few seconds. Cross them with height to spare.
- **Use:** heat before the far side, and give a full blast when the air drops. It is soon over. Low behind a steep slope there is little time for that.
- **Code:** `gust()` in `src/sim/roughAir.ts`, `spill()` in `src/sim/relief.ts`

## Wind rivers

- **Rule:** narrow streams of about `rivers.speed`, fixed in place by the seed. They never end or loop. Two sets cross each other at different heights (`rivers.heights`), and both rise over mountains and over the highland of the Snowfield. Neighbours in one set flow in opposite directions.
- **Holding on:** air drifts towards the middle (`rivers.pull`), so a river keeps the balloon in sideways. Only height decides whether it stays in.
- **Weather:** rivers feel the weather's wind factor only partly (`rivers.weather`).
- **Seen by:** bundles of long, pale ribbons around an open middle, and gaps in the clouds. The wind panel does not mark them: the player finds a river by its ribbons.
- **Use:** drift in at the right height, follow its rises and falls, and climb or sink to leave.
- **Code:** `src/sim/rivers.ts`, `src/render/riverView.ts`

# What is still to come

## Weather and wind (step 8)

The wind follows a change of the weather more slowly than the sky does (`weather.windSeconds`), so it never jumps. The numbers are `wind` and `dark` of each kind in `WEATHER`. The weather itself is in [weather.md](weather.md).

| Weather | Today | Wanted |
|---|---|---|
| Clear | normal wind, full night and day wind, in valleys, over flat land and at lakes | good as it is |
| Cloudy | 1.15 times the wind, less sun lift, half the night and day wind and lake breeze | good as it is |
| Rain, snow | 1.25 times, almost no sun lift, night or day wind | steady wind |
| Storm | 1.75 times, no sun lift, night or day wind, updrafts, rough air, announced by a gust front | good as it is |
| Mist | 0.55 times, much less sun lift, full night and day wind | good as it is: mist is mostly a sight |

## Which wind will win

The order in "How they combine" above, with all parts:

1. The free wind of the layers, times the weather.
2. The valley turns it. The hour makes it faster or slower. Night or day wind takes its place, as strongly as the hour and the weather allow. At large lakes the lake breeze does the same.
3. Slopes make it rise or sink, and sun lift is added. Slopes use the wind without the daily wind, so nothing counts twice.
4. A gust front takes the place of the level wind.
5. The ground calms it; tops, forests and open land change it.
6. Waves, storm updrafts, rough air and sinking gusts are added; bumps and waves only away from the ground.
7. Inside a wind river, the river replaces everything.

## What stands between the game and the goal

Measured on 30,000 places in six worlds, each 30 by 30 km.

| Finding | Meaning for the goal |
|---|---|
| Valleys cover about 15 % of the land: 46 % of the Mountains, 12 % of the Snowfield, 9 % of the Meadow, and only 2 to 8 % elsewhere. | Night and day wind are a feature of the **mountains**. Elsewhere day and night over flat land and the lake breeze show the hour. |
| Half of all valleys are less than 28 m deep. Channelled wind there is full only up to about 20 m and gone at about 60 m, while the lowest 15 m are calmed. | Too thin to fly in. Done: the daily wind has a height of its own, at least 50 m and more in deep valleys. |
| The game knew which way a valley runs, but not which end is **down**. | Done. Over 600 m the floor drops 24 m in half of all valleys, which is clear enough. In 13 % it drops less than 3 m, mostly because all rivers lie at height 0. There, the lie of the land farther around decides, or there is no daily wind. |
| The way of a valley wind can flip where two valleys meet or at a pass. | Done: at such places the daily wind fades to nothing instead of jumping. |
| Weather comes everywhere at once; it has no place on the map. | A gust front cannot come from a storm cloud. Done: it is a band that crosses the land around the balloon shortly before the weather changes. |
| Skipping time while landed moves the hour. | Good as it is: resting until night or noon becomes a way to choose a wind. |

None of this changes what a seed generates, so existing worlds stay as they are.

## Decided by the user

- Not every direction has to be in reach at any time. Waiting for another wind or better weather is part of the game.
- No regular windless hours: the clock alone never takes the wind away. The calm dawn and dusk planned earlier are dropped.
- The hour changes where the wind blows and at which height it is fast, see "One day in the air". Flat land and shores feel it too.
- Mist does not weaken any wind but by its own wind factor. It is mostly a sight.
- Morning mist stays in the valleys as it is today, with the same hours and as often. The night wind never empties a valley of it.
- On clear, calm nights the night wind always flows down the valley, whatever blows above, so the player can plan on it.
- The day brings soft gusts over flat land that change only the speed of the wind. Landing stays as gentle as today.
- Names in the wind panel: "Night wind", "Day wind", and "Along the valley" for what was called "Valley wind".
- A gust front comes before a storm, as a warning. How clearly it shows, and how rare storms are, stay as they are.
- No extra mist at the mouths of valleys.
- New effects need not protect the player from landing: they may push the balloon down to the ground, as long as the burner can hold against them. A landing is not a lost flight. Of the effects built before, sinking gusts and the rising and sinking air of storms now reach the ground too.
- Bumps stay away from the ground, slope sink stays gentler than slope lift, and the lively day air stays above the lowest metres. The reasons stand at each of them.

## Order of building

Each part is flown and approved before the next.

1. Night and day wind in valleys and on slopes, with the usual wind between them: built.
2. Day and night over flat land: built.
3. Lake breeze: built.
4. Mist at the mouths of valleys: dropped by the user.
5. Gust front, which ends step 8: built.
