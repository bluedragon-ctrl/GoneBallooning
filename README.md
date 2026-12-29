# Gone Ballooning

A calm browser game: fly a classical hot air balloon over an endless low poly land. You only heat and vent. The wind blows a different way at every height, so choosing a height is how you steer.

Play: https://bluedragon-ctrl.github.io/GoneBallooning/ (published from `main`)

## Controls

| Key | Does |
|---|---|
| W / S | Turn the burner up or down; it stays where you set it. The slider can also be dragged with the mouse |
| Space | Full burner |
| Shift | Vent |
| E | Drop or raise the anchor, on the ground. Dropping it also opens the landing screen |
| Drag, arrow left / right, wheel | Look around, zoom |
| C | Change the view: balloon, basket, looking glass |
| J | Journal |
| G | Looking glass: a closer look from the basket |
| Esc | Back to the balloon, also from the journal, the camera and the Journeys window |
| L | What is around you, and rest until another hour, on the ground |
| H | Hide or show the wind panel |
| M | Turn the sound off or on |
| Ctrl+S | Save now |

On a phone or tablet: a slider for the burner, buttons to hold for full burner and vent, buttons for the anchor and the landing screen that show on the ground, one finger to look around and two to zoom. The wind button opens the winds by height. The game saves by itself.

The buttons at the bottom left change the view, take the camera out, open the journal, open the Journeys window (save, load, new world) and open the settings. On the ground, another opens the landing screen.

**Settings** (the cog) holds the distance flown, the controls, some flying hints, the loudness of burner, wind and animals, the wind and debug panels, how far you see, and shadows in three steps. A shorter distance and lower shadows run faster on slow computers. The browser remembers it all.

The **Journeys** window (the save button) saves and loads journeys, shows the seed and starts new worlds. The seed is also in the address, so sharing the link shares the world, never your journey.

## Saving

The game saves by itself every 10 seconds and when you leave, from your first burn or vent on. Each world keeps one journey in the browser, and opening that world continues it. Without a seed in the address, the world you played last goes on.

Clearing browser data deletes journeys. **Journeys** can also save one to a file and load it again, on another computer too.

## Development

Needs Node.js 22.12 or newer.

```
npm install
npm run dev      # game with the debug panel
npm test
npm run build    # type check and build to dist/
```

The debug panel is always on in development. On the hosted game, switch it on in **Settings** or add `?debug` (or `&debug`) to the address. It adds F for fast-forward, T for two hours later and N for the next weather.

Every push to `main` is tested, built and published to GitHub Pages by `.github/workflows/deploy.yml`.

The original proof of concept is in `poc/`, the prompt the project began with in `docs/brief.md`, the steps done and planned in `docs/backlog.md`, everything about the wind in `docs/wind-bible.md`, the rules of the weather in `docs/weather.md`, and notes for contributors in `CLAUDE.md`.
