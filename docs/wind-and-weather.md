# Wind and weather: the rules

The one place that says how wind and weather behave, for development and for everything the player is told (help text, hints, a later guide).

**How to keep it true**

- A change to a rule changes this file in the same commit. A new effect gets a section with the same four parts: rule, how the player sees it, how to use it, where it lives.
- Exact numbers live only in the code. This file names the setting, for example `sunLift.most`. All settings of wind and weather, the kinds of weather and the names of the effects are together in `src/data/windAndWeather.ts`, whose first lines also say which file holds which formula.
- "Player" lines are written in plain words, so that they can be used in the game as they are.
- Rules that are not built yet stand under "Planned" and nowhere else.

## The effects at a glance

| Effect | Where | When | Player |
|---|---|---|---|
| Wind layers | everywhere | always | Every height has its own wind. Choose a height to choose a direction. |
| Valley wind | low in valleys | always | Low down, the wind follows the valley. Narrow passes are fast. |
| Slope lift | near slopes | when wind blows at them | Air rises where wind meets a slope and sinks behind it. |
| Sun lift | near slopes facing the sun | clear days, most in the early afternoon | Sunny slopes lift you, dry ones most, snowy ones hardly at all. Large birds circle there. |
| Mountain waves | far above the highest tops | when strong wind blows over them | High above a tall mountain in strong wind the air rises, higher than your burner can take you. |
| Storm updrafts | well above the ground | storms | Storms lift you in wide updrafts. Between them the air sinks, more gently. |
| Rough air | well above the ground | in storms, and in strong wind behind mountain tops and in narrow passes | The air shakes the balloon. Go lower, or away from the mountain, and it is calm again. |
| Sinking gusts | behind steep slopes | now and then, in strong wind | Behind steep slopes the air can suddenly drop for a few seconds. Cross them with height to spare. |
| Kind of ground | low above forests, heath and tops | always | Forests slow the wind low above them. Over open heath and on mountain tops it blows harder. |
| Turning winds | everywhere | always, slowly | The winds turn slowly through the day. If none blows your way, land and wait a while. |
| Calm near the ground | lowest metres | always | Close to the ground the wind is weak. That makes landing gentle. |
| Wind rivers | narrow streams high up | always, always in the same place | Bundles of long, thick ribbons are fast wind. Match their height to ride along. |
| Thin air | high up | always | High up the air is cold and thin, and the burner gets weaker. |
| Weather | everywhere | changes every few minutes | Storms blow harder, mist is slow, and clouds weaken the sun's lift. |

## How they combine

`Simulation.windAt()` works this out for any place and height, in this order:

1. The free wind of the layers, times the weather's wind factor.
2. A valley turns it, and speeds it up or calms it.
3. Slopes make this wind rise or sink. Sun lift is added on top.
4. Close to the ground all of it gets weaker, and on tops all of it gets stronger.
5. Low above trees the level wind is slower, and low above open land faster.
6. High above tall mountains, mountain waves are added on top. So are storm updrafts, the bumps of rough air and sinking gusts, all away from the ground.
7. Inside a wind river, the river replaces all of it, softly towards its edges.

Everything that shows wind reads `windAt()`, never one effect alone. Only the circling birds pick their places by sun lift.

The wind can also be heard: louder and higher the faster it blows (`sound.windSpeed`). It is always the wind at the balloon, also while the looking glass shows something far away. Now and then a gust is heard (`sound.gusts`). These gusts are only sound and do not move the balloon. The bumps of rough air do, and are heard as well, because the wind at the balloon changes.

The balloon eases towards the wind around it (`flight.windGrip`), and rising or sinking air carries it up or down.

Pale ribbons run along the way the air takes (`airPaths`). Short ones show the free wind above and below the balloon, each at its own height, and also the wind inside a wind river. Where the land shapes the wind they are long and show from farther away: up a slope and down behind it, up from sunny ground, along a valley, over windy tops, in mountain waves, in storm updrafts, and in the rough air and sinking gusts of the mountains, stronger where the effect is stronger. A sheltered valley is too calm for any. Wind rivers have ribbons of the same look, but longer, thicker and in bundles, seen from as far as the land (`riverView`). The colour of the ribbons is always the same and says nothing about the effect. Code: `src/render/airPaths.ts`, `landEffect()` in `src/sim/effects.ts`.

- **Player:** Short ribbons show the free wind. Long ones show where the land bends it: where they climb, the air will lift you.

## Names in the wind panel

The top of the panel shows the wind at the balloon: its speed and where it blows to. The rows below show the wind at each height. All arrows are relative to the direction of view.

The bold line under the wind rows names what shapes the wind at the balloon now. Several can apply at once. Weak lifts that are only felt together go by the name of the strongest one. The names are in `src/data/windAndWeather.ts`, and `src/sim/effects.ts` decides which apply.

| Name | Meaning |
|---|---|
| Free wind | Only the wind layer of this height. |
| Valley wind | A valley turns the wind along itself. |
| Narrow pass | A valley turns the wind and makes it faster. |
| Sheltered valley | The wind blows across the valley, so it is weak down here. |
| Slope lift, slope sink | Wind blows up a slope, or down behind one. |
| Sun lift | A sunny slope warms the air, and it rises. |
| Mountain wave | Strong wind over a high top makes the air rise far above it, or sink behind it. |
| Storm updraft, storm downdraft | A storm makes the air rise in wide places, or sink between them. |
| Rough air | Bumps: the wind around the balloon changes every few seconds. |
| Sinking gust | Behind a steep slope the air drops for a few seconds. |
| Slowed by trees | A forest below slows the wind. |
| Open land | Nothing on the heath below holds the wind, so it is faster. |
| Windy top | A hill or mountain top is close below, where the wind is faster. |
| Calm near the ground | The ground slows the wind, so it is weak here. |
| Wind river | The balloon is in a river or at its edge. No other effect counts there. |

## Wind layers

- **Rule:** each layer blows purely at its height in `wind.heights`, measured from water level and not from the ground. The gaps grow with height: low down a few metres change the wind, high up it takes a longer climb and is easier to hold. Each is turned against the one below by about `wind.veer`, and higher ones are usually faster. Between two layers the wind blends. Direction and speed also shift slowly over land and time (`wind.turns`, `wind.speeds`), see "Turning winds".
- **Seen by:** the wind panel, short ribbons, clouds, flocks, smoke from landmarks, steam from hot springs, spray of waterfalls, snow plumes on mountain tops, ribbons on stone cairns, prayer flags in the mountains, scarves of snowmen, leaning plants, rain and snow.
- **Use:** climb or sink until the wind blows your way.
- **Code:** `src/sim/wind.ts`

## Turning winds

- **Rule:** the winds of all heights swing slowly to and fro together (`windSwing`), and the seed gives every world a compass of its own. They keep their order, each turned against the one below, so almost every direction stays in reach at some height. Waiting about 5 minutes, or 6 game hours, usually turns them by about 45°, and longer waits by more. Sometimes they hardly change for a while. The turn follows from the seed and the time alone, and is hardly ever faster than 40° a minute. Wind rivers do not turn.
- **Seen by:** the arrows of the wind panel, and everything that shows the wind layers.
- **Use:** if no height blows your way, land, drop the anchor and wait, or fly on and try again later.
- **Code:** `windTurn()` in `src/sim/wind.ts`

## Valley wind

- **Rule:** in a valley the wind turns along it (`relief.follow`). Wind that blows along the valley keeps its speed, and narrow passes add up to `relief.pass`. Wind straight across leaves the valley nearly calm. The effect fades out above the valley walls.
- **Seen by:** long ribbons, plants, smoke, and the low rows of the wind panel.
- **Use:** drop into a valley to follow it, or climb out to leave it.
- **Code:** `src/sim/relief.ts`

## Slope lift

- **Rule:** air rises where wind blows up a slope and sinks, more gently, where it blows down one (`relief.lift`, `relief.sink`, at most `relief.maxLift` and `relief.maxSink`). Slopes flatter than `relief.gentle` do nothing. It fades with height above the ground and ends at `relief.liftNone`. It needs wind, not sun, so it also works at night.
- **Seen by:** long ribbons that climb the slope or dip behind it, "Air rising" or "Air sinking" in the wind panel, the level mark on the burner knob, smoke.
- **Use:** let the windward side carry you over a mountain, and heat early before the far side.
- **Code:** `src/sim/relief.ts`

## Kind of ground

- **Rule:** each biome says how its ground shapes the air above it (`air` in `src/data/biomes.ts`): how well the sun warms it, see "Sun lift", and how fast the wind blows low above it. Trees slow it, and over the open heath it is faster. That holds fully up to the first height of `ground.low` above the ground, and ends at the second. It changes only the level wind, not rising or sinking air. Over water nothing slows the wind.
- **Tops:** close above hill and mountain tops all wind is faster, rising and sinking air included, by up to `ground.tops.faster`. A top is ground that lies higher than the land around it (`ground.tops.rise`).
- **Seen by:** the low rows and the bold line of the wind panel, plants that lean less or more, smoke, short ribbons that are shorter in slow air, and long ribbons over tops.
- **Use:** sink low over a forest to slow down or to land gently. Stay low over the heath to travel. Expect a push when crossing a top.
- **Code:** `src/sim/groundAir.ts`, `overGround()` and `overTop()` in `src/sim/relief.ts`

## Calm near the ground

- **Rule:** at the ground, and at the water, only `groundCalm.left` of the wind is left, rising and sinking air included. It grows back to full strength at `groundCalm.top` above the ground.
- **Seen by:** the lowest row of the wind panel, and smoke close to the ground. Water shows the wind too, see "Wind on the water". In the Snowfield, snow drifts low over the ground as the wind blows there (`src/render/snowDrift.ts`); in a calm it lies still. Plants lean as the wind blows at the height of a treetop (`treetop`), and gusts run over them as fast.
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
- **Seen by:** large birds circling on still wings, only where it is strong, and everything that shows slope lift.
- **Use:** climb with little burner in the afternoon, and expect to need more heat at night.
- **Code:** `src/sim/sun.ts`, `src/sim/relief.ts`, `src/render/soarers.ts`

## Mountain waves

- **Rule:** when strong wind blows over a high top (`waves.least`), the air far above it rises in a wave that stands still while the wind blows through it. It begins above the lift of the slopes (`waves.above`), reaches from the windward side to a little behind the top (`waves.lift`), and ends far above where the burner gives out (`waves.ends`). Farther behind, the air sinks, more gently (`waves.sink`). Tops close together do not add up: the strongest counts.
- **Wind:** the free wind at the height of the top decides how strong a wave is and which way it lies (`waves.wind`). A usual wind gives a weak one, a strong wind on a clear day a good one, and storms the strongest (`waves.most`). It needs no sun.
- **Seen by:** cloud caps, which sit on such tops in the same wind, long ribbons high above them, "Air rising" or "Air sinking" and the name in the wind panel, and the level mark on the burner knob.
- **Player:** A smooth cloud cap on a tall mountain means that the air rises high above it.
- **Use:** climb to where the burner gives out before you reach the mountain, come in from the windward side, and keep the burner fully open. The wave then carries you above the usual limit, until the wind blows you out of it.
- **Code:** `src/sim/waves.ts`

## Storm updrafts

- **Rule:** in a storm the air rises in wide updrafts and sinks, more gently, between them (`roughAir.drafts`). They come and go with the wind of the storm (`roughAir.storm`), so rain has none. Each stays over its place while it slowly turns into another, and the wind carries the balloon through one after the other. They begin well above the ground (`roughAir.low`) and end where mountain waves end. Both add up, so a storm over high mountains takes a balloon highest of all.
- **Seen by:** long ribbons that climb or sink around the balloon, "Air rising" or "Air sinking" and the name in the wind panel, and the level mark on the burner knob.
- **Player:** Storms lift you in wide updrafts, and the air sinks gently between them.
- **Use:** climb as high as the burner takes you and keep it fully open while the air rises. To stay out of them, fly low.
- **Code:** `src/sim/roughAir.ts`

## Rough air

- **Rule:** small bumps push the balloon to all sides, up and down for a few seconds each, and even out over time (`roughAir.bumps`). The air is rough in three places:
  - in storms, everywhere;
  - behind mountain tops, around their height, when the wind blows over them (`roughAir.lee`). It can be felt on usual days, and storms make it worst. Lower tops do it less;
  - in narrow passes, where the wind is squeezed (`roughAir.pass`).
- **Smooth:** the windward side of a top and the mountain wave above it, outside storms. Near the ground (`roughAir.low`, `roughAir.near`) and in wind rivers there are never bumps, so landing is as gentle as ever. They cost calm and a little height, never the flight.
- **Seen by:** ribbons that wind up and down behind a mountain and in a pass, the basket and envelope that swing, the changing sound of the wind, and the name in the wind panel.
- **Player:** In storms, behind mountain tops and in narrow passes the air is rough. Low down it is calmer.
- **Use:** pass a tall mountain well above it, on its windward side or low in the valley. In a storm, fly low or land and wait.
- **Code:** `src/sim/roughAir.ts`, `lee()` in `src/sim/waves.ts`, `pass()` in `src/sim/relief.ts`

## Sinking gusts

- **Rule:** where wind runs down a steep slope, the usual slope sink now and then grows for a few seconds, up to `roughAir.gusts.most`. The stronger the wind and the steeper the slope, the surer (`roughAir.gusts.spill`). They reach as high as slope lift, and never the lowest metres (`roughAir.near`), so they cost height but do not press a balloon onto the ground.
- **Seen by:** long ribbons that dip steeply behind a slope, "Air sinking" and the name in the wind panel, and the level mark on the burner knob, which jumps up.
- **Player:** Behind steep slopes the air can suddenly drop for a few seconds. Cross them with height to spare.
- **Use:** heat before the far side, and give a full blast when the air drops. It is soon over.
- **Code:** `gust()` in `src/sim/roughAir.ts`, `spill()` in `src/sim/relief.ts`

## Thin air

- **Rule:** the burner has its full strength up to `flight.thinAir.from`, measured from water level. Above that it weakens steadily, to `flight.thinAir.left` at `flight.thinAir.high`. Around there even a full blast climbs no further. The height meant for flying ends at the top wind layer; the stretch above it is margin. Only rising air carries the balloon higher, about 14 m for each m/s: mountain waves and storm updrafts do. `flight.ceiling` is a safety net above all rising air, which nobody meets. Unlike all other effects it acts on the burner, not on the wind.
- **Seen by:** the level mark on the burner knob, which moves towards full the higher the balloon is, a message the first time, and frost. Ice grows slowly from the corners of the picture from `frost.from` on, and is full at `flight.thinAir.high`. It melts on the way down, and a blast of the burner melts some of it for a moment. It is thinner outside the basket, and only a sight: it changes nothing in flight.
- **Use:** climb high for wide, fast winds and a far view, also above the clouds. Staying there takes a strong burner, and a sinking balloon is slow to catch.
- **Code:** `burnerStrength()` in `src/sim/flight.ts`, `src/render/frostView.ts`

## Wind rivers

- **Rule:** narrow streams of about `rivers.speed`, fixed in place by the seed. They never end or loop. Two sets cross each other at different heights (`rivers.heights`), and both rise over mountains. Neighbours in one set flow in opposite directions.
- **Holding on:** air drifts towards the middle (`rivers.pull`), so a river keeps the balloon in sideways. Only height decides whether it stays in.
- **Weather:** rivers feel the weather's wind factor only partly (`rivers.weather`).
- **Seen by:** bundles of long, thick, pale ribbons around an open middle, and gaps in the clouds. The wind panel does not mark them: the player finds a river by its ribbons.
- **Use:** drift in at the right height, follow its rises and falls, and climb or sink to leave.
- **Code:** `src/sim/rivers.ts`, `src/render/riverView.ts`

## Weather

- **Rule:** the seed decides the weather and its order. Each kind lasts for a time within `weather.minutes` and blends into the next. The wind follows more slowly than the sky (`weather.windSeconds`), so it never jumps.
- **Effect on flight today:** the wind factor (`wind`), which in storms also brings updrafts and rough air, and lost sunlight (`dark`), which weakens sun lift.
- **Other effects:** cloud cover, viewing distance and rain. Rain falls as snow in cold land and wherever the land below is white, such as on high mountains, with the same effect on flight. On the way there, rain and snow fall mixed. See `src/sim/snow.ts`.

| Kind | Wind | Sun lift | View |
|---|---|---|---|
| Clear | normal | full | full |
| Cloudy | a little stronger | weaker | shorter |
| Rain, snow | stronger | nearly none | short |
| Storm, snowstorm | strongest | none | very short |
| Mist | weak | much weaker | shortest |

- **Low mist:** mist gathers on low land and over water in calm nights, from `mist.from` on, lies thickest around dawn, and is gone at `mist.over`. It thins with height (`mist.depth`), so hills stand clear above it. In the Wild wood, the Pine forest and the Heath it is thicker and lies on the ground instead of at water level, however high the land is (`mist` in `src/data/biomes.ts`): it fills the hollows, and hilltops and treetops stand out. Over the Marshes it is thickest of all (`mist` of the small biome in the same file). Windy weather keeps it away (`mist.calm`, `mist.windy`). It is only a sight and changes nothing in flight. The weather called mist is something else: it closes the view at every height.
- **Mist banks:** over the Marshes low mist lies in banks with gaps between them, which drift with the wind near the water (`marshMist.banks`). At dawn thin wisps rise from the pools and lean with the wind (`marshMist.wisps`); only a low balloon sees them.
- **Green mist:** in about one night of eight, chosen by the seed, the mist over a great marsh is pale green and shines a little, from `marshMist.green.from` to `marshMist.green.over`. Clouds and wind keep it away. A small patch of it lies around every hag's hut, each calm night (`marshMist.hut`). It is only a sight and says nothing about where animals are.
- **Northern lights:** on some nights (`aurora.odds`), chosen by the seed, curtains of light hang in the north from `aurora.from` to `aurora.over`. They need an open sky, so clouds dim them and bad weather hides them. They show over snow and mountains. A strong one can also be seen from the Pine forest, lower and dimmer, and warmer land has none. Most are faint. They colour the snow a little and are only a sight.
- **Snow plumes:** strong wind blows long veils of snow off mountain tops above the snow line (`mountainAir.plumes`). They point where the wind blows up there, move as fast as it does, and grow longer and thicker with it, so they tell the wind of that height from far away. On calm days there are none.
- **Sea of mist:** in some nights (`mountainAir.sea`), chosen by the seed, low mist also fills the valleys of the Mountains, high above their floor, and the tops stand out like islands. It keeps the hours of low mist, and wind keeps it away in the same way. In other nights high valleys stay clear.
- **Shadow on the mist:** over thick mist, with a low sun behind you, the balloon's shadow falls on the mist inside small rings of colour. The shadow is drawn a little larger than a real one.
- **Glowing peaks:** for a short time around sunrise and sunset, high ground that faces the sun turns pink while the valleys are dim (`PEAK_GLOW` in `src/data/light.ts`). It counts height above water level, so clouds and a high balloon glow as well. Clouds in the sky take it away.
- **Cloud caps:** some of the highest tops wear a smooth cloud that stays in place although the wind blows through it (`mountainAir.caps`). It needs wind and some cloud in the sky, and goes in rain and storm. High above it there is a mountain wave, see there; most waves have no cap.
- **Rainbow:** a faint one stands in the spray of a waterfall when the sun is low and shines from behind you, as a real one would. Clouds hide it. It is only a sight.
- **Seen by:** the sky, and the time and weather line in the panel on the left.
- **Code:** `src/data/windAndWeather.ts`, `src/sim/weather.ts`, `src/render/haze.ts`, `src/render/groundMist.ts`, `src/sim/marshAir.ts`, `src/render/marshMist.ts`, `src/sim/aurora.ts`, `src/render/auroraView.ts`, `src/sim/mountainAir.ts`, `src/sim/peaks.ts`, `src/render/peakView.ts`, `src/render/mistShadow.ts`, `src/data/light.ts`

## Rules for every effect

- It moves the air, never the balloon directly. There is no steering.
- It is readable in the world before the player is in it, not only in the panel.
- It is forgiving: a mistake costs time, never the flight.
- It follows from the seed and `sim.time`, so the same world behaves the same way.

## Planned

Ideas for the steps in [backlog.md](backlog.md). Details are decided when each step begins. The goal for all wind, compared with what is built, is in [wind-bible.md](wind-bible.md), a draft.

- **Daily wind rhythm (step 7).** From evening to early morning, cold air slides down slopes and flows out along valleys, often against the wind above. Flying out at one height and back at another returns the balloon to where it began ("the box"). By day the valley wind turns and blows uphill. Near the ground, dawn and dusk are calm and midday is lively.
- **Weather that changes the flight (step 8).** Among others, gusts that spread out ahead of a storm.
