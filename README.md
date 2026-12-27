# Gone Ballooning

A calm browser game: fly a classical hot air balloon over an endless low poly land. You only heat and vent. The wind blows a different way at every height, so choosing a height is how you steer.

Play: https://bluedragon-ctrl.github.io/GoneBallooning/ (published from `main`)

## Controls

| Key | Does |
|---|---|
| W / S | Turn the burner knob up or down; it stays where you set it |
| Space | Full burner |
| Shift | Vent |
| E | Drop or raise the anchor, on the ground |
| Drag, arrow left / right, wheel | Look around, zoom |
| C | Change the view: balloon, basket, animals |
| H | Hide or show the wind panel |
| M | Turn the sound off or on |
| Ctrl+S | Save now |

On a phone or tablet: a slider for the burner, buttons to hold for full burner and vent, an anchor that shows on the ground, one finger to look around and two to zoom. The wind button opens the winds by height. The game saves by itself.

The buttons at the bottom left change the view, save, open the worlds and open the settings.

**Settings** (the cog) holds the distance flown, the controls, some flying hints, the loudness of burner and wind, the wind and debug panels, how far you see, and shadows in three steps. A shorter distance and lower shadows run faster on slow computers. The browser remembers it all.

The **Worlds** button (the globe) shows the seed and opens other worlds. The seed is also in the address, so sharing the link shares the world, never your journey.

## Saving

The game saves by itself every 10 seconds and when you leave, from your first burn or vent on. Each world keeps one journey in the browser, and opening that world continues it. Without a seed in the address, the world you played last goes on.

Clearing browser data deletes journeys. **Worlds** can also save one to a file and load it again, on another computer too.

## Development

Needs Node.js 22 or newer.

```
npm install
npm run dev      # game with the debug panel
npm test
npm run build    # type check and build to dist/
```

The debug panel is always on in development. On the hosted game, switch it on in **Settings** or add `?debug` (or `&debug`) to the address. It adds F for fast-forward, T for two hours later and N for the next weather.

Every push to `main` is tested, built and published to GitHub Pages by `.github/workflows/deploy.yml`.

The original proof of concept is in `poc/`, the game brief in `docs/brief.md`, the steps done and planned in `docs/backlog.md`, and notes for contributors in `CLAUDE.md`.
