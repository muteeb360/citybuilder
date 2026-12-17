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
| `traffic.js` | Cars and people: lanes, lights, right of way, trips, walking |
| `agents.js` | Boats, planes, fires, disasters, particles |
| `render.js`, `mats.js` | Camera, light, quality settings; shaders |
| `blocks.js` | Blocks, what is on screen, levels of detail |
| `passes.js` | Anti-aliased drawing of the scene and the cockpit |
| `smooth.js` | Lowers resolution, then quality, when the frame rate drops; picks the first quality |
| `net.js` | The road network: curves, junctions, heights, routes, levelling the land. Both sides |
| `lay.js` | Road tools: plan, price, build, roundabouts, upgrades, clearing, undo. Page only |
| `terrain.js`, `roads.js` | Ground and roads, drawn block by block |
| `models.js` | All models, at three levels of detail |
| `pool.js` | Simple instance lists for rare things |
| `world.js`, `roadinfo.js`, `catalog.js`, `util.js` | Maps, road types, buildings and prices, helpers |
| `city.js` | City state and building rules. Runs on the page and in the worker |
| `sim.js`, `town.js`, `restore.js`, `worker.js` | Simulation, ready-made towns, reading saves. Worker only |
| `link.js` | The page's side of the worker |
| `save.js` | Writing saves, slots |
| `check.js` | Checksums for testing that page and worker agree |

Nothing that `worker.js` imports may use `THREE` or the page. The build warns if it does.

## Roads

- `net` holds nodes (`x, y` in tiles, `h` height) and segments: a quadratic curve `a -> (cx, cy) -> b` with a
  type `t` and a kind `k` (0 ground, 1 bridge or flyover, 2 tunnel). Long roads are cut into pieces of about 5 tiles.
- `derive()` works out the rest: arms at each node, slopes, how far each road stops short of a junction
  (`trim`), and who goes first (`ctl`: 1 lights, 2 bigger road first, 3 in turn, 4 roundabout).
- `raster()` writes the tile maps the older code reads. `W.road`: 1 street, 2 avenue, 3 nothing may face it,
  4 a road off the grid. `W.edge`: partly covered. `W.over`: under a bridge. Never write to these directly.
- To change roads, edit `net` and call `applyNet()` in `lay.js`. It levels the ground, rounds the numbers so page
  and worker agree, clears buildings in the way and marks everything that must be redone. The whole network is
  sent to the worker.
- Road types are in `roadinfo.js`. `util: 0` means no pipes or wires underneath (country road).
- Buildings on curved roads have `b.o = 1`, float `x, y` and a `rot` that is not whole. Use `cells(b)` for the
  tiles of any building, never a loop over `x..x+w`.
- Tunnel mouths: `holes()` in `roads.js` replaces the ground tiles there with a finer patch.

- `uncover()` in `net.js` has the last word on land heights: it lowers the ground wherever it would reach a road.
  It runs after every road change and on every load, so a badly levelled save mends itself.

### Corners, merges and tunnels

- A bend where two roads of one type meet is drawn as an arc with lanes and kerbs (`bendOf`), a change of type as
  a taper. When a road is drawn on from the end of another, `fillet()` also curves the corner in the network.
- Two roads that leave a node less than 0.75 rad apart are a merge (`n.slips`, `p.slip`). `leads(p, q)` says which
  one is the main road: it keeps its full width, height and lane lines, the other gives way to it. `apart()` is how
  long they overlap. `s.side` is where each kerb starts, which can differ from `s.trim`.
- Merging roads must be level while they overlap: `level()` in `planRoad` fixes the heights. The overlap must end
  before the next node, so `roomToMerge()` joins up short pieces of road. It runs in `applyNet()`.
- In the water a tunnel lies at -0.6 or lower. A road that would surface in or beside water is refused.
- `holes()` raises earth over a tunnel mouth. It must stay below any other road nearby (`near`).
- Saved networks have `v: 2`. Without it, `mend()` puts right merges and corners once, on load. It leaves
  tunnels that come up in water, and any merge where the change would hit another road.

## Traffic

- The worker reports trips (from building, to building). `traffic.js` finds the route on the page and runs each car
  from door to door. Cars appear only at buildings or at the far end of the highway.
- A junction is a list of paths (`link`). `mayEnter()` decides who goes: room on the far side, nobody on a
  crossing path or on foot, then lights, signs or roundabout rules.
- At a merge, cars for the same lane only need a car's length between them. A car that has waited 4 seconds at the
  slip road is let in.
- After roads change, `remap()` keeps cars whose route still stands and finds the others a new one.

## How drawing works

- The visible ground and its shadow copy share their buffers. `Picked` must drop the attributes before it disposes
  a geometry, or the ground stays frozen at old heights (this buried roads in the first curved-road release).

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

Still `v: 1`, with a new `net` field (roads) and one more number on buildings that stand at an angle. A save
without `net` is from before curves: `oldRoads()` in `restore.js` turns its road tiles into a network and levels
the land beside it. New saves leave out the old `road` tile map on purpose: the grid-road version then refuses
them, where it would otherwise open them without their curves and save over them. So after a release, fix
forward. Do not revert to a version from before 17 December 2026: cities saved since then will not open in it.
Old saves must keep loading, so do not change the map size, `shape()` and the
map seeds in `world.js`, zone numbers, road numbers or building keys in `catalog.js`. Add new building fields
at the end of the record in `pack()`. The cloud copy is skipped for saves over 250 KB.

## Results

Worst case on Low, 17 December 2026, 1,917 buildings, shadows included: 0.52M triangles in the city, 0.23M on the
street. All five old test saves load with the same people, money and buildings, and 90 days later the largest
city's population is within 0.1% of the old version. Random road edits while the simulation runs leave page and worker identical.

## The plan (the owner's 14 items)

Done: 1 road options and levelling, 2 traffic, 14 tunnels and flyovers (road part).

Next, in this order:

1. Economy and people: 5 gradual effects, 7 more linked factors, 11 more ways to earn (sell power, mines, and so on).
2. Maps and water: 4 bigger maps chosen at the start of a city (128, 256 or 384 tiles; old cities keep 128), 9 docks, rivers, canals.
3. Networks and resources: 3 sewage and power lines, 10 pylons and cables, 12 water and oil wells, 13 underground reserves.
4. Railways: 6, with rail tunnels from 14.
5. Planes: 8 realistic flight paths.

## Ideas noted, not done

- For multiplayer, the worker already takes a stream of edits; a host could feed it edits from others.
