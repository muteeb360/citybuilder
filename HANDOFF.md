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
| `land.js`, `landui.js` | Shapes the land of newer maps; the land part of the New city screen |
| `nav.js` | Where ships can go, berths, ferry lines. Both sides |
| `ships.js`, `quays.js` | Ships, cranes and jetties; stone canal banks. Page only |
| `grid.js` | Lines and pipes: what an end joins, which are joined up, flows. Only oil pipelines use it for now. Both sides |
| `lines.js` | Draws oil pipelines in the Underground view. Page only |
| `rail.js` | Railways: their own network of nodes and tracks, level crossings, stations beside tracks, which stations have trains. Both sides |
| `trains.js` | Passenger and goods trains, and level crossing barriers. Page only |
| `agents.js` | Planes, fires, disasters, particles |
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
| `econ.js` | Wages, rents, commutes, health, trade, contracts, tourism. Worker; the page uses `answer()`, `yieldOf()`, `GRADES` |
| `ecoui.js` | Text and figures of the Economy panel and the reasons shown on a building. Page only |
| `link.js` | The page's side of the worker |
| `save.js` | Writing saves, slots |
| `check.js` | Checksums for testing that page and worker agree |
| `mp/rules.js` | Multiplayer rules shared by the server and the page: modes, units, research, battles, travel, score |
| `mp/client.js`, `mp/panel.js`, `mp/hooks.js` | Multiplayer on the page: the connection, events, visits; the panel and title section; hooks the rest of the game calls |
| `../server/` | The multiplayer server (Node, no packages): `server.mjs` serves `dist/` and the WebSocket, `game.mjs` runs rooms, `ws.mjs` is the WebSocket code |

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
- Road types are in `roadinfo.js`. `util: 0` means no pipes or wires underneath (country road). A building gets
  power and water through `b.un`, from its access road or, failing that, any other side that touches a road with
  utilities (`access(b, true)` in `city.js`). The info panel and the placing hint say so when only a country road
  reaches a building.
- Buildings on curved roads have `b.o = 1`, float `x, y` and a `rot` that is not whole. Use `cells(b)` for the
  tiles of any building, never a loop over `x..x+w`.
- Tunnel mouths: `holes()` in `roads.js` replaces the ground tiles there with a finer patch.
- `cover()` in `net.js` keeps the ground over a tunnel above its roof, away from the mouths, from buildings
  and from anything that crosses over it. Under water (a water tile next to the corner) it lowers the bed below the
  road instead, so the tube stands clear. It runs in `levelLand()` and when a city loads, which mends older cities.
- The sea is one flat sheet at height 0 that shows wherever the ground is below it. `drain()` in `terrain.js` tells it
  that road tiles, and tunnels whose roof reaches above the water line, are dry. Without that an old tunnel near a
  river filled with water.
- Upgrade changes the whole stretch between junctions (`stretch()` in `lay.js`). Special buildings in the way are
  pulled down after a second click (`sure` in `game.js`), and Undo puts them back (`u.back`). The Lights mode of the
  road bar turns traffic lights on or off at a junction.

- `uncover()` in `net.js` has the last word on land heights: it lowers the ground wherever it would reach a road.
  It runs after every road change and on every load, so a badly levelled save mends itself.

### Upgrades that widen a road

A building in the way slides back from the road (`makeWay()` / `slideBack()` in `lay.js`): one or two tiles for one
on the grid, as little as will do for one set at an angle, if the ground behind is free and the road is still at its
door, by the same test as `access()` (`doorPoints()`, within the road's half width plus `REACH`, 0.62: half a tile of
pavement still counts, which is the gap a street on the grid leaves when it becomes a boulevard). It gets a new id
(`moveB()` in `city.js`), because the worker hears of the road change before the move and
drops the old one itself. Undo slides it home. Only those that can't move are pulled down. Too close: roads up to five junctions away
are left out near a junction or an end of the stretch (the junction is rebuilt to fit). Where another road or a
railway still runs too close, only that piece keeps its old width, with room to narrow down (`o.parts`, `o.narrow`);
`buildUpgrade()` cuts the road where the width changes (`splitSeg`) and upgrades the rest. Only a stretch with no
piece left to widen is refused.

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

## Map sizes and landscapes

- `N`, `G`, `HALF`, `AN` (districts along a side) and `OY` (how far the starting area is shifted) in `util.js` change when a
  city of another size opens. Never store them, or anything worked out from them, at load. Make arrays in `onSize()`.
- `setSize(n)` comes first, then `generate(map, gen)`. `gen` is `{ type, seed, water, hills, forest, ore }`, or null for the
  three first maps at 128, which still use `shape()` in `world.js`. Changing either `landFn()` or `shape()` moves the
  ground under saved cities: add a new type instead.
- `landFn()` keeps the starting area flat and dry and lets the sea reach the edge of the region, where ships come from.

## Rivers and canals

- `net.cn` holds them, so undo, saves and the worker get them with the roads. Types are `WAYS` in `roadinfo.js`.
- `buildWay()` in `lay.js` digs the heights, splits the roads it crosses and turns the middle into a bridge.
- A stone bank is drawn exactly at the wall, though heights exist only at tile corners. Corners up to `BED` outside the wall
  are dug out, `cutBanks()` replaces those ground tiles, and `bankCorner()` / `quay()` give the height the bank really has.
  Use `quay() ?? land()` for anything that stands beside a canal. `W.edge` is 2 under a bank.

## Harbours and ships

- A service with `dock` (size of ship) has its back to the water. `dockAt()` gives its berth or what is wrong. `sea: 1`: it
  needs a way to the edge of the region. Low bridges block big ships (`SHIP[..].under`).
- `eco.port` (0 to 1) is how well harbours work; prices, imports, trucks and shops follow it. `eco.fish` is the fish stock.
- Ships on the page are only for show: trade does not depend on them.

## Railways

- Tracks are a network of their own: `net.rn` (nodes) and `net.rs` (tracks), `rn` and `rs` in saves. They have the
  shape of roads (curve, type, kind 0/1/2) and their types are 12 and 13 in `ROADS` (`rail: 1`), so curves, heights,
  `levelLand()`, `uncover()`, bridges and tunnels work for them too. Roads never see them: `list`, `around()`,
  `nearest()` and `n.arms` are roads only. For tracks use `rails`, `aroundRail()`, `nearestRail()` and the arms of `net.rn` nodes.
- `planRail()` / `buildRail()` in `lay.js`. Trains need wide curves (`rmin`) and gentle slopes, and a track that joins
  another leaves in line with it (a switch). A railway runs on an embankment or in a cutting before it needs a bridge or tunnel.
- A road and a track cross on the level without a node: `deriveRails()` finds them and puts the same object in `s.xs`
  of both. Trains set `x.shut`; cars in `traffic.js` stop before a shut crossing. `planRoad()` and `planRail()` both
  check crossings (level, or 0.4 of clearance).
- Tiles under a track are 3 in `W.road`, so nothing is built there or faces it.
- Stations and freight terminals (`stop: 1` or `2`) stand with a street in front and a straight track behind
  (`stationTrack()`). `railed()` says which have trains: joined by track to another of their kind, or to a track end
  at the edge of the map (`edgeOf()`), where the railway joins the region. A station only gives transit cover when it
  has trains. Freight terminals joined to the region work like a small harbour (`e.rail` in `econ.js`); stations
  joined to it bring more visitors.
- Trains on the page are only for show (`trains.js`). A line runs from one end to the other, calling at every station;
  a train holds the track to its next stop before it leaves, so trains never meet head on.
- Track upkeep is booked under Transit.
- Placing a station or freight terminal snaps it to the track nearest the pointer (`stationSpots()`): beside it,
  facing away, square to the map where the track is, at an angle (`o: 1`) beside a slanting or curved one. No street is
  needed; without one it runs on its own power and water.
- Riding: in `traffic()` (sim.js) a commuter within a walk (`WALK`, 10 tiles) of a station with trains takes the
  train to a station near the destination on the same line when that beats the drive by car (or no road goes there).
  Those trips put no load on the roads. `b.ride` (passengers a day) and fares (0.25 a passenger a month, under
  Transit). Lorries leaving the region from works within 11 tiles of a freight terminal joined to the region go by
  train (`b.fr`).
- Where a level crossing is not allowed (at a junction, at a slant) a new track goes over the road instead.

## Oil

- Oil wells (on land, over an oil field) and rigs (`rig: 1`, at sea) make oil; the refinery and plastics plant use it;
  oil tanks and the underground store (`store`) give oil, fuel and plastics room to wait for a better price.
- `W.pools` comes from the map alone and holds aquifers as well as oil fields. `eco.oil` is kept by its index, so never
  change the order `findPools()` makes them in, even though the aquifers are not used for now.
- Oil pipelines are `net.li` (`l` in saves), so undo, saves and the worker get them with the roads. Their type is 6 in
  `LINES`. `econ.js` finds which wells, rigs and works a pipe joins (`b.piped`). A rig with no pipeline ashore and no
  cargo harbour sends nothing (problem `pipe`).
- The Underground view shows oil fields and pipelines.

### Held back for now (18 December 2026)

Power lines, pylons, cables, water mains, trunk sewers, transformers, substations, groundwater wells, water tanks,
sewage outlets, dirty water, droughts and the oil-fired plant were built, then taken out again at the owner's request.
The full version is in the release of 17 December 2026 (game.js published that night). `LINES` 1 to 5 stay reserved for
them. A save that holds them loads without them: `unpackNet` drops unknown line types and `restore.js` skips unknown
buildings.

## Traffic

- The worker reports trips (from building, to building). `traffic.js` finds the route on the page and runs each car
  from door to door. Cars appear only at buildings or at the far end of the highway.
- A junction is a list of paths (`link`). `mayEnter()` decides who goes: room on the far side, nobody on a
  crossing path or on foot, then lights, signs or roundabout rules.
- At a merge, cars for the same lane only need a car's length between them. A car that has waited 4 seconds at the
  slip road is let in.
- After roads change, `remap()` keeps cars whose route still stands and finds the others a new one.
- Cars on the page route with `route(.., .., 2)`: on top of the simulation's expected loads (`s.ld`) they count the
  queues as they are now (`s.lv`, worked out in `queues()`) and the wait at lights and give-way signs. The worker never
  has `s.lv`, so the simulation is not touched by it. A car that crawls or stands looks for a quicker way from where it
  is every few seconds (`reroute()`), at most 8 a frame. A car stuck for 30 seconds squeezes through; after a few
  tries it gives up the trip.

- What you see follows the simulation (`fillView()`): the simulation counts every trip (`s.ld`), but only 720 to
  1200 cars can be drawn (by graphics setting). About two thirds of them are spent around the camera: every 0.35 s each
  road in view gets as many cars as its load says (`dens()`, about one car every three car lengths per lane when full),
  placed already under way and routed on to a real destination. Cars far out of view are taken away to make room.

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
- Far away, more than `trees` trees (`RANGES`) are thinned out and the rest drawn larger.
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

## Economy

- Nothing may jump. Each number in `C2.eco` moves a little each day towards a target (`go(now, target, days)`).
  Taxes: `C2.tax` is what the player set, `eco.paid` what is collected, `eco.felt` what people are used to. Funding,
  policies and fees work the same way (`eco.fund`, `eco.pol`, `eco.toll`, `eco.park`). Use the `eco` ones in the simulation.
- `monthly()` is the budget as it is now, `monthly(true)` where it is heading. Money is booked every day.
- `C2.eco` belongs to the worker, `C2.deal` (what to sell, tolls) to the page. Contracts are answered with the
  `answer` command, bonds with `bond`.
- The links: jobs and schooling set wages; free homes, land value and wages set rent; rent, pay and tax set spending;
  spending fills shops; roads and distance set the trip to work; smoke, garbage and health care set illness; trips,
  illness, schooling and mood set how much work gets done, and so what business taxes and the city's own works bring in.
  `eco.cyc` is the regional boom and slump.
- A new factor on a building goes in `b.t` in `dayTick()`, with a plain sentence in `CAUSE` in `ecoui.js`.
- `eco.in` goes from 0 to 1 over the first year of a city saved before this. New rules are scaled by it.
- Minerals (`W.dep`) come from the map alone. `eco.dug` counts what is gone, by index: never reorder `want` in `world.js`.
- Goods and prices are in `GOODS`, the buildings in `S` with `c: "trade"`. `make`, `use`, `jobs`, `ore`, `wood`, `crop`, `earn`.

## Saves

Still `v: 1`, with a new `net` field (roads) and one more number on buildings that stand at an angle. A save
without `net` is from before curves: `oldRoads()` in `restore.js` turns its road tiles into a network and levels
the land beside it. Oil pipelines are `l` in `net`, railways `rn` and `rs`. New saves leave out the old `road` tile map on purpose: the grid-road version then refuses
them, where it would otherwise open them without their curves and save over them. So after a release, fix
forward. Do not revert to a version from before 17 December 2026: cities saved since then will not open in it.
Old saves must keep loading, so do not change `shape()`, `landFn()` and the
map seeds in `world.js`, zone numbers, road numbers or building keys in `catalog.js`. Add new building fields
at the end of the record in `pack()`. Newer maps add `n` and `gen`, and store only
the trees that differ from the ones the map began with. The cloud copy is zipped (`gz:`) when a save is over 250 KB.

## Results

Worst case on Low, 17 December 2026, 1,917 buildings, shadows included: 0.52M triangles in the city, 0.23M on the
street. All five old test saves load with the same people, money and buildings, and 90 days later the largest
city's population is within 0.1% of the old version. Random road edits while the simulation runs leave page and worker identical.

On bigger maps with about 2,200 buildings, canals, harbours and full forest: 0.75M on Large, 0.71M on Huge.

After oil (18 December 2026), cities without oil run on exactly as before. With about 960 tiles of double track
added to the largest test city: 0.56M on Low (railways add about 0.04M).

## Multiplayer (beta, 22 December 2026)

Run it with `npm run server` (or `npm start`, which builds first). It listens on port 8080 (`PORT=…` to change it),
serves `dist/` and a WebSocket at `/ws`, and prints the addresses friends on the same network can open. Each player
opens `http://<that address>:8080`, presses Multiplayer, and makes or joins a room. The artifact and the Netlify
page are https, so they can only reach a server that has https too (`wss://`); a plain LAN server is reached through
its own `http://` page.

How it works:

- Every city runs in its own player's browser, as in single player, and sends a short summary (money, population,
  goods, counts of military and research buildings) every few seconds.
- The server owns everything shared: market prices, armies, battles, research, spies, alliances, news and chat.
  What it does to a city is sent as an event (`charge`, `raided`, `sabotage`, `snapReq`); the page applies it with
  the worker command `mp` and answers `ack`. Events wait on the server while a player is away.
- Two modes, set in `MODES` in `mp/rules.js`. Burst: 10 to 30 minutes, a new 128 map per match, speed locked at 4,
  §160k to start, standings at the end. Long: a 256 city that lives on the server for good; the city itself is kept in
  the player's browser (`brightwater.mp.city.<room>`), and the server keeps a copy for visits. Long rooms are saved
  to `server/data/rooms/` every 20 seconds; burst rooms with no one in them go after 10 minutes.
- Military buildings (category `military`, shown only in multiplayer): lab, test range, barracks, air base, naval
  base, bunker, air defence, coastal gun. Barracks, air and naval bases set how many units can be held; labs (and
  universities, data centres) set research speed; tier 3 research needs a test range.
- Attacks are raids or strikes on power, industry, port or the military. A win takes a capped share of money and
  goods and sends missile strikes that burn or flatten buildings (`strike()` in `agents.js`). Cities can't be taken.
  New players have a shield; a city just hit has a cooldown.
- Alliances: a leader chosen by vote, roles, a shared bank, votes on members, war and peace, no-confidence votes,
  elections each term in long mode, a notice period before leaving, and betrayal (leave at once with a share of the
  bank, at a cost in reputation).
- Visits: the visitor's city is packed and kept, the other city's latest snapshot is loaded, and both see each other
  driving as ghost cars with name tags (`vpos`). Going home loads the visitor's city again.
- `BW_QUICK=1` shortens every wait on the server, for testing.

## The plan (the owner's 14 items)

Done: 1 road options and levelling, 2 traffic, 14 tunnels and flyovers (road part), 5 gradual effects, 7 linked
factors, 11 ways to earn, 4 bigger maps and map designer, 9 docks, rivers and canals, oil wells, rigs and
reserves (the oil part of 12 and 13), 6 railways with rail tunnels (the rest of 14). Items 3 and 10, and water wells and reservoirs, are held back for now (see Oil).

Next, in this order:

1. Planes: 8 realistic flight paths.

## Ideas noted, not done

- Known: random road edits now and then leave the ground poking a little through a road bridge (seen 2 in about
  600 random edits, with no railway near). `uncover()` should catch it; not yet found why.

- For multiplayer, the worker already takes a stream of edits; a host could feed it edits from others.
