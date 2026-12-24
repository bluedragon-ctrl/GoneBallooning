# Gone Ballooning

A calm browser game: fly a classical hot air balloon over an endless low poly land. You only heat and vent. The wind blows a different way at every height, so choosing a height is how you steer.

Play: https://bluedragon-ctrl.github.io/GoneBallooning/ (published from `main`)

## Controls

| Key | Does |
|---|---|
| Space | Burner |
| Shift | Vent |
| Drag, arrow left / right, wheel | Look around, zoom |
| C | Change the view: balloon, basket, animals |
| H | Hide or show the wind panel |

The **World** button shows the seed and starts another world. The seed is also in the address, so sharing the link shares the world.

## Development

Needs Node.js 22 or newer.

```
npm install
npm run dev      # game with the debug panel
npm test
npm run build    # type check and build to dist/
```

The debug panel is always on in development. On the hosted game, add `?debug` (or `&debug`) to the address. It adds F for fast-forward, T for two hours later and N for the next weather.

Every push to `main` is tested, built and published to GitHub Pages by `.github/workflows/deploy.yml`.

The original proof of concept is in `poc/`, the game brief in `docs/brief.md`, and notes for contributors in `CLAUDE.md`.
