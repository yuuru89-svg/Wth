# Life RPG – Phase 1 (Game Foundation)

2D top-down Life RPG engine foundation: free 8-direction movement, tilemap town with collisions,
smooth camera, virtual joystick for Android Chrome (landscape) and WASD/arrow keys for desktop.

## Run locally

ES modules and tilemap JSON need `http://`, so don't double-click `index.html`.

```bash
cd life-rpg
python3 -m http.server 8000      # or: npx serve .
```

Open <http://localhost:8000>. To test on your phone, connect it to the same Wi-Fi and open
`http://<your-computer-ip>:8000`. Add `?debug=1` to the URL for an FPS/position overlay and
collision-tile highlights.

## Deploy to GitHub Pages

1. Create a GitHub repository and push the contents of this folder (`index.html` at the repo root).
2. Repo → **Settings → Pages** → Source: *Deploy from a branch* → Branch: `main`, folder `/ (root)`.
3. After about a minute the game is live at `https://<user>.github.io/<repo>/`.

All asset paths are relative and Phaser is bundled in `lib/`, so the sub-path URL works without changes.

## Project layout

```
life-rpg/
├── index.html              page shell, viewport/zoom lock, loads Phaser + src/main.js
├── style.css               full-screen layout, scroll/zoom prevention, portrait hint
├── .nojekyll               tells GitHub Pages to serve files as-is
├── lib/phaser.min.js       Phaser 3.90 (vendored, no CDN needed)
├── src/
│   ├── main.js             Phaser config (RESIZE scaling), mobile hardening
│   ├── config.js           all tunable numbers (speed, zoom, joystick, depths)
│   ├── scenes/
│   │   ├── Boot.js         loads assets, builds animations
│   │   ├── Game.js         tilemap, collisions, player spawn, camera
│   │   └── UI.js           overlay scene: joystick, fullscreen button, debug text
│   ├── entities/Player.js  physics sprite: velocity, facing, animations
│   ├── systems/Movement.js keyboard + joystick -> one normalised direction vector
│   └── ui/
│       ├── VirtualJoystick.js  touch stick (tracks one pointer, 8-way snap)
│       └── fatal.js            on-screen error box
├── assets/
│   ├── characters/player.png   4x4 placeholder spritesheet
│   ├── tiles/tileset.png       placeholder 32px tileset
│   ├── maps/town.json          Tiled-compatible map (60x40 tiles)
│   └── ui/                     reserved for later phases
└── tools/generate_assets.py    optional: regenerates the placeholder art and map (needs Pillow)
```

## Editing the map

`assets/maps/town.json` opens directly in [Tiled](https://www.mapeditor.org/). Layers: `ground`,
`objects`, `above` (drawn over the player, e.g. tree canopies) and `spawns` (player start point).
Any tile with the custom property `collides = true` is solid.
