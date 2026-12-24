# Backlog

What is done and what comes next, in order. The full description of each phase is in [brief.md](brief.md). Each step is flown and approved by the user before the next one begins. The rules of all wind and weather effects are in [wind-and-weather.md](wind-and-weather.md); a step that changes them updates that file.

## Phase 0: repo and port

- [x] Port of the proof of concept, tests, publishing to GitHub Pages

## Phase 1: flight, the core

- [x] **1. Saving and the 2.5 km view.** One journey per world, autosave, files. Only clear days show the full distance; mist and storm close in, sky included.
- [x] **2. Tunable burner and flight feel.** W/S move a lever that stays where it is set, Space gives a full blast, Shift vents. Each lever position belongs to a height, and a line on the gauge marks the one that keeps level. Heat fades fast: the balloon climbs another 55 m after an 11 s burn, where it was 128 m. Chosen by the user from four versions.
- [x] **3. Wind readable in the world.** Clouds, four flocks of birds, leaning plants with gusts, and streaks each show the wind at their own height. Smoke from lone camps bends at every wind layer; the user chose to keep the camps.
- [x] **4. Valleys that channel wind.** Near the ground it follows the valley and speeds up in narrow passes. Added at the user's wish: air rises up mountain sides facing the wind and sinks, more gently, behind them. The user flew it and kept the strength of the lift.
- [x] **5. Wind rivers.** Narrow streams of 90 km/h, drawn as a few faint ribbons around an open middle. They come from the seed, stay in place and never end. One set runs at about 90 to 140 m, the other crosses it at about 190 to 230 m, and both rise over mountains; neighbours flow in opposite directions. The river holds the balloon sideways, so staying in means minding the height. The wind panel marks the height of the nearest one. The user approved it after halving the number and opacity of the ribbons, and chose equally see-through clouds.
- [ ] **6. Rising air over sunny slopes,** depending on sun, slope and hour. Built, waiting for the user to fly it: up to 2.2 m/s over slopes that face the sun, most from about noon to 15:30, none at night, less under clouds. Large birds circle where it is strong.
- [ ] **7. Daily wind rhythm.** At night and in the early morning cold air slides down slopes and flows out along valleys, often against the wind above, so a flight can go out at one height and come back at another ("the box"). By day the valley wind turns and blows uphill. Near the ground, dawn and dusk are calm and midday is lively. Builds on the sun and valley code of steps 4 and 6.
- [ ] **8. Weather that changes the flight.** Each weather affects the winds and how the balloon behaves, for example strong, dramatic winds in a storm. Today weather only scales the wind speed (storm 1.75 times, mist 0.55 times). It has to stay forgiving: bad weather costs time, never the flight. One idea: gusts that spread out ahead of a storm.
- [ ] **9. Landing and take-off,** with collisions for trees and rocks. Wind slows down close to the ground, for softer landings.
- [ ] **10. Sound:** burner, wind, ambience by biome.

Phase 1 is done when the user can pick a visible spot a few kilometres away, reach it using only height, and enjoy doing it.

## Later phases

- [ ] **Phase 2: fantasy land and landmarks.** Rare small biomes, and landmarks with silhouettes visible from far away. Starts with a list of ideas for the user.
- [ ] **Phase 3: animals.** Data-driven species, from common to very rare.
- [ ] **Phase 4: photos.** Photo mode, star rating, journal, records.

- [ ] **Explain wind and weather to the player,** place in the order still open. Better readability in the game, for example hints or a guide, with its wording taken from [wind-and-weather.md](wind-and-weather.md).
- [ ] **More weather,** place in the order still open:
  - New kinds: snowing as a weather of its own (today it is only what rain turns into where it is cold), hail.
  - Effects: lightning and the like.

## Not scheduled

- Skipping time while landed. Until then time controls are debug only.
- Tuning performance and visuals, when they become an issue.
- Fuel, balloon health, villages, events on landing. Do not build yet, only avoid blocking them.
