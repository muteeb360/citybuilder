// Brightwater: mp/panel.js
// The multiplayer screens: finding a server and a room (on the title screen or in the city), and, once playing,
// the panel with the region map, armies, research, alliance, trade, news and chat.
import { MPH } from "./hooks.js";
import { BRANCH, MISSIONS, MODES, PER_BASE, SPY, TARGETS, TECH, TRADE, UNITS, goodName, slot } from "./rules.js";
import { MP, connect, defaultUrl, fmtS, leaveRoom, onChange, returnHome, send, visit } from "./client.js";
import { C2 } from "../city.js";
import { curSheet, head, openSheet, closeSheets, toast } from "../ui.js";
import { drive2 } from "../game.js";
import { fmt, money } from "../util.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const $ = (s) => document.querySelector(s);
const F = (k, d = "") => MP.form[k] ?? d;
const pl = (id) => MP.st?.players.find((p) => p.id === id);
const al = (id) => MP.st?.allies.find((a) => a.id === id);
const nm = (id) => pl(id)?.name || "someone";
const TABS = [["world", "World"], ["army", "Military"], ["tech", "Research"], ["ally", "Alliance"], ["trade", "Trade"], ["news", "News"]];
const ROLE = { leader: "Leader", council: "Council", treasurer: "Treasurer", general: "General", member: "Member" };

// ---------- where things are drawn ----------
let titleOpen = false;
export function openTitle() {
  titleOpen = true;
  $("#t-main").hidden = true;
  $("#t-mp").hidden = false;
  draw();
}
export function closeTitle() {
  titleOpen = false;
  $("#t-mp").hidden = true;
  $("#t-main").hidden = false;
}
export function openPanel(tab) {
  if (tab) MP.tab = tab;
  draw(true);
}
const onTitle = () => document.body.dataset.s !== "play";

function draw(force) {
  if (onTitle()) {
    if (!titleOpen) return;
    // once the city starts, the title closes by itself
    $("#t-mp").innerHTML = MP.room && MP.st ? roomLobby(true) : lobby(true);
    return;
  }
  if (!force && curSheet() !== "mp") return;
  const a = document.activeElement, sh = $("#sheet");
  if (!force && a && sh?.contains(a) && /^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName)) return;
  const st = MP.st, sub = !st ? "Play with friends" : `${esc(st.room.name)} · ${MODES[st.room.mode].n}${st.room.phase === "play" && st.room.mode === "burst" ? " · " + clock() + " left" : ""}`;
  let body;
  if (!MP.room || !st) body = lobby(false);
  else if (st.room.phase === "lobby") body = roomLobby(false);
  else body = `<nav class="tabs mp-tabs">${TABS.map(([k, n]) => `<button data-a="mp-tab" data-v="${k}" aria-pressed="${MP.tab === k}">${n}${badge(k)}</button>`).join("")}</nav><div class="body mp">${(st.room.phase === "over" ? results() : "") + (VIEW[MP.tab] || VIEW.world)()}</div>`;
  openSheet("mp", head("Multiplayer", sub) + (body.startsWith("<nav") ? body : `<div class="body mp">${body}</div>`));
  if (MP.tab === "world" && st && st.room.phase !== "lobby") map();
  const chat = $("#mp-chatlog");
  if (chat) chat.scrollTop = chat.scrollHeight;
}
onChange(() => {
  draw();
  if (MP.ready && onTitle()) closeTitle();
  chip();
});

function badge(k) {
  const st = MP.st;
  if (!st) return "";
  if (k === "army" && st.moving.some((a) => a.to === MP.me && !a.ret && a.from !== MP.me)) return ' <i class="mp-dot"></i>';
  if (k === "trade" && st.offers.some((o) => o.to === MP.me)) return ' <i class="mp-dot"></i>';
  if (k === "ally" && (st.invites.length || st.ally?.votes.some((v) => !v.yes.includes(MP.me) && !v.no.includes(MP.me) && v.target !== MP.me) || st.ally?.election)) return ' <i class="mp-dot"></i>';
  return "";
}
const clock = () => {
  const r = MP.st.room, s = Math.max(0, r.endAt - MP.st.now);
  return `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
};

// a chip by the treasury: time left, and a red dot when forces are coming
function chip() {
  const box = $("#chips");
  if (!box) return;
  let c = $("#mp-chip");
  if (!MP.room || !MP.st || onTitle()) {
    c?.remove();
    return;
  }
  if (!c) {
    box.insertAdjacentHTML("beforeend", `<button class="chip" id="mp-chip" data-a="mp" title="Multiplayer"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/></svg><b></b></button>`);
    c = $("#mp-chip");
  }
  const st = MP.st, r = st.room, inc = st.moving.some((a) => a.to === MP.me && !a.ret && a.from !== MP.me);
  c.querySelector("b").textContent = r.phase === "play" && r.mode === "burst" ? clock() : r.phase === "over" ? "Results" : `#${rank()}`;
  c.classList.toggle("mp-warn", inc);
}
const rank = () => [...MP.st.players].sort((a, b) => b.score - a.score).findIndex((p) => p.id === MP.me) + 1;
setInterval(chip, 1e3);

// ---------- finding a server and a room ----------
function lobby(title) {
  const on = MP.status === "online";
  const url = F("mpi-url", MP.url || defaultUrl()), name = F("mpi-name", MP.name || "");
  let h = (title ? `<h2>Multiplayer</h2>` : "") + `<p class="mp-note">Play with friends on the same network: one of you runs the game server (<code>npm run server</code>), everyone opens its address in a browser.</p>
<label class="tf">Your name<input data-i="mpi-name" maxlength="20" value="${esc(name)}" placeholder="Mayor"></label>
<label class="tf">Server<input data-i="mpi-url" value="${esc(url)}" placeholder="192.168.1.20:8080"></label>
<div class="two"><button class="btn" data-a="mp-connect">${on ? "Reconnect" : MP.status === "connecting" ? "Connecting…" : "Connect"}</button></div>${MP.err ? `<p class="al">${esc(MP.err)}</p>` : ""}`;
  if (on) {
    h += `<h3>Rooms</h3>` + (MP.rooms.length ? [...MP.rooms].sort((a, b) => b.mine - a.mine).map((r) => `<div class="slot"><span><b>${esc(r.name)}</b><small>${MODES[r.mode].n}${r.mode === "burst" ? `, ${r.minutes} min` : ""} · ${r.players}/${r.max} players · ${r.phase === "lobby" ? "waiting" : r.phase === "play" ? "playing" : "finished"}</small></span><button class="btn${r.mine ? " go" : ""}" data-a="mp-join" data-v="${r.id}" ${!r.mine && r.mode === "burst" && r.phase !== "lobby" ? "disabled" : ""}>${r.mine ? "Rejoin" : "Join"}</button></div>`).join("") : "<p>No rooms yet. Make one.</p>") + `<button class="btn" data-a="mp-rooms">Refresh</button>
<h3>New room</h3><div class="seg mp-seg">${[["burst", "Burst match", "10 to 20 minutes"], ["long", "Long-term world", "keeps going for weeks"]].map(([k, n, s]) => `<button data-a="mp-opt" data-g="mode" data-v="${k}" aria-pressed="${F("mode", "burst") === k}">${n}<small>${s}</small></button>`).join("")}</div>
${F("mode", "burst") === "burst" ? `<label class="sl"><span>Length<b>${F("mpi-min", 15)} min</b></span><input type="range" data-i="mpi-min" min="5" max="30" step="5" value="${F("mpi-min", 15)}"></label>` : ""}
<label class="sl"><span>Players<b>${F("mpi-max", 8)}</b></span><input type="range" data-i="mpi-max" min="2" max="20" value="${F("mpi-max", 8)}"></label>
<button class="btn" data-a="mp-create">Make room</button>`;
  }
  if (title) h += `<button class="back" data-a="mp-back">Back</button>`;
  return h;
}

function roomLobby(title) {
  const st = MP.st, r = st.room, host = r.host === MP.me;
  if (r.phase !== "lobby") return (title ? "<h2>Multiplayer</h2>" : "") + `<p>Starting your city…</p>`;
  return (title ? `<h2>${esc(r.name)}</h2>` : `<h3>${esc(r.name)}</h3>`) + `<p>${MODES[r.mode].n}, ${r.minutes} minutes. Everyone starts with a small town and the same clock.</p>
<ul class="mp-list">${st.players.map((p) => `<li><b>${esc(p.name)}</b><small>${esc(p.city)}${p.id === r.host ? " · host" : ""}</small></li>`).join("")}</ul>
${host ? `<button class="btn" data-a="mp-start" ${st.players.length < 1 ? "disabled" : ""}>Start the match</button>` : "<p>Waiting for the host to start.</p>"}<button class="btn red" data-a="mp-leave">Leave room</button>${title ? `<button class="back" data-a="mp-back">Back</button>` : ""}`;
}

function results() {
  const f = MP.st.room.final;
  if (!f) return "";
  return `<div class="mp-final"><h3>Final standings</h3><ol>${f.rows.map((r) => `<li class="${r.id === MP.me ? "me" : ""}"><b>${esc(r.name)}</b> <small>${esc(r.city)}${r.ally ? " · " + esc(r.ally) : ""}</small><span>${r.total}</span><small class="mp-sc">economy ${r.eco} · military ${r.mil} · research ${r.tech} · war ${r.war} · honour ${r.rep}</small></li>`).join("")}</ol>${f.ally ? `<p>Strongest alliance: <b>${esc(f.ally.name)}</b> (${f.ally.total})</p>` : ""}${MP.st.room.host === MP.me ? '<button class="btn" data-a="mp-restart">Back to the room</button>' : ""}</div>`;
}

// ---------- the tabs ----------
const VIEW = {
  world() {
    const st = MP.st, me = st.me;
    const rows = [...st.players].sort((a, b) => b.score - a.score).map((p) => {
      const a = al(p.ally), mine = p.id === MP.me, ally = me.ally && p.ally === me.ally;
      const tags = [p.online ? "" : "offline", p.shield ? `shield ${fmtS(p.shield)}` : "", p.war ? "at war" : "", p.treaty ? "peace treaty" : "", ally && !mine ? "ally" : ""].filter(Boolean);
      const acts = mine ? "" : `<div class="mp-acts"><button class="btn" data-a="mp-visit" data-v="${p.id}" ${p.online || p.snap ? "" : "disabled"}>Visit</button>${ally ? "" : `<button class="btn red" data-a="mp-target" data-v="${p.id}">Attack</button>`}<button class="btn" data-a="mp-spyto" data-v="${p.id}">Spy</button><button class="btn" data-a="mp-tradeto" data-v="${p.id}">Trade</button>${ally || p.treaty ? "" : `<button class="btn" data-a="mp-peace" data-v="${p.id}">Offer peace</button>`}${st.ally && !p.ally && canInvite() ? `<button class="btn" data-a="mp-invite" data-v="${p.id}">Invite</button>` : ""}<button class="btn" data-a="mp-dm" data-v="${p.id}">Message</button></div>`;
      return `<li class="${mine ? "me" : ""}"><i class="mp-sw" style="background:${a?.color || "#9aa3a7"}"></i><div><b>${esc(p.name)}</b> <small>${esc(p.city)}${a ? ` [${esc(a.tag)}]` : ""}</small><small>${fmt(p.pop)} residents · score ${p.score} · honour ${p.rep}${tags.length ? " · " + tags.join(" · ") : ""}</small>${acts}</div></li>`;
    }).join("");
    const spyFor = F("spyfor");
    return `${MP.visiting ? `<p class="al">You are visiting ${esc(MP.visiting.city)}. <button class="btn" data-a="mp-home">Go home</button></p>` : ""}<div class="mp-score"><span>Score <b>${me.score.total}</b></span><span>Rank <b>${rank()}/${st.players.length}</b></span><span>Honour <b>${me.rep}</b></span>${me.shield ? `<span>Shield <b>${fmtS(me.shield)}</b></span>` : ""}</div>
<canvas id="mp-map" width="640" height="420"></canvas>
${spyFor ? spyBox(spyFor) : ""}<ul class="mp-players">${rows}</ul><button class="btn red" data-a="mp-leave">Leave ${MP.st.room.mode === "long" ? "world (your city is kept)" : "match"}</button>`;
  },
  army() {
    const st = MP.st, me = st.me, b = summaryBases();
    const unit = (k) => {
      const U = UNITS[k], lock = U.tech && !me.tech.includes(U.tech), base = b[U.base] || 0;
      return `<div class="mp-unit ${lock ? "lock" : ""}"><span><b>${U.n}</b><small>attack ${U.atk} · defence ${U.def} · ${money(U.cost)} + ${Object.entries(U.goods).map(([g, n]) => `${n} t ${goodName(g).toLowerCase()}`).join(", ")}${lock ? ` · needs ${TECH[U.tech].n}` : !base ? ` · needs a ${baseName(U.base)}` : ""}</small></span><b class="mp-n">${me.army[k] || 0}</b><input type="number" min="1" max="200" data-i="mpi-n-${k}" value="${esc(F("mpi-n-" + k, 5))}" ${lock || !base ? "disabled" : ""}><button class="btn" data-a="mp-train" data-v="${k}" ${lock || !base ? "disabled" : ""}>Train</button></div>`;
    };
    const used = (base) => Object.entries(me.army).filter(([k]) => UNITS[k]?.base === base).reduce((t, [, n]) => t + n, 0);
    const D = me.def;
    const tgt = F("mpi-target");
    const others = st.players.filter((p) => p.id !== MP.me && !(me.ally && p.ally === me.ally));
    return `<div class="mp-score"><span>Attack power <b>${fmt(me.power)}</b></span><span>Defence <b>${fmt(D.land)}</b> land · <b>${fmt(D.air)}</b> air · <b>${fmt(D.sea)}</b> sea</span></div>
<p class="mp-note">Build bases from the <b>Military</b> menu at the bottom: barracks, air base, naval base, plus bunkers, air defence and coastal guns to protect the city. ${Object.entries(PER_BASE).map(([k, n]) => `${baseName(k)}: ${b[k] || 0} (room for ${(b[k] || 0) * n}, ${used(k)} used)`).join(" · ")}</p>
<h3>Train forces</h3>${Object.keys(UNITS).map(unit).join("")}
${me.queue.length ? `<h3>In training</h3><ul class="mp-list">${me.queue.map((q) => `<li>${q.n} ${UNITS[q.u].n.toLowerCase()}<small>ready in ${fmtS(q.left)}</small></li>`).join("")}</ul>` : ""}
<h3>Attack</h3><label class="tf">Target<select data-i="mpi-target"><option value="">Choose a city</option>${others.map((p) => `<option value="${p.id}" ${tgt === p.id ? "selected" : ""} ${p.shield || p.hit ? "disabled" : ""}>${esc(p.city)} (${esc(p.name)})${p.shield ? ` – shield ${fmtS(p.shield)}` : p.hit ? ` – wait ${fmtS(p.hit)}` : ""}</option>`).join("")}</select></label>
<div class="mp-send">${Object.keys(UNITS).filter((k) => me.army[k] > 0).map((k) => `<label>${UNITS[k].n} <small>of ${me.army[k]}</small><input type="number" min="0" max="${me.army[k]}" data-i="mpi-send-${k}" value="${esc(F("mpi-send-" + k, me.army[k]))}"></label>`).join("") || "<p>No forces at home.</p>"}</div>
<label class="tf">Mission<select data-i="mpi-mission">${Object.entries(MISSIONS).map(([k, m]) => `<option value="${k}" ${F("mpi-mission", "raid") === k ? "selected" : ""}>${m.n}: ${m.t}</option>`).join("")}</select></label>
${F("mpi-mission", "raid") === "strike" ? `<label class="tf">Aim at<select data-i="mpi-aim">${Object.entries(TARGETS).map(([k, n]) => `<option value="${k}" ${F("mpi-aim", "power") === k ? "selected" : ""}>${n}</option>`).join("")}</select></label>` : ""}
<button class="btn red" data-a="mp-attack" ${others.length ? "" : "disabled"}>Send forces</button>
${st.moving.length ? `<h3>On the move</h3><ul class="mp-list">${st.moving.map((a) => {
      const mine = a.from === MP.me, other = pl(mine ? a.to : a.from);
      return `<li class="${mine ? "" : "bad"}">${mine ? a.ret ? "Coming home" : `To ${esc(other?.city || "?")}` : `<b>Incoming from ${esc(other?.city || "?")}</b>`}<small>${a.units ? Object.entries(a.units).filter(([, n]) => n > 0).map(([k, n]) => `${n} ${UNITS[k].n.toLowerCase()}`).join(", ") + " · " : ""}${fmtS(a.left)}</small><span class="mp-bar"><i style="width:${(1 - a.left / Math.max(1, a.total)) * 100}%"></i></span></li>`;
    }).join("")}</ul>` : ""}
${me.reports.length ? `<h3>Reports</h3><ul class="mp-rep">${me.reports.slice(0, 12).map((r) => `<li class="${r.k === "battle" ? r.win ? "good" : "bad" : ""}">${esc(r.text)}${r.invite ? ` <button class="btn" data-a="mp-accept" data-v="${r.invite}">Join</button>` : ""}</li>`).join("")}</ul>` : ""}`;
  },
  tech() {
    const me = MP.st.me, k2 = MP.st.room.mode === "long" ? MODES.long.tech : 1;
    const cur = me.cur && TECH[me.cur];
    const row = (k) => {
      const T = TECH[k], done = me.tech.includes(k), ok = T.req.every((r) => me.tech.includes(r)), part = me.partial?.[k] || 0;
      return `<div class="mp-tech ${done ? "done" : ok ? "" : "lock"}"><span><b>${T.n}</b>${T.tier === 3 ? ' <small class="mp-t3">prototype</small>' : ""}<small>${T.t}${!ok && !done ? ` Needs ${T.req.map((r) => TECH[r].n).join(" and ")}.` : ""}</small></span>${done ? "<b>Done</b>" : me.cur === k ? "<b>Researching</b>" : `<button class="btn" data-a="mp-research" data-v="${k}" ${ok ? "" : "disabled"}>${part ? `Go on (${Math.round(part / (T.cost * k2) * 100)}%)` : `${Math.round(T.cost * k2)} pts`}</button>`}</div>`;
    };
    return `<div class="mp-score"><span>Research <b>${me.rate}</b> points a second</span><span>Done <b>${me.tech.length}/${Object.keys(TECH).length}</b></span></div>
<p class="mp-note">Research labs, universities, high schools, data centres and an educated city all speed research up. Prototype projects need a test range to finish.</p>
${cur ? `<h3>Now: ${cur.n}</h3><span class="mp-bar big"><i style="width:${Math.min(100, me.prog / (cur.cost * k2) * 100)}%"></i></span><p>${fmt(me.prog)} of ${fmt(cur.cost * k2)} points${me.proto === me.cur ? ". <b>Waiting for a test range</b> to try the prototype." : ""}</p>` : "<p>Pick something to research.</p>"}
${Object.entries(BRANCH).map(([b, n]) => `<h3>${n}</h3>` + Object.keys(TECH).filter((k) => TECH[k].br === b).map(row).join("")).join("")}`;
  },
  ally() {
    const st = MP.st, me = st.me, A = st.ally, a = A && al(A.id);
    if (!A) {
      return `${st.invites.length ? `<h3>Invitations</h3>${st.invites.map((id) => `<div class="slot"><span><b>${esc(al(id)?.name)}</b></span><button class="btn" data-a="mp-accept" data-v="${id}">Join</button></div>`).join("")}` : ""}
<h3>Alliances</h3>${st.allies.length ? st.allies.map((x) => `<div class="slot"><span><i class="mp-sw" style="background:${x.color}"></i><b>${esc(x.name)} [${esc(x.tag)}]</b><small>${x.size}/${MODES[st.room.mode].ally} members · leader ${esc(nm(x.leader))}${x.wars.length ? " · at war with " + x.wars.map((w) => esc(al(w)?.name)).join(", ") : ""}</small></span><button class="btn" data-a="mp-apply" data-v="${x.id}" ${me.noJoin ? "disabled" : ""}>Ask to join</button></div>`).join("") : "<p>None yet.</p>"}
${me.noJoin ? `<p class="al">After your betrayal, no alliance will take you for ${fmtS(me.noJoin)}.</p>` : ""}
<h3>Found an alliance</h3><label class="tf">Name<input data-i="mpi-aname" maxlength="24" value="${esc(F("mpi-aname"))}"></label><label class="tf">Tag<input data-i="mpi-atag" maxlength="4" value="${esc(F("mpi-atag"))}" placeholder="3 or 4 letters"></label><button class="btn" data-a="mp-found">Found</button>
<p class="mp-note">Members cannot attack each other. The leader is elected; the council, treasurer and general help run things. Anyone may call a vote of no confidence, and anyone may leave: honestly, with notice, or by betrayal, at once and with a share of the treasury, for everyone to see.</p>`;
    }
    const myRole = a.leader === MP.me ? "leader" : A.roles[MP.me] || "member", lead = myRole === "leader";
    const mem = a.members.map((id) => {
      const p = pl(id), r = a.leader === id ? "leader" : A.roles[id] || "member";
      return `<li><i class="mp-sw" style="background:${a.color}"></i><div><b>${esc(p?.name)}</b> <small>${ROLE[r]} · ${esc(p?.city)} · score ${p?.score} · honour ${p?.rep}</small>${lead && id !== MP.me ? `<div class="mp-acts">${["council", "treasurer", "general"].map((q) => `<button class="btn" data-a="mp-role" data-v="${id}:${A.roles[id] === q ? "" : q}" aria-pressed="${A.roles[id] === q}">${ROLE[q]}</button>`).join("")}</div>` : ""}${(lead || myRole === "treasurer") && id !== MP.me ? `<div class="mp-acts"><button class="btn" data-a="mp-pay" data-v="${id}">Pay from treasury</button></div>` : ""}${id !== MP.me && id !== a.leader ? `<div class="mp-acts"><button class="btn red" data-a="mp-kick" data-v="${id}">Vote to expel</button></div>` : ""}</div></li>`;
    }).join("");
    const votes = A.votes.map((v) => {
      const t = pl(v.target)?.name || al(v.target)?.name || "";
      const q = { admit: `Let ${t} join?`, kick: `Expel ${t}?`, war: `Declare war on ${t}?`, peace: `Make peace with ${t}?`, noconf: `No confidence in ${t}?` }[v.kind];
      const mine = v.yes.includes(MP.me) ? "yes" : v.no.includes(MP.me) ? "no" : "";
      return `<div class="slot"><span><b>${esc(q)}</b><small>${v.yes.length} yes, ${v.no.length} no · ${fmtS(v.left)} left</small></span>${v.target === MP.me ? "<small>About you</small>" : `<button class="btn" data-a="mp-vote" data-v="${v.id}:1" aria-pressed="${mine === "yes"}">Yes</button><button class="btn red" data-a="mp-vote" data-v="${v.id}:0" aria-pressed="${mine === "no"}">No</button>`}</div>`;
    }).join("");
    const E = A.election;
    const elect = E ? `<h3>Election, ${fmtS(E.left)} left</h3>${Object.entries(E.cands).map(([id, vs]) => `<div class="slot"><span><b>${esc(nm(id))}</b><small>${vs.length} vote${vs.length === 1 ? "" : "s"}</small></span><button class="btn" data-a="mp-elect" data-v="${id}" aria-pressed="${vs.includes(MP.me)}">Vote</button></div>`).join("") || "<p>No candidates yet.</p>"}${E.cands[MP.me] ? "" : '<button class="btn" data-a="mp-stand">Stand for leader</button>'}` : "";
    const enemies = st.allies.filter((x) => x.id !== a.id);
    return `<div class="mp-score"><span><i class="mp-sw" style="background:${a.color}"></i><b>${esc(a.name)} [${esc(a.tag)}]</b></span><span>You: <b>${ROLE[myRole]}</b></span><span>Treasury <b>${money(A.bank)}</b></span>${A.term ? `<span>Next election in <b>${fmtS(A.term)}</b></span>` : ""}</div>
${me.leaving ? `<p class="al">You leave in ${fmtS(me.leaving)}.</p>` : ""}${elect}${votes ? `<h3>Votes</h3>${votes}` : ""}
<h3>Members</h3><ul class="mp-players">${mem}</ul>
<div class="mp-row"><input type="number" min="1" data-i="mpi-dep" value="${esc(F("mpi-dep", 5000))}"><button class="btn" data-a="mp-deposit">Pay into the treasury</button></div>
${a.leader && a.leader !== MP.me ? '<button class="btn red" data-a="mp-noconf">Call a vote of no confidence</button>' : ""}
${["leader", "council", "general"].includes(myRole) && enemies.length ? `<h3>War and peace</h3>${enemies.map((x) => `<div class="slot"><span><i class="mp-sw" style="background:${x.color}"></i><b>${esc(x.name)}</b><small>${a.wars.includes(x.id) ? "at war" : "at peace"}</small></span><button class="btn ${a.wars.includes(x.id) ? "" : "red"}" data-a="mp-${a.wars.includes(x.id) ? "allypeace" : "war"}" data-v="${x.id}">${a.wars.includes(x.id) ? "Vote for peace" : "Vote for war"}</button></div>`).join("")}` : ""}
${A.applicants.length ? `<p>Asking to join: ${A.applicants.map((id) => esc(nm(id))).join(", ")} (see Votes)</p>` : ""}
<h3>Alliance news</h3><ul class="mp-rep">${A.log.map((l) => `<li>${esc(l.text)}</li>`).join("") || "<li>Nothing yet.</li>"}</ul>
<h3>Leave</h3><div class="two"><button class="btn" data-a="mp-allyleave" ${me.leaving ? "disabled" : ""}>Give notice</button><button class="btn red" data-a="mp-betray">Betray</button></div>
<p class="mp-note">Giving notice keeps your honour. Betrayal is at once, takes a share of the treasury, costs 25 honour, and no one will ally with you for a while.</p>`;
  },
  trade() {
    const st = MP.st, stock = C2.eco?.stock || {};
    const rows = TRADE.map((g) => `<tr><td>${goodName(g)}</td><td>${money(st.market[g]).replace(".00", "")}</td><td>${fmt(Math.floor(stock[g] || 0))}</td><td><input type="number" min="1" data-i="mpi-q-${g}" value="${esc(F("mpi-q-" + g, 50))}"></td><td><button class="btn" data-a="mp-buy" data-v="${g}">Buy</button><button class="btn" data-a="mp-sell" data-v="${g}">Sell</button></td></tr>`).join("");
    const offers = st.offers.map((o) => {
      const inc = o.to === MP.me, other = nm(inc ? o.from : o.to);
      const what = (x) => [x.money ? money(x.money) : "", ...Object.entries(x.goods).map(([g, n]) => `${n} t ${goodName(g).toLowerCase()}`)].filter(Boolean).join(", ") || "nothing";
      const text = o.kind === "peace" ? `Peace treaty ${inc ? "from" : "to"} ${esc(other)}` : inc ? `${esc(other)} gives ${what(o.give)} for ${what(o.get)}` : `To ${esc(other)}: you give ${what(o.give)} for ${what(o.get)}`;
      return `<div class="slot"><span><b>${text}</b><small>${o.note ? esc(o.note) + " · " : ""}${fmtS(o.left)} left</small></span>${inc ? `<button class="btn" data-a="mp-answer" data-v="${o.id}:1">Accept</button><button class="btn red" data-a="mp-answer" data-v="${o.id}:0">Decline</button>` : `<button class="btn" data-a="mp-answer" data-v="${o.id}:0">Withdraw</button>`}</div>`;
    }).join("");
    const to = F("mpi-oto");
    const gsel = (k) => `<select data-i="${k}"><option value="">no goods</option>${TRADE.map((g) => `<option value="${g}" ${F(k) === g ? "selected" : ""}>${goodName(g)}</option>`).join("")}</select>`;
    return `${offers ? `<h3>Offers</h3>${offers}` : ""}<h3>Region market</h3><p class="mp-note">Prices move with what everyone sells and buys. Goods go to and from your city's own stock, up to what it can store.</p><table class="mp-tab"><tr><th>Good</th><th>Price</th><th>You have</th><th>Amount</th><th></th></tr>${rows}</table>
<h3>Offer a trade or gift</h3><label class="tf">To<select data-i="mpi-oto"><option value="">Choose a player</option>${st.players.filter((p) => p.id !== MP.me).map((p) => `<option value="${p.id}" ${to === p.id ? "selected" : ""}>${esc(p.name)} (${esc(p.city)})</option>`).join("")}</select></label>
<div class="mp-off"><b>You give</b><input type="number" min="0" data-i="mpi-gm" value="${esc(F("mpi-gm", 0))}" placeholder="money">${gsel("mpi-gg")}<input type="number" min="0" data-i="mpi-gq" value="${esc(F("mpi-gq", 0))}" placeholder="tonnes"></div>
<div class="mp-off"><b>You get</b><input type="number" min="0" data-i="mpi-wm" value="${esc(F("mpi-wm", 0))}" placeholder="money">${gsel("mpi-wg")}<input type="number" min="0" data-i="mpi-wq" value="${esc(F("mpi-wq", 0))}" placeholder="tonnes"></div>
<label class="tf">Note<input data-i="mpi-onote" maxlength="120" value="${esc(F("mpi-onote"))}"></label><button class="btn" data-a="mp-offer">Send offer</button>`;
  },
  news() {
    const st = MP.st, ch = F("mpi-ch", "all");
    const chat = st.chat.filter((c) => ch === "all" ? c.ch === "all" : ch === "ally" ? c.ch === "ally" : c.ch === ch || c.from === ch && c.ch === MP.me);
    return `<h3>Chat</h3><div class="mp-row"><select data-i="mpi-ch"><option value="all" ${ch === "all" ? "selected" : ""}>Everyone</option>${st.ally ? `<option value="ally" ${ch === "ally" ? "selected" : ""}>Alliance</option>` : ""}${st.players.filter((p) => p.id !== MP.me).map((p) => `<option value="${p.id}" ${ch === p.id ? "selected" : ""}>${esc(p.name)} (private)</option>`).join("")}</select></div>
<div class="mp-chat" id="mp-chatlog">${chat.map((c) => `<p class="${c.from === MP.me ? "me" : ""}"><b>${esc(c.name)}</b> ${esc(c.text)}</p>`).join("") || "<p><small>No messages yet.</small></p>"}</div>
<div class="mp-row"><input data-i="mpi-msg" maxlength="240" value="${esc(F("mpi-msg"))}" placeholder="Say something" id="mp-msg"><button class="btn" data-a="mp-say">Send</button></div>
<h3>World news</h3><ul class="mp-news">${[...st.news].reverse().map((n) => `<li class="k-${n.kind}">${esc(n.text)}</li>`).join("")}</ul>`;
  }
};

function spyBox(id) {
  const p = pl(id), me = MP.st.me;
  if (!p) return "";
  return `<div class="mp-spy"><h3>Spies in ${esc(p.city)}</h3>${me.spy ? `<p>Your spies are ready in ${fmtS(me.spy)}.</p>` : ""}${Object.entries(SPY).map(([k, s]) => {
    const lock = s.tech && !me.tech.includes(s.tech);
    return `<div class="slot"><span><b>${s.n}</b><small>${s.t} ${money(s.cost)}.${lock ? ` Needs ${TECH[s.tech].n}.` : ""}</small></span><button class="btn" data-a="mp-spy" data-v="${id}:${k}" ${lock || me.spy ? "disabled" : ""}>Send</button></div>`;
  }).join("")}<button class="btn" data-a="mp-spyto" data-v="">Close</button></div>`;
}

const baseName = (k) => ({ barracks: "barracks", airbase: "air base", navalbase: "naval base" })[k] || k;
function summaryBases() {
  const n = {};
  for (const b of C2.b.values()) if (b.s) n[b.s] = (n[b.s] || 0) + 1;
  return n;
}
function canInvite() {
  const A = MP.st.ally, a = A && al(A.id);
  return a && (a.leader === MP.me || A.roles[MP.me] === "council");
}

// the region: islands round a sea, one for each player
function map() {
  const cv = $("#mp-map");
  if (!cv) return;
  const g = cv.getContext("2d"), W2 = cv.width, H2 = cv.height, st = MP.st, s = 18, cx = W2 / 2, cy = H2 / 2;
  const P = (p) => {
    const q = slot(p.slot);
    return [cx + q.x * s, cy + q.y * s * 0.92];
  };
  const sea = g.createRadialGradient(cx, cy, 20, cx, cy, W2 * 0.7);
  sea.addColorStop(0, "#3d7fb2");
  sea.addColorStop(1, "#1f4f7a");
  g.fillStyle = sea;
  g.fillRect(0, 0, W2, H2);
  g.strokeStyle = "rgba(255,255,255,.06)";
  for (let i = 0; i < W2; i += 32) {
    g.beginPath();
    g.moveTo(i, 0);
    g.lineTo(i, H2);
    g.stroke();
  }
  for (const a of st.moving) {
    const f = pl(a.from), t = pl(a.to);
    if (!f || !t) continue;
    const [x0, y0] = P(a.ret ? t : f), [x1, y1] = P(a.ret ? f : t), k = 1 - a.left / Math.max(1, a.total);
    g.setLineDash([6, 5]);
    g.strokeStyle = a.from === MP.me ? "#ffe066" : "#ff5a4a";
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(x0, y0);
    g.lineTo(x1, y1);
    g.stroke();
    g.setLineDash([]);
    g.fillStyle = g.strokeStyle;
    g.beginPath();
    g.arc(x0 + (x1 - x0) * k, y0 + (y1 - y0) * k, 5, 0, 7);
    g.fill();
  }
  for (const p of st.players) {
    const [x, y] = P(p), r = 9 + Math.min(16, Math.sqrt(p.pop) / 14), a = al(p.ally);
    g.fillStyle = "#d9cfa5";
    g.beginPath();
    g.ellipse(x, y, r + 5, (r + 5) * 0.8, 0.3, 0, 7);
    g.fill();
    g.fillStyle = "#6f9a4c";
    g.beginPath();
    g.ellipse(x, y, r + 2, (r + 2) * 0.78, 0.3, 0, 7);
    g.fill();
    g.fillStyle = a?.color || "#eef0ee";
    g.beginPath();
    g.arc(x, y, Math.max(4, r * 0.45), 0, 7);
    g.fill();
    if (p.id === MP.me) {
      g.strokeStyle = "#fff";
      g.lineWidth = 3;
      g.beginPath();
      g.arc(x, y, r + 8, 0, 7);
      g.stroke();
    }
    if (p.shield) {
      g.strokeStyle = "rgba(160,220,255,.8)";
      g.lineWidth = 2;
      g.beginPath();
      g.arc(x, y, r + 12, 0, 7);
      g.stroke();
    }
    g.font = "600 13px system-ui, sans-serif";
    g.textAlign = "center";
    g.fillStyle = "#fff";
    g.shadowColor = "rgba(0,0,0,.6)";
    g.shadowBlur = 4;
    g.fillText(p.city + (a ? ` [${a.tag}]` : ""), x, y + r + 22);
    g.font = "12px system-ui, sans-serif";
    g.fillText(`${p.name} · ${fmt(p.pop)}`, x, y + r + 37);
    g.shadowBlur = 0;
    if (!p.online) {
      g.fillStyle = "rgba(0,0,0,.35)";
      g.beginPath();
      g.arc(x, y, r + 5, 0, 7);
      g.fill();
    }
  }
}

// ---------- buttons ----------
MPH.act = (a, v, el) => {
  const num = (k, d = 0) => Math.max(0, Math.floor(+F(k, d) || 0));
  if (a === "mp") return openPanel();
  if (a === "mp-title") return openTitle();
  if (a === "mp-back") return closeTitle();
  if (a === "mp-connect") {
    const url = F("mpi-url", MP.url || defaultUrl());
    if (!url) return toast("Type the server's address first.", "bad", "mp");
    return connect(url, F("mpi-name", MP.name) || "Mayor");
  }
  if (a === "mp-rooms") return send({ t: "rooms" });
  if (a === "mp-opt") {
    MP.form[el.dataset.g] = v;
    return draw(true);
  }
  if (a === "mp-create") return send({ t: "create", mode: F("mode", "burst"), minutes: num("mpi-min", 15), max: num("mpi-max", 8) });
  if (a === "mp-join") return send({ t: "join", room: v });
  if (a === "mp-start") return send({ t: "start" });
  if (a === "mp-restart") return send({ t: "restart" });
  if (a === "mp-leave") {
    if (MP.st?.room.phase === "play" && MP.st.room.mode === "burst" && !window.confirm("Leave the match? You cannot come back to it.")) return;
    leaveRoom();
    closeSheets();
    return;
  }
  if (a === "mp-tab") {
    MP.tab = v;
    return draw(true);
  }
  if (a === "mp-visit") return visit(v);
  if (a === "mp-home") return returnHome();
  if (a === "mp-drive") return drive2();
  if (a === "mp-target") {
    MP.form["mpi-target"] = v;
    MP.tab = "army";
    return draw(true);
  }
  if (a === "mp-spyto") {
    MP.form.spyfor = v;
    return draw(true);
  }
  if (a === "mp-spy") {
    const [id, k] = v.split(":");
    return send({ t: "spy", target: id, mission: k });
  }
  if (a === "mp-tradeto") {
    MP.form["mpi-oto"] = v;
    MP.tab = "trade";
    return draw(true);
  }
  if (a === "mp-peace") return send({ t: "diplo", op: "peace", to: v });
  if (a === "mp-invite") return send({ t: "ally", op: "invite", to: v });
  if (a === "mp-dm") {
    MP.form["mpi-ch"] = v;
    MP.tab = "news";
    return draw(true);
  }
  if (a === "mp-train") return send({ t: "recruit", unit: v, n: num("mpi-n-" + v, 5) });
  if (a === "mp-attack") {
    const target = F("mpi-target");
    if (!target) return toast("Choose a city to attack.", "bad", "mp");
    const units = {};
    for (const k in UNITS) if (MP.st.me.army[k] > 0) units[k] = Math.min(MP.st.me.army[k], num("mpi-send-" + k, MP.st.me.army[k]));
    return send({ t: "attack", target, units, mission: F("mpi-mission", "raid"), aim: F("mpi-aim", "power") });
  }
  if (a === "mp-research") return send({ t: "research", tech: v });
  if (a === "mp-found") return send({ t: "ally", op: "create", name: F("mpi-aname"), tag: F("mpi-atag") });
  if (a === "mp-apply") return send({ t: "ally", op: "apply", ally: v });
  if (a === "mp-accept") return send({ t: "ally", op: "accept", ally: v });
  if (a === "mp-role") {
    const [id, r] = v.split(":");
    return send({ t: "ally", op: "role", to: id, role: r || null });
  }
  if (a === "mp-pay") {
    const n = window.prompt("How much from the treasury?", "5000");
    if (n) send({ t: "ally", op: "pay", to: v, amount: +n });
    return;
  }
  if (a === "mp-kick") return send({ t: "ally", op: "kick", target: v });
  if (a === "mp-vote") {
    const [id, y] = v.split(":");
    return send({ t: "ally", op: "vote", vote: id, yes: y === "1" });
  }
  if (a === "mp-elect") return send({ t: "ally", op: "elect", cand: v });
  if (a === "mp-stand") return send({ t: "ally", op: "stand" });
  if (a === "mp-deposit") return send({ t: "ally", op: "deposit", amount: num("mpi-dep", 5000) });
  if (a === "mp-noconf") return send({ t: "ally", op: "noconf" });
  if (a === "mp-war") return send({ t: "ally", op: "war", target: v });
  if (a === "mp-allypeace") return send({ t: "ally", op: "peace", target: v });
  if (a === "mp-allyleave") return window.confirm("Give notice? You stay a member until the notice runs out.") && send({ t: "ally", op: "leave" });
  if (a === "mp-betray") return window.confirm("Betray your alliance? Everyone will know.") && send({ t: "ally", op: "betray" });
  if (a === "mp-buy" || a === "mp-sell") return send({ t: "market", op: a === "mp-buy" ? "buy" : "sell", g: v, qty: num("mpi-q-" + v, 50) });
  if (a === "mp-offer") {
    const to = F("mpi-oto");
    if (!to) return toast("Choose who the offer is for.", "bad", "mp");
    const part = (m, g, q) => ({ money: num(m), goods: F(g) && num(q) ? { [F(g)]: num(q) } : {} });
    return send({ t: "offer", to, give: part("mpi-gm", "mpi-gg", "mpi-gq"), get: part("mpi-wm", "mpi-wg", "mpi-wq"), note: F("mpi-onote") });
  }
  if (a === "mp-answer") {
    const [id, y] = v.split(":");
    return send({ t: "answer", id, yes: y === "1" });
  }
  if (a === "mp-say") {
    const text = F("mpi-msg").trim();
    if (!text) return;
    send({ t: "chat", ch: F("mpi-ch", "all"), text });
    MP.form["mpi-msg"] = "";
    const e = $("#mp-msg");
    if (e) e.value = "";
    return;
  }
};
MPH.input = (k, el) => {
  MP.form[k] = el.type === "checkbox" ? el.checked : el.value;
  // a few choices change what the panel shows
  if (k === "mpi-mission" || k === "mpi-ch" || k === "mpi-min" || k === "mpi-max") {
    el.blur();
    draw(true);
  }
};
MPH.refresh = () => draw();
// Enter sends a chat message
document.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && e.target?.id === "mp-msg") {
    MP.form["mpi-msg"] = e.target.value;
    MPH.act("mp-say");
    e.preventDefault();
  }
});
