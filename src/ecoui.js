// Brightwater: ecoui.js
// What the economy panels say: figures, trends and the reasons behind them. Page only, no state of its own.
import { clamp, fmt, money } from "./util.js";
import { GOODS, S, TOWNS } from "./catalog.js";
import { C2, avg, deposit, poolAt } from "./city.js";
import { GRADES } from "./econ.js";
import { ferryLines } from "./nav.js";

export const wage = (e = C2.eco) => Math.round(e.wage * 124) * 10;
export const rentOf = (e = C2.eco) => Math.round(e.rent * 37) * 10;
export const grade = () => GRADES.find((g) => C2.eco.credit >= g[0]) || GRADES[6];
const pct = (v) => Math.round(v * 100) + "%";
const price = (g) => GOODS[g].p * (C2.eco.px[g] ?? 1);
export const cash = (p) => "§" + (p < 10 ? p.toFixed(2) : p < 100 ? p.toFixed(1) : fmt(p));

// up, down or level against three months ago. good: whether more is better
const trend = (i, good = 1) => {
  const h = C2.eco.hist, now = h.at(-1)?.[i], was = h.at(-4)?.[i] ?? h[0]?.[i];
  if (now === undefined || was === undefined || h.length < 2) return "";
  const d = now - was, big = Math.abs(d) > Math.max(0.012, Math.abs(was) * 0.018);
  return big ? `<em class="${d * good > 0 ? "pos" : "neg"}" title="${d > 0 ? "Rising" : "Falling"} over the last months">${d > 0 ? "▲" : "▼"}</em>` : '<em title="Steady">●</em>';
};

const row = (name, val, why, tr = "") => `<li><span><b>${name}</b><small>${why}</small></span><strong>${val}${tr}</strong></li>`;

export function cityTab() {
  const e = C2.eco, un = C2.workers ? 1 - C2.employed / C2.workers : 0, free = C2.homes ? 1 - C2.pop / C2.homes : 0, short = C2.jobs > C2.workers * 1.05, share = e.burden * 0.31, L = [];
  const wave = e.cyc > 1.07 ? "Boom" : e.cyc > 1.02 ? "Growing" : e.cyc > 0.97 ? "Steady" : e.cyc > 0.92 ? "Slow" : "Slump";
  L.push(row("Regional economy", wave, e.cyc > 1.02 ? "Good prices and strong demand. Waves like this come and go." : e.cyc < 0.97 ? "Prices and demand are down. It will pass." : "Prices and demand are normal.", trend(5)));
  L.push(row("Wages", money(wage()), short ? "Firms compete for too few workers. They need more homes nearby." : un > 0.08 ? `${pct(un)} of workers have no job, which keeps pay low.` : C2.edu > 0.45 ? "Educated workers earn more." : "Workers and jobs are in balance.", trend(0)));
  L.push(row("Rent", money(rentOf()), free < 0.08 ? "Almost every home is taken. Zone more homes to bring it down." : e.rent > 1.2 ? "Good locations and good pay push rents up." : "There are homes to spare.", trend(1, -1)));
  L.push(row("Rent as a share of pay", pct(share), share > 0.4 ? "Too much. People cut spending, and crime creeps up." : share > 0.34 ? "A bit tight." : "Comfortable, so people spend in the shops."));
  L.push(row("Trip to work", Math.round(e.com) + " min", e.com > 34 ? "Long trips wear people out and make them late. Mix jobs and homes, or add transit." : e.com > 24 ? "Acceptable." : "Short. People arrive fresh and firms get more done.", trend(2, -1)));
  L.push(row("Off sick", pct(e.sick), e.sick > 0.08 ? "Smoke, garbage and thin health care keep people home." : "Clean air and good care keep people at work.", trend(3, -1)));
  L.push(row("Work done per person", pct(e.prod), "Follows trips to work, health, schooling and mood."));
  L.push(row("Money to spend", pct(e.spend), e.spend < 0.85 ? "Rent, taxes or missing jobs leave little for the shops." : e.spend > 1.1 ? "Good pay is filling the tills." : "Normal.", trend(4)));
  L.push(row("Shops", e.cust > 1.15 ? "Crowded" : e.cust > 0.85 ? "Busy enough" : "Quiet", e.cust > 1.15 ? "Room for more shops." : e.cust > 0.85 ? "Customers and shops are in balance." : "Too many shops for the money people have."));
  L.push(row("Everyday goods", e.goods > 1.1 ? "Plenty" : e.goods > 0.75 ? "Enough" : "Short", e.goods > 1.1 ? "What the city does not need leaves by truck and earns you a duty." : e.goods > 0.75 ? "Factories keep the shelves full." : "Shops buy from outside at a higher price. Zone more industry."));
  L.push(row("Visitors", fmt(C2.tour), e.sights ? `The sights could draw ${fmt(e.sights)} a month. ${e.charm < 0.8 ? "Crime, smoke, jams or low spirits put many off." : "Word gets around that it is pleasant here."}` : "Build a landmark or a hotel to bring visitors."));
  return `<p>Everything here moves slowly, and everything pulls on something else.</p><ul class="ec">${L.join("")}</ul>${e.in < 0.98 ? "<p>This city is from an earlier version. The new rules are being phased in over its first year.</p>" : ""}`;
}

const spark = (h) => {
  if (!h || h.length < 2) return '<svg viewBox="0 0 60 20"></svg>';
  const a = Math.min(...h), b = Math.max(...h, a + 0.08);
  return `<svg viewBox="0 0 60 20" preserveAspectRatio="none" aria-hidden="true"><path fill="none" stroke="${h.at(-1) >= h[0] ? "#1b8f5a" : "#d8402a"}" stroke-width="2" vector-effect="non-scaling-stroke" d="${h.map((v, i) => `${i ? "L" : "M"}${(i / (h.length - 1) * 60).toFixed(1)} ${(18 - (v - a) / (b - a) * 16).toFixed(1)}`).join("")}"/></svg>`;
};

export function marketTab() {
  const e = C2.eco, D = C2.deal, B = new Set([...C2.b.values()].map((b) => b.s)), cap0 = [...C2.b.values()].reduce((n, b) => n + (b.s === "depot" ? 900 : b.s === "harbour" ? 1500 : 0), 300), tanks = [...C2.b.values()].reduce((n, b) => n + (S[b.s]?.store || 0), 0), mine = [], rest = [];
  for (const g in GOODS) if (g !== "goods" && g !== "power" && g !== "water") ((e.made[g] || 0) > 0.5 || (e.stock[g] || 0) > 1 ? mine : rest).push(g);
  const line = (g) => {
    const G = GOODS[g], hold = !!D.hold[g], cap = cap0 + (g === "oil" || g === "fuel" || g === "plastics" ? tanks : 0);
    return `<li class="mk"><span><b>${G.n}</b><small>${fmt(e.made[g] || 0)} ${G.u} a month, ${fmt(e.stock[g] || 0)} in store</small></span>${spark(e.ph[g])}<strong>${cash(price(g))}</strong><button class="tg" data-a="hold" data-v="${g}" aria-pressed="${!hold}" title="${hold ? `Stored up to ${fmt(cap)} ${G.u}. Click to sell again.` : "Sold every day. Click to keep it for a better price or a contract."}">${hold ? "Keeping" : "Selling"}</button></li>`;
  };
  const util = (g, s, k, name) => !B.has(s) ? "" : `<li class="mk"><span><b>${GOODS[g].n}</b><small>${D[k] === 0 ? "Nothing sold" : `${fmt(e.lines[g] || 0)} ${GOODS[g].u} sold a month`}</small></span>${spark(e.ph[g])}<strong>${cash(price(g))}</strong><button class="tg" data-a="line" data-v="${k}" aria-pressed="${D[k] !== 0}" title="${name}">${D[k] === 0 ? "Off" : "Selling"}</button></li>`;
  const u = util("power", "gridlink", "sellP", "Sells what the city does not use") + util("water", "waterlink", "sellW", "Sells what the city does not use");
  let h = "";
  if (!mine.length && !u) h = '<p class="al">You have nothing to sell yet. Open Earn and start with a mine, a farm or a forestry camp.</p>';
  else h = `<ul class="ec">${mine.map(line).join("")}${u}</ul>`;
  if (mine.length && !B.has("depot") && !(e.port > 0.3)) h += "<p>Without a trade depot or a cargo harbour you get 70% of these prices.</p>";
  if (e.port > 0.05) h += `<p>Ships pay ${Math.round(15 * e.port)}% more than these prices and carry ${fmt(e.shipped || 0)} t a month.</p>`;
  if (B.has("gridlink")) h += `<label class="sw"><input type="checkbox" id="buyP" data-i="buyP" ${D.buyP === 0 ? "" : "checked"}><span><b>Buy power when short</b><small>Up to 120 MW for each exchange, at a higher price.${e.imp > 1 ? ` Buying ${fmt(e.imp)} MW now.` : ""}</small></span></label>`;
  return h + `<h3>${mine.length ? "Other prices" : "Prices"}</h3><ul class="pr">${rest.map((g) => `<li><span>${GOODS[g].n}</span>${spark(e.ph[g])}<b>${cash(price(g))}</b></li>`).join("")}</ul><p>Prices drift with the region. Selling a lot of one thing pushes its price down.</p>`;
}

const months = (d) => {
  const m = d / 30;
  return m < 1 ? `${Math.max(0, Math.round(d))} days` : m < 1.75 ? "1 month" : `${Math.round(m)} months`;
};

export function dealTab() {
  const e = C2.eco, B = [...C2.b.values()], can = B.some((b) => ["depot", "gridlink", "harbour"].includes(b.s));
  const what = (o) => o.g === "power" ? `${fmt(o.qty)} MW of electricity` : `${fmt(o.qty)} ${GOODS[o.g].u} of ${GOODS[o.g].n.toLowerCase()}`;
  let h = "";
  if (e.deals.length) h += "<h3>Running</h3>" + e.deals.map((o) => {
    const p = o.g === "power" ? 1 - (o.end - C2.day) / o.days : o.done / o.qty, left = o.end - C2.day, late = o.g !== "power" && p + 0.15 < 1 - left / o.days;
    return `<div class="deal"><b>${what(o)} for ${TOWNS[o.town]}</b><span class="bar"><i style="width:${clamp(p * 100, 0, 100)}%;background:${late ? "#e8a72c" : "#1b8f5a"}"></i></span><small>${o.g === "power" ? `Keep it flowing for ${months(left)} more.${o.miss ? ` ${o.miss} of 20 days missed.` : ""}` : `${Math.round(p * 100)}% delivered, ${months(left)} left.${late ? " Running late." : ""}`} Bonus ${money(o.bonus)}, penalty ${money(o.fine)}.</small></div>`;
  }).join("");
  h += "<h3>Offers</h3>";
  if (e.offers.length) h += e.offers.map((o) => {
    const over = Math.round((o.price / price(o.g) - 1) * 100), make = o.g === "power" ? 0 : e.made[o.g] || 0, need = o.g === "power" ? 0 : Math.max(0, o.qty - (e.stock[o.g] || 0)) / o.days * 30, ok = o.g === "power" ? C2.util.pw[1] - C2.util.pw[0] >= o.qty : make >= need;
    return `<div class="deal"><b>${TOWNS[o.town]} wants ${what(o)}</b><small>${o.g === "power" ? `For ${months(o.days)}` : `Within ${months(o.days)}`}, at ${cash(o.price)} each (${over >= 0 ? over + "% above" : -over + "% below"} today's price). Bonus ${money(o.bonus)}, penalty ${money(o.fine)}.</small><small class="${ok ? "pos" : "neg"}">${o.g === "power" ? ok ? "You have enough spare power." : "You do not have this much to spare." : make > 0.5 ? ok ? `You make ${fmt(make)} a month, which is enough.` : `You make ${fmt(make)} a month and need ${fmt(need)}.` : "You do not make this yet."}</small><div class="two"><button class="btn" data-a="deal" data-v="${o.id}">Accept</button><button class="btn red" data-a="nodeal" data-v="${o.id}">Decline</button></div></div>`;
  }).join("");
  else h += can ? "<p>No offers right now. Towns ask every month or two, mostly for what you already make.</p>" : '<p class="al">Build a trade depot, a cargo harbour or a power exchange and other towns will start to ask.</p>';
  const R = TOWNS.map((t, i) => [t, e.rep[i] ?? 50]).filter((a) => a[1] !== 50);
  if (R.length) h += `<h3>How they see you</h3><ul class="pr">${R.map(([t, v]) => `<li><span>${t}</span><span class="bar"><i style="width:${v}%;background:${v < 40 ? "#d8402a" : "#1b8f5a"}"></i></span><b>${v > 70 ? "Trusted" : v > 40 ? "Fine" : "Wary"}</b></li>`).join("")}</ul><p>Trusted cities are offered better prices.</p>`;
  return h;
}

// one plain sentence on what weighs most on a building
const CAUSE = {
  Rent: (b) => b.z <= 2 ? "Rent eats too much of their pay. More homes in the city would bring it down." : "Rent here is high for a business like this.",
  Commute: (b) => `The trip to work takes ${Math.round(b.com ?? C2.eco.com)} minutes. Jobs nearby, faster roads or transit would help.`,
  Wages: (b) => b.z <= 2 ? "Pay is low because there are more workers than jobs." : "Wages are high because workers are scarce. More homes would ease it.",
  "Tax rise": () => "They are still cross about the latest tax rise. That fades in a few months.",
  Taxes: () => "They feel their taxes are too high.",
  Illness: () => "Many people are off sick. Look at smoke, garbage and health care.",
  Jobs: () => "Too many people are looking for work. Zone shops, industry or offices.",
  Pollution: () => "The air is bad. Move industry away or plant trees.",
  Noise: () => "It is too noisy here.",
  Police: () => "They do not feel safe. Police, jobs and lower rents all cut crime.",
  Crime: () => "Crime is hurting business. Police, jobs and lower rents all help.",
  Garbage: () => "Garbage is piling up outside.",
  Sewage: () => "Sewage is backing up. Build another sewage works.",
  Traffic: () => "Jams slow everything down.",
  Workers: () => "There are not enough workers to fill the jobs. Zone more homes.",
  Customers: () => "Too few customers. People need better pay, lower rent or fewer rival shops.",
  Supplies: () => "Shops have to buy goods from far away. More industry would help.",
  Staff: () => "Staff get less done because of long trips, illness or low spirits.",
  Economy: () => "The whole region is in a slump. It will pass.",
  Health: () => "There is little health care in reach.",
  Schools: () => "There is no school in reach.",
  Skills: () => "Workers lack the schooling this business needs.",
  Parking: () => "Parking fees keep some customers away.",
  Tolls: () => "Tolls make every delivery dearer.",
  Location: () => "The location is poor. Parks and services nearby would lift it."
};

export function cause(b) {
  const t = Object.entries(b.t || {}).filter((a) => a[1] < -3 && a[0] !== "Utilities").sort((a, c) => a[1] - c[1])[0];
  return t && CAUSE[t[0]] ? `<p class="why">${CAUSE[t[0]](b)}</p>` : "";
}

// rows for the city's own mines, farms and works
export function plantRows(b, s) {
  const r = [], e = C2.eco, good = s.ore ? ["stone", "coal", "iron", "rare"][b.v] : s.make?.[0];
  if (s.jobs) r.push(["Staff", `${fmt(b.job || 0)} of ${fmt(s.jobs)}`]);
  if (s.earn) r.push(["Earns", money(b.out || 0) + " a month"]);
  if (good) {
    r.push(["Makes", `${fmt(b.out || 0)} ${GOODS[good].u} of ${GOODS[good].n.toLowerCase()} a month`]);
    r.push(["Worth", money((b.out || 0) * price(good)) + " a month"]);
  }
  for (const g in s.use) {
    const n = s.use[g] * clamp((b.job || 0) / s.jobs, 0, 1), own = e.made[g] || 0;
    r.push(["Uses", `${fmt(n)} ${GOODS[g].u} of ${GOODS[g].n.toLowerCase()}${own >= n * 0.95 ? "" : own > 1 ? ", partly bought in" : ", bought in"}`]);
  }
  if (s.ore) {
    const d = deposit(b.x + b.w / 2, b.y + b.d / 2, s.ore);
    r.push(["Left in the ground", typeof d === "string" ? "Nothing" : `${fmt(d.left)} ${GOODS[good].u}`]);
  }
  if (s.pool) {
    const q = poolAt(b.x + b.w / 2, b.y + b.d / 2, s.pool);
    r.push(["Left in the ground", q.why ? "Nothing" : `${fmt(q.left)} t`], ["Oil goes out by", s.rig ? b.piped === 2 ? "Tanker" : b.piped ? "Pipeline" : "No way yet" : b.piped ? "Pipeline, 10% more" : "Truck"]);
  }
  if (s.store) r.push(["In store", `${fmt((e.stock.oil || 0) + (e.stock.fuel || 0) + (e.stock.plastics || 0))} t of oil, fuel and plastics`]);
  if (b.yield !== undefined && s.wood) r.push(["Woods nearby", pct(Math.min(1, b.yield))]);
  if (s.crop) r.push(["Soil and air", pct(Math.min(1, clamp(1.08 - avg(b, "pol") * 2.4, 0.1, 1)))]);
  if (b.s === "harbour") r.push(["Ships carry", `${fmt(b.out || 0)} t a month`], ["Better prices", `+${Math.round(15 * (e.port || 0))}%`], ["Trucks kept off the highway", pct(0.66 * (e.port || 0))]);
  if (b.s === "fishery") r.push(["Fish in the sea", `${pct(e.fish ?? 1)}${(e.fish ?? 1) < 0.35 ? ", overfished" : (e.fish ?? 1) < 0.6 ? ", thinning out" : ""}`]);
  if (b.s === "ferry") {
    const n = ferryLines([...C2.b.values()].filter((q) => q.s === "ferry" && q.bt >= 1)).filter((l) => l.a.id === b.id || l.b.id === b.id).length;
    r.push(["Sails to", n ? `${n} other stop${n > 1 ? "s" : ""}` : "Nowhere yet. Build another stop on the same water."]);
  }
  if (b.s === "gridlink") r.push(["Selling", C2.deal.sellP === 0 ? "Off" : `${fmt(e.lines.power || 0)} MW in all`], ["Buying", `${fmt(e.imp)} MW in all`]);
  if (b.s === "waterlink") r.push(["Selling", C2.deal.sellW === 0 ? "Off" : `${fmt(e.lines.water || 0)} kL in all`]);
  return r;
}

export const makes = (s) => [
  s.make && !s.ore && `Makes up to ${s.make[1]} t of ${GOODS[s.make[0]].n.toLowerCase()} a month.`,
  s.use && `Uses ${Object.entries(s.use).map(([g, n]) => `${n} t of ${GOODS[g].n.toLowerCase()}`).join(" and ")}, bought in if you have none.`,
  s.earn && `Earns up to about ${money(s.earn)} a month.`, s.jobs && `Employs ${s.jobs}.`
].filter(Boolean).join(" ");
