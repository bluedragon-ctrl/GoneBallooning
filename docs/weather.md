# Weather and the sights of the air: the rules

How weather, mist, thin air, the wet balloon and the sights in the air behave, for development and for everything the player is told. **All wind is in [wind-bible.md](wind-bible.md),** also what the weather does to it. Here wind is only named where a sight needs it or shows it.

**How to keep it true**

- A change to a rule changes this file in the same commit.
- Exact numbers live only in the code. This file names the setting, for example `mist.from`. The settings are in `src/data/windAndWeather.ts`.
- "Player" lines are written in plain words, so that they can be used in the game as they are.

## Weather

- **Rule:** the seed decides the weather and its order. Each kind lasts for a time within `weather.minutes` and blends into the next.
- **Effect on flight:** through the wind and sun lift, see [wind-bible.md](wind-bible.md), and through rain and snow on the balloon, see "Wet balloon".
- **Other effects:** cloud cover, viewing distance and rain. Rain falls as snow in cold land and wherever the land below is white, such as on high mountains, with the same effect on flight. On the way there, rain and snow fall mixed. See `src/sim/snow.ts`.

| Kind | View |
|---|---|
| Clear | full |
| Cloudy | shorter |
| Rain, snow | short |
| Storm, snowstorm | very short |
| Mist | shortest |

- **Sound of rain:** a soft rush all around, and drops that patter on the balloon, loud in the basket and faint from outside. Both are stronger in a storm. Snow is silent, and a mix of both is quieter the more of it is snow. The loudness follows that of the wind in the settings. Numbers in `CFG.sound.rain`.
- **Low mist:** mist gathers on low land and over water in calm nights, from `mist.from` on, lies thickest around dawn, and is gone at `mist.over`. It thins with height (`mist.depth`), so hills stand clear above it. In the Wild wood, the Pine forest and the Heath it is thicker and lies on the ground instead of at water level, however high the land is (`mist` in `src/data/biomes.ts`): it fills the hollows, and hilltops and treetops stand out. Over the Marshes it is thickest of all (`mist` of the small biome in the same file). Windy weather keeps it away (`mist.calm`, `mist.windy`). It is only a sight and changes nothing in flight. The weather called mist is something else: it closes the view at every height.
- **Mist banks:** over the Marshes low mist lies in banks with gaps between them, which drift with the wind near the water (`marshMist.banks`). At dawn thin wisps rise from the pools and lean with the wind (`marshMist.wisps`); only a low balloon sees them.
- **Green mist:** in about one night of eight, chosen by the seed, the mist over a great marsh is pale green and shines a little, from `marshMist.green.from` to `marshMist.green.over`. Clouds and wind keep it away. A small patch of it lies around every hag's hut, each calm night (`marshMist.hut`). It is only a sight and says nothing about where animals are.
- **Northern lights:** on some nights (`aurora.odds`), chosen by the seed, curtains of light hang in the north from `aurora.from` to `aurora.over`. They need an open sky, so clouds dim them and bad weather hides them. They show over snow and mountains. A strong one can also be seen from the Pine forest, lower and dimmer, and warmer land has none. Most are faint. They colour the snow a little and are only a sight.
- **Snow plumes:** strong wind blows long veils of snow off mountain tops above the snow line (`mountainAir.plumes`). They point where the wind blows up there, move as fast as it does, and grow longer and thicker with it, so they tell the wind of that height from far away. On calm days there are none.
- **Sea of mist:** in some nights (`mountainAir.sea`), chosen by the seed, low mist also fills the valleys of the Mountains, high above their floor, and the tops stand out like islands. It keeps the hours of low mist, and wind keeps it away in the same way. In other nights high valleys stay clear.
- **Shadow on the mist:** over thick mist, with a low sun behind you, the balloon's shadow falls on the mist inside small rings of colour. The shadow is drawn a little larger than a real one.
- **Glowing peaks:** for a short time around sunrise and sunset, high ground that faces the sun turns pink while the valleys are dim (`PEAK_GLOW` in `src/data/light.ts`). It counts height above water level, so clouds and a high balloon glow as well. Clouds in the sky take it away.
- **Cloud shadows:** each cloud throws a soft shadow on land and water, away from the sun or the moon. It runs along as the wind blows up there, so it shows the high wind on the ground. The shadow is wider than its cloud (`CLOUD_SHADOW.wider` in `src/data/light.ts`), because the clouds are drawn small. Shadows fade out while the sun is low, and in rain, storm and mist, where there is little direct light. High ground among the clouds has none. They are only a sight: they weaken neither sun lift nor any wind. Code: `src/render/cloudShadows.ts`.
- **Cloud caps:** some of the highest tops wear a smooth cloud that stays in place although the wind blows through it (`mountainAir.caps`). It needs wind and some cloud in the sky, and goes in rain and storm. High above it there is a mountain wave, see [wind-bible.md](wind-bible.md); most waves have no cap.
- **Rainbow in spray:** a faint one stands in the spray of a waterfall when the sun is low and shines from behind you, as a real one would. Clouds hide it. It is only a sight.
- **Rainbow after rain:** when rain gives way to a cloudy sky, a great bow stands opposite the sun for up to two minutes (`showers.bow`), before the dark cloud that moves off. None after snow, and none when a storm or mist follows. A low sun lifts it high. With a high sun it lies below the horizon and shows only from the air, and high up it can close to a full circle; low down the ground is too close for it (`SKY_BOW.room` in `src/data/light.ts`).
- **Moonbow:** the same by night, pale, under a moon that is nearly full (`SKY_BOW.moonLit`).
- **Fogbow:** on some mornings (`showers.fogbow`) a wide white bow stands around the balloon's shadow on the mist, far outside its small rings.
- **Rain far away:** a dark cloud with grey sheets of rain under it. Rain that is on its way shows for over a minute before it arrives, and grows. Rain that has passed moves off opposite the sun or moon. Under a cloudy sky a shower sometimes passes far off and never arrives. Weather has no place on the map, so all of these have only a direction and cannot be flown to. Over snowy land they are paler. Numbers in `showers`.
- **Lightning:** the sky brightens softly for a moment, most on one side, and the land a little with it. In a storm it is on any side; for `lightning.around` seconds before and after a storm it is weaker and only on the side of the storm, which is where its gust front comes from; some far showers have a little. At most one flash in nine seconds, some with a weaker second one, never more than two in a second. None while the clock runs fast, as when resting. A setting turns it off, and it is off at first where the system asks for less motion. There are no bolts, and it is only a sight.
- **Thunder:** each lightning has one, which follows at the speed of sound (`lightning.away`, `CFG.sound.thunder`): 1 to 6 seconds later in a storm, with a hard beginning when it is close; up to 13 seconds later and only a soft, deep roll from a storm on its way, one that leaves, or a far shower. It comes from the side of the flash, follows the loudness of the wind in the settings, and is heard also with the flashes turned off. Code: `thunder()` in `src/sound/voices.ts` and `src/sound/sound.ts`.
- **Player:** Lightning far away shows where a storm will come from.
- **Sunbeams:** under broken clouds, shafts of sunlight fall through gaps beside some of the clouds. They drift with their cloud, slowly open and close, lean with the sun, and are brightest when you look towards it (`SUNBEAMS` in `src/data/light.ts`). A clear or fully covered sky, rain, mist and night have none. They are only a sight and say nothing about rising air.
- **Sun glare:** with the sun in the picture there is a soft glare around it and a few faint spots on the line through the middle (`SUN_FLARE` in the same file). It is strongest with a low sun and fades when land, trees, landmarks, clouds or the balloon hide the sun. In the looking glass it is weaker the more it magnifies.
- **Seen by:** the sky, and the time and weather line in the panel on the left.
- **Code:** `src/data/windAndWeather.ts`, `src/sim/weather.ts`, `src/render/haze.ts`, `src/render/groundMist.ts`, `src/sim/marshAir.ts`, `src/render/marshMist.ts`, `src/sim/aurora.ts`, `src/render/auroraView.ts`, `src/sim/mountainAir.ts`, `src/sim/peaks.ts`, `src/render/peakView.ts`, `src/render/mistShadow.ts`, `src/render/sunbeams.ts`, `src/render/sunFlare.ts`, `src/sim/showers.ts`, `src/render/rainbowView.ts`, `src/render/showerView.ts`, `src/render/lightning.ts`, `src/data/light.ts`

## Thin air

- **Rule:** the burner has its full strength up to `flight.thinAir.from`, measured from water level. Above that it weakens steadily, to `flight.thinAir.left` at `flight.thinAir.high`. Around there even a full blast climbs no further. The height meant for flying ends at the top wind layer; the stretch above it is margin. Only rising air carries the balloon higher, about 14 m for each m/s: mountain waves and storm updrafts do. `flight.ceiling` is a safety net above all rising air, which nobody meets. Like the wet balloon, and unlike all other effects, it acts on the burner, not on the wind.
- **Seen by:** the level mark on the burner slider, which moves towards full the higher the balloon is, a message the first time, and frost. Ice grows slowly from the corners of the picture from `frost.from` on, and is full at `flight.thinAir.high`. It melts on the way down, and a blast of the burner melts some of it for a moment. The balloon itself turns white too, see "Coat of the balloon". Frost in the picture is thinner outside the basket, and only a sight: it changes nothing in flight.
- **Use:** climb high for wide, fast winds and a far view, also above the clouds. Staying there takes a strong burner, and a sinking balloon is slow to catch.
- **Code:** `burnerStrength()` in `src/sim/flight.ts`, `src/render/frostView.ts`
- **Player:** High up the air is cold and thin, and the burner gets weaker.

## Wet balloon

- **Rule:** rain and snow collect on the balloon, which then needs more heat. Within about a minute (`flight.wetBalloon.seconds`) they take a tenth of the burner's strength (`flight.wetBalloon.takes`), on top of what thin air takes. When the weather clears, the balloon dries as fast. Rain, snow and both kinds of storm do the same (all decided by the user).
- **At every height,** down to the ground: a low balloon left alone in rain sinks until it lands, softly. A little more burner holds it up (decided by the user).
- **Seen by:** the level mark on the burner slider, a message the first time, and "wet" in the panel on the left, after the names of the wind. The balloon itself shows it, see below.
- **Use:** turn the burner up a little, or let the balloon sink to a lower wind. In rain even a full blast does not climb as high as usual, but the top wind layer stays in reach.
- **Real life:** a thin film of water on the envelope weighs about a tenth of what a balloon lifts, so real pilots do not fly in rain. Snow is usually milder, because it melts on the hot fabric.
- **Not saved:** a loaded flight begins as wet as its weather makes it.
- **Code:** `collect()` in `src/sim/simulation.ts`, `burnerStrength()` in `src/sim/flight.ts`, `isWet()` in `src/sim/effects.ts`
- **Player:** Rain and snow make the balloon wet, and it needs more heat to stay up. Turn the burner up a little until it is dry again.

## Coat of the balloon

How rain, snow and frost show on the balloon (looks approved by the user). It changes nothing in flight.

- **Rain:** the cloth darkens from the top down, water runs down it and drops fall from the envelope and the basket. Follows the wet balloon above, so it comes and dries within about a minute.
- **Snow:** flakes spread from the top, close to a white cap, and the cap grows thick. Snow also lies on the rim of the basket. Over green land it turns into water within `COAT.turns` seconds, and water into snow over white land.
- **Frost:** a pale bloom from the top, then feathers from the seams, then icicles; rim and ropes turn white early. It follows the frost of the thin air, so it is full only above the top wind layer. At any height there is a little over snowy land (`frost.cold.land`) and more in a snowstorm (`frost.cold.storm`). A blast of the burner melts some of it for a moment.
- **Inside the envelope** only the wet cloth shows, because snow and ice lie outside. What hangs in front of the eye in the basket stays small, so that the view is free.
- **Code:** `Coat` and `CoatView` in `src/render/balloonCoat.ts`, looks in `COAT` in `src/data/balloon.ts`
