# Brightwater handoff

3D city builder in three.js (r187, WebGL 2). Everything is made in code. Live page:
https://claude.ai/artifact/8h4EpDHbLWVdaj4nj4UtQK (update this one, never make a second).

## Where the source came from

The first version's `src/` was lost, so on 16 December 2026 it was split back out of the published
`game.js`. The split rebuilt to the same code before anything was changed. Some names carry a number from
the old bundle (`C2` is the city state, `G2` the game state, `P2` the street player). The original comments
and the first handoff are gone.

## Build

    npm install      (once)
    npm run build    (writes dist/game.js)

Edit `src/` and `dist/index.html`. `dist/game.js` is generated. `dist/three-bundle.js` is three.js with the
post-processing passes, as a global `THREE`.

The GitHub repo is `muteeb360/citybuilder`, with this folder as its top level. Netlify deploys each push to `main` and
serves `dist/` (set in `netlify.toml`), so run the build and commit `dist/` too. The claude.ai artifact is published
separately.

## Files

| File | What it does |
|---|---|
| `main.js` | Start-up |
| `game.js` | Main loop, tools, undo, goals, weather |
| `ui.js`, `perf.js` | Panels and menus; the fps and triangle counter |
| `street.js` | Driving and walking |
| `agents.js` | Cars, people, boats, fires, disasters, particles |
| `render.js`, `mats.js` | Camera, light, quality settings; shaders |
| `blocks.js` | Blocks, what is on screen, levels of detail |
| `passes.js` | Anti-aliased drawing of the scene and the cockpit |
| `smooth.js` | Lowers resolution, then quality, when the frame rate drops; picks the first quality |
| `terrain.js`, `roads.js` | Ground and roads, built block by block |
| `models.js` | All models, at three levels of detail |
| `pool.js` | Simple instance lists for rare things |
| `world.js`, `roadinfo.js`, `catalog.js`, `util.js` | Maps, road types, buildings and prices, helpers |
| `city.js` | City state and building rules. Runs on the page and in the worker |
| `sim.js`, `town.js`, `restore.js`, `worker.js` | Simulation, ready-made towns, reading saves. Worker only |
| `link.js` | The page's side of the worker |
| `save.js` | Writing saves, slots |
| `check.js` | Checksums for testing that page and worker agree |

Nothing that `worker.js` imports may use `THREE` or the page. The build warns if it does.

## How drawing works

- The region is 16 x 16 blocks of 16 tiles. `look()` tests each block against the camera and the sun's
  shadow camera when the view has moved; `update()` then refreshes the lists of things to draw.
- Buildings: full model near, simpler model further out, and beyond `b1` one baked mesh per block. A changed
  building marks its block dirty and the block is baked again, a couple per frame.
- Simpler models come from the same model code. `Geo` skips parts under a size limit when `LOD` is 1 or 2, so
  random choices stay the same. A new model gets its simpler versions for free. Use `keep: 1` on a small part
  that must always show.
- Distances for each graphics setting are in `RANGES` in `blocks.js`.
- Shadows have their own layer (`SHADOW`) and are drawn once a frame at most, every third frame on Low.

- Only `ScenePass` and `OverPass` use 4x anti-aliased targets. Keep the effect passes on plain ones: on weak
  chips that costs more than the city itself. Ambient occlusion is worked out at half size.
- `R.scale` is the share of full resolution in use. `smooth.js` sets it from the frame rate, between 0.6 and 1.

## How the simulation works

- The worker owns the city. The page keeps a copy so clicks react at once. Edits go through `city.js`, which
  reports them with `tell(...)`; `link.js` sends them each frame; `worker.js` applies them in order.
- Change money on the page only with `pay()` and `grant()`, never `C2.money += n`, or the worker will undo it.
- The page decides: name, taxes, funding, policies, goals, districts owned (`OWN`). The worker decides the rest.
- Fires start in either place, but burn and are put out on the page.
- If a browser refuses to start a worker the same code runs on the page. Force that with `?noworker`.
- `await __g.compare()` in the console returns both checksums. They should match when the game is paused.

## Saves

Format is unchanged (`v: 1`). Old saves must keep loading, so do not change the map size, `shape()` and the
map seeds in `world.js`, zone numbers, road numbers or building keys in `catalog.js`. Add new building fields
at the end of the record in `pack()`. The cloud copy is skipped for saves over 250 KB.

## Results, 16 December 2026

Triangles per frame including shadows, in a city of 1,917 buildings:

| | Before | After, worst found |
|---|---|---|
| Low, city | 3.9M | 0.53M |
| Low, street | 3.9M | 0.24M |
| High, city (two views) | 8.4M | about 0.8M |
| High, street (one view) | 8.4M | about 0.8M |

Simulation results are identical to the old version day by day from the same save and traffic counter.

## Ideas noted, not done

- For multiplayer, the worker already takes a stream of edits; a host could feed it edits from others.
