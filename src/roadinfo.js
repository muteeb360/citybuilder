// Brightwater: roadinfo.js
// Road types. Used by the simulation worker too, so no three.js here.
// Never renumber: saves store these ids. hw: half the asphalt, tw: half of everything, f / b: lanes each way,
// med: half the median, cls: rank at junctions, zone: buildings may face it, util: carries pipes and wires.
export const ROADS = [
  null,
  { id: 1, name: "Street", cost: 40, up: 0.35, cap: 650, sp: 1.15, hw: 0.3, tw: 0.5, f: 1, b: 1, med: 0, cls: 1, walk: 1, zone: 1, util: 1, text: "Two lanes with pavements. Pipes and wires run underneath." },
  { id: 2, name: "Avenue", cost: 110, up: 0.9, cap: 1900, sp: 1.6, hw: 0.38, tw: 0.5, f: 2, b: 2, med: 0.05, cls: 2, walk: 1, zone: 1, util: 1, trees: 1, lvl: 2, text: "Four lanes and a planted median. Carries three times the traffic of a street." },
  { id: 3, name: "Highway", cost: 260, up: 1.8, cap: 5200, sp: 2.6, hw: 0.44, tw: 0.5, f: 2, b: 2, med: 0.04, cls: 3, zone: 0, util: 1, lvl: 4, text: "Four fast lanes. Buildings cannot front onto it." },
  { id: 4, name: "One-way street", cost: 45, up: 0.4, cap: 1100, sp: 1.25, hw: 0.3, tw: 0.5, f: 2, b: 0, med: 0, cls: 1, walk: 1, zone: 1, util: 1, text: "Two lanes, one direction. In pairs they move far more than two-way streets. Upgrade it again to flip it." },
  { id: 5, name: "Six-lane boulevard", cost: 240, up: 1.9, cap: 4200, sp: 1.75, hw: 0.74, tw: 1, f: 3, b: 3, med: 0.1, cls: 2, walk: 1, zone: 1, util: 1, trees: 2, lvl: 4, text: "Six lanes under a double row of trees. Two tiles wide, for the busiest routes." },
  { id: 6, name: "Country road", cost: 18, up: 0.15, cap: 420, sp: 1.1, hw: 0.24, tw: 0.4, f: 1, b: 1, med: 0, cls: 0, zone: 1, util: 0, text: "Cheap and quick to lay, but with no pipes or wires. Upgrade it before a town grows along it." },
  { id: 7, name: "Six-lane highway", cost: 420, up: 2.8, cap: 8200, sp: 2.9, hw: 0.72, tw: 0.8, f: 3, b: 3, med: 0.06, cls: 3, zone: 0, util: 1, lvl: 5, text: "The biggest road there is, for cross-city traffic." },
  { id: 8, name: "Ramp", cost: 90, up: 0.7, cap: 1500, sp: 1.6, hw: 0.17, tw: 0.25, f: 1, b: 0, med: 0, cls: 2, zone: 0, util: 1, text: "One lane, one way. Links highways and flyovers to the streets below." },
  { id: 9, name: "One-way highway", cost: 210, up: 1.4, cap: 4100, sp: 2.8, hw: 0.4, tw: 0.48, f: 3, b: 0, med: 0, cls: 3, zone: 0, util: 1, lvl: 3, text: "Three fast lanes in one direction. Build two side by side, with ramps for exits." },
  { id: 10, name: "Roundabout", cost: 120, up: 0.9, cap: 1300, sp: 0.95, hw: 0.2, tw: 0.36, f: 1, b: 0, med: 0, cls: 2, walk: 1, zone: 0, util: 1, hide: 1, text: "" },
  { id: 11, name: "Large roundabout", cost: 170, up: 1.3, cap: 2400, sp: 1.1, hw: 0.3, tw: 0.46, f: 2, b: 0, med: 0, cls: 2, walk: 1, zone: 0, util: 1, hide: 1, text: "" },
  // railways: a network of their own (rail.js). gauge: half the distance between the rails; rmin: tightest curve.
  { id: 12, name: "Railway", rail: 1, tracks: 1, cost: 150, up: 0.9, cap: 0, sp: 3, hw: 0.26, tw: 0.4, f: 0, b: 0, med: 0, cls: 0, zone: 0, util: 0, hide: 1, gauge: 0.1, rmin: 3.5, text: "A single track. Trains pass each other at stations." },
  { id: 13, name: "Double track", rail: 1, tracks: 2, cost: 260, up: 1.5, cap: 0, sp: 3.4, hw: 0.5, tw: 0.66, f: 0, b: 0, med: 0, cls: 0, zone: 0, util: 0, hide: 1, gauge: 0.1, rmin: 4.5, lvl: 3, text: "Two tracks side by side: trains run both ways at once, at higher speed." }
];
// the middle of each track, from the middle of the railway
export const trackOff = (T) => T.tracks > 1 ? [-0.24, 0.24] : [0];

// How far lane i is from the centre line, to the right of its own direction. Lane 0 is the one nearest the middle.
export function laneOff(T, i) {
  const e = T.cls > 2 ? 0.03 : 0.012;
  if (!T.b) return -T.hw + e + (2 * (T.hw - e) / T.f) * (i + 0.5);
  return T.med + (T.hw - e - T.med) / T.f * (i + 0.5);
}

// Rivers and canals. Never renumber either. hw: half the width of the water; wall: stone banks; bed: how deep.
// ship: the biggest vessel that fits (1 small boats, 2 ferries and trawlers, 3 cargo ships).
export const WAYS = [
  null,
  { id: 1, name: "Stream", hw: 1.5, cost: 70, bed: -0.9, ship: 1, text: "A small river with sandy banks." },
  { id: 2, name: "River", hw: 3, cost: 160, bed: -1.3, ship: 2, text: "Wide enough for ferries and fishing boats." },
  { id: 3, name: "Great river", hw: 5.5, cost: 340, bed: -1.7, ship: 3, lvl: 3, text: "Deep and wide: cargo ships can sail up it." },
  { id: 4, name: "Canal", hw: 1, cost: 130, bed: -1, ship: 1, wall: 1, text: "Two tiles wide between stone quays. Homes along it gain value." },
  { id: 5, name: "Broad canal", hw: 1.75, cost: 220, bed: -1.1, ship: 2, wall: 1, text: "Stone quays, and room for ferries and fishing boats." },
  { id: 6, name: "Ship canal", hw: 3, cost: 420, bed: -1.5, ship: 3, wall: 1, lvl: 3, text: "Brings cargo ships deep into the city." }
];

// Lines and pipes. Never renumber. m: what they carry; cap: how much at most; air: on pylons, span tiles apart.
// 1 to 5 were power lines and water pipes, held back for now: never use those numbers for anything else.
// Lines of those kinds in a save are dropped when it loads.
export const LINES = [null, null, null, null, null, null,
  { id: 6, n: "Oil pipeline", m: "oil", cap: 900, u: "t", cost: 55, up: 0.6, text: "Joins wells and rigs to a refinery, tank, harbour or street. Piped wells give 10% more and need no trucks." }
];
