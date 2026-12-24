// Brightwater: mp/rules.js
// The rules of multiplayer, shared by the game server and the page: modes, research, units, battles and score.
// Plain data and pure functions only, so that Node can load it as it is.
import { GOODS } from "../catalog.js";

// burst: a match of 10 to 20 minutes; long: a world that keeps going. Times are in seconds.
export const MODES = {
  burst: { n: "Burst", speed: 4, report: 2.5, shield: 120, cooldown: 60, notice: 45, vote: 40, term: 0, build: 8, travel: 1.6, tech: 1, ally: 5, upkeep: 30, start: 160e3, size: 128, spyCd: 25 },
  long: { n: "Long term", speed: 1, report: 8, shield: 48 * 3600, cooldown: 6 * 3600, notice: 24 * 3600, vote: 12 * 3600, term: 7 * 86400, build: 600, travel: 240, tech: 60, ally: 15, upkeep: 600, start: 0, size: 256, spyCd: 1800 }
};

// what armies are made of. dom: land, air or sea. base: the building that trains it. tech: research it needs.
// Units cost money and goods once, and money for upkeep every upkeep period.
export const UNITS = {
  infantry: { n: "Infantry", dom: "land", atk: 4, def: 6, sp: 1, cost: 800, goods: { food: 2 }, up: 20, base: "barracks", tech: null },
  armour: { n: "Tanks", dom: "land", atk: 14, def: 10, sp: 0.8, cost: 4e3, goods: { steel: 6, fuel: 3 }, up: 90, base: "barracks", tech: "armour" },
  artillery: { n: "Artillery", dom: "land", atk: 20, def: 4, sp: 0.6, cost: 5e3, goods: { steel: 8 }, up: 110, base: "barracks", tech: "artillery" },
  heli: { n: "Helicopters", dom: "air", atk: 12, def: 6, sp: 2, cost: 7e3, goods: { electronics: 2, fuel: 4 }, up: 160, base: "airbase", tech: "rotor" },
  jet: { n: "Jets", dom: "air", atk: 22, def: 10, sp: 3, cost: 14e3, goods: { electronics: 5, fuel: 8, steel: 4 }, up: 300, base: "airbase", tech: "jets" },
  drone: { n: "Drones", dom: "air", atk: 16, def: 3, sp: 2.5, cost: 6e3, goods: { electronics: 6 }, up: 80, base: "airbase", tech: "drones" },
  frigate: { n: "Frigates", dom: "sea", atk: 12, def: 14, sp: 1.2, cost: 9e3, goods: { steel: 12, fuel: 4 }, up: 200, base: "navalbase", tech: "navy" },
  destroyer: { n: "Destroyers", dom: "sea", atk: 26, def: 22, sp: 1.1, cost: 2e4, goods: { steel: 25, electronics: 4, fuel: 6 }, up: 420, base: "navalbase", tech: "destroyers" }
};
// each training building holds this many units
export const PER_BASE = { barracks: 30, airbase: 18, navalbase: 12 };

// the research tree. cost in points; burst uses it as it is, long multiplies by MODES.long.tech.
// tier 3 military research needs a test range to finish its prototype.
export const TECH = {
  drill: { n: "Combat drill", br: "land", cost: 60, req: [], t: "Land forces attack 10% harder." },
  armour: { n: "Armour", br: "land", cost: 110, req: ["drill"], t: "Tanks." },
  composite: { n: "Composite armour", br: "land", cost: 160, req: ["armour"], t: "Land forces defend 20% better." },
  artillery: { n: "Artillery", br: "land", cost: 220, req: ["armour"], tier: 3, t: "Long guns that break defences." },
  rotor: { n: "Rotorcraft", br: "air", cost: 120, req: [], t: "Attack helicopters." },
  jets: { n: "Jet fighters", br: "air", cost: 240, req: ["rotor"], tier: 3, t: "Fast, hard-hitting jets." },
  drones: { n: "Drones", br: "air", cost: 200, req: ["rotor"], t: "Cheap strike drones." },
  stealth: { n: "Stealth", br: "air", cost: 320, req: ["jets"], tier: 3, t: "Air forces attack 25% harder." },
  navy: { n: "Navy", br: "sea", cost: 100, req: [], t: "Frigates." },
  destroyers: { n: "Destroyers", br: "sea", cost: 260, req: ["navy"], tier: 3, t: "Heavy warships." },
  radar: { n: "Radar", br: "defence", cost: 90, req: [], t: "Air defence 30% stronger, and you see attacks coming earlier." },
  coastal: { n: "Coastal batteries", br: "defence", cost: 110, req: [], t: "Coastal guns 30% stronger." },
  fortify: { n: "Fortification", br: "defence", cost: 120, req: [], t: "Bunkers 30% stronger." },
  shield: { n: "Missile shield", br: "defence", cost: 300, req: ["radar", "fortify"], tier: 3, t: "A third less damage from strikes." },
  fieldhosp: { n: "Field hospitals", br: "defence", cost: 140, req: ["drill"], t: "A fifth fewer losses in battle." },
  intel: { n: "Intelligence", br: "spies", cost: 70, req: [], t: "Spies succeed more often." },
  counter: { n: "Counter-intelligence", br: "spies", cost: 110, req: ["intel"], t: "Catch more enemy spies." },
  theft: { n: "Industrial espionage", br: "spies", cost: 150, req: ["intel"], t: "Spies can steal research." },
  cyber: { n: "Cyber warfare", br: "spies", cost: 210, req: ["theft"], t: "Spies can black out power plants." },
  logistics: { n: "Logistics", br: "economy", cost: 80, req: [], t: "Armies travel 20% faster; 8% better market prices." },
  tourism: { n: "Tourism board", br: "economy", cost: 70, req: [], t: "Visitors to your city spend 60% more." },
  banking: { n: "War bonds", br: "economy", cost: 130, req: ["logistics"], t: "Military upkeep 25% cheaper." }
};
export const BRANCH = { land: "Land", air: "Air", sea: "Sea", defence: "Defence", spies: "Spies", economy: "Economy" };

// what a mission does; spies cost money and need a while between tries
export const MISSIONS = {
  raid: { n: "Raid", t: "Hit the city, take money and goods." },
  strike: { n: "Targeted strike", t: "Aim at power, industry, harbours or bases." }
};
export const TARGETS = { power: "Power plants", industry: "Industry", port: "Harbours and docks", military: "Military bases" };
export const SPY = {
  scout: { n: "Scout", cost: 4e3, base: 0.75, t: "See their army, defences, money and research." },
  steal: { n: "Steal research", cost: 9e3, base: 0.5, tech: "theft", t: "Copy part of a project they have finished." },
  sabotage: { n: "Sabotage", cost: 12e3, base: 0.45, tech: "cyber", t: "Black out a power plant and start a fire." }
};

// goods that players can trade with each other and on the region market
export const TRADE = Object.keys(GOODS).filter((g) => g !== "power" && g !== "water");
export const goodName = (g) => GOODS[g]?.n || g;
export const basePrice = (g) => GOODS[g]?.p || 10;

// research points a second from what a city has (s: the city's report)
export function researchRate(s) {
  const b = s?.bases || {};
  return 1.2 + (b.lab || 0) * 2.5 + (b.university || 0) * 1.6 + (b.datacentre || 0) * 1.2 + (b.high || 0) * 0.35 + (s?.edu || 0) * 2;
}

export const has = (p, t) => !!p?.tech?.includes(t);
export const mult = {
  atk: (p, dom) => 1 + (dom === "land" && has(p, "drill") ? 0.1 : 0) + (dom === "air" && has(p, "stealth") ? 0.25 : 0),
  def: (p, dom) => 1 + (dom === "land" && has(p, "composite") ? 0.2 : 0)
};

export const power = (units, p) => Object.entries(units || {}).reduce((t, [k, n]) => t + (UNITS[k] ? UNITS[k].atk * n * mult.atk(p, UNITS[k].dom) : 0), 0);

// defence of a city against each kind of attack: its home units plus its defence buildings
export function defence(p) {
  const b = p.sum?.bases || {}, home = p.army || {}, D = { land: 0, air: 0, sea: 0 };
  for (const [k, n] of Object.entries(home)) if (UNITS[k]) D[UNITS[k].dom] += UNITS[k].def * n * mult.def(p, UNITS[k].dom);
  D.land += (b.bunker || 0) * 25 * (has(p, "fortify") ? 1.3 : 1) + (b.police || 0) * 4 + (b.barracks || 0) * 5 + Math.sqrt(p.sum?.pop || 0) * 0.15;
  D.air += (b.airdef || 0) * 30 * (has(p, "radar") ? 1.3 : 1);
  D.sea += (b.coastgun || 0) * 40 * (has(p, "coastal") ? 1.3 : 1);
  // undefended skies and coasts still have some fire from the ground
  D.air += D.land * 0.25;
  D.sea += D.land * 0.2;
  return D;
}

// settles a battle. att, def: players; units: what was sent; rnd: a number from 0 to 1
export function battle(att, def, units, rnd, mode) {
  const D = defence(def), A = { land: 0, air: 0, sea: 0 };
  for (const [k, n] of Object.entries(units)) if (UNITS[k]) A[UNITS[k].dom] += UNITS[k].atk * n * mult.atk(att, UNITS[k].dom);
  const total = A.land + A.air + A.sea || 1;
  const against = Object.keys(A).reduce((t, d) => t + A[d] / total * D[d], 0) + 2;
  const r = total / against * (0.85 + rnd * 0.3), win = r > 1;
  const soften = (p) => has(p, "fieldhosp") ? 0.8 : 1;
  const aLoss = (win ? Math.min(0.6, 0.35 / r) : Math.min(0.9, 0.45 + 0.25 / Math.max(r, 0.2))) * soften(att);
  const dLoss = Math.min(0.7, 0.3 * r) * soften(def);
  const lost = {}, back = {};
  for (const [k, n] of Object.entries(units)) {
    const l = Math.min(n, Math.round(n * aLoss));
    lost[k] = l;
    back[k] = n - l;
  }
  const dLost = {};
  for (const [k, n] of Object.entries(def.army || {})) if (UNITS[k] && A[UNITS[k].dom] > 0) dLost[k] = Math.min(n, Math.round(n * dLoss));
  const cap = mode === "burst" ? 5 : 8;
  const strikes = win ? Math.max(1, Math.min(cap, Math.round(1 + (r - 1) * 2.5 + total / 400))) : 0;
  const take = win ? Math.min(0.12, 0.05 + (r - 1) * 0.05) : 0;
  return { r, win, lost, back, dLost, strikes: has(def, "shield") ? Math.ceil(strikes * 0.66) : strikes, take, A, D, moneyCap: mode === "burst" ? 6e4 : 4e5 };
}

// travel time in seconds between two places on the region map, for the slowest unit sent
// per: seconds per unit of distance (the mode's travel)
export function travel(a, b, units, per, logi) {
  const d = Math.hypot(a.x - b.x, a.y - b.y), sp = Math.min(...Object.keys(units).filter((k) => units[k] > 0).map((k) => UNITS[k].sp));
  return d * per / (isFinite(sp) ? sp : 1) * (logi ? 0.8 : 1) + 3;
}

// score for the end of a burst match and the long-term leaderboard
export function score(p) {
  const s = p.sum || {}, eco = (s.pop || 0) / 120 + Math.max(0, s.money || 0) / 25e3 + Math.max(0, s.net || 0) / 1500;
  const mil = power(p.army, p) / 12, tech = (p.tech?.length || 0) * 12, war = (p.wins || 0) * 15 + (p.loot || 0) / 8e3;
  return { eco: Math.round(eco), mil: Math.round(mil), tech, war: Math.round(war), rep: Math.round((p.rep - 50) / 2), total: Math.round(eco + mil + tech + war + (p.rep - 50) / 2) };
}

// places on the region map: a ring of islands round a sea
export function slot(i) {
  const a = i * 2.39996 + 0.4, r = 6 + (i % 3) * 2.2;
  return { x: Math.cos(a) * r, y: Math.sin(a) * r };
}

export const CITY_NAMES = ["Northport", "Lakeside", "Redcliff", "Ashford", "Glenmoor", "Saltmarsh", "Brightvale", "Ironbridge", "Seabrook", "Elmstead", "Highcross", "Westharbour", "Fairhaven", "Stormholt", "Rivenhall", "Oakmere", "Cinderford", "Goldcoast", "Windrush", "Blackwater"];
