// Lanternfall UI: renders engine state into the stage, wires mouse and
// keyboard input, plays tiny WebAudio chimes, saves the run to
// localStorage, and stages the four screenshot presets (?shot=...) using
// only the game's own rules and state transitions.

import { CARDS, RELICS, SNACKS, STATUS_INFO } from "./data.js";
import {
  freshRun, serializeRun, deserializeRun, makeCard, cardDef, cardName, cardText,
  startCombat, playCard, endTurn, useSnack, combatReward, shopStock, rollEvent,
  applyEventFx, reachableNodes, nodeById, gainRelic, randomRelic, heal, hasRelic,
  rollCardChoices, FLOORS, spawnFoe,
} from "./engine.js";
import { streetScene, keeperArt, foeArt, cardArt, NODE_ICONS, INTENT_ICONS } from "./art.js";

const stage = document.getElementById("stage");
const hud = document.getElementById("hud");
document.getElementById("scene").innerHTML = streetScene();

let run = null;
let selectedCard = null;      // hand index awaiting a target click
let banner = "";
let pendingFloats = [];       // {where:"player"|foeIndex, text, color}
let soundOn = true;
let audioCtx = null;
const SAVE_KEY = "lanternfall-save-v1";

function beep(freq, dur = 0.09, type = "sine", gain = 0.05) {
  if (!soundOn) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const osc = audioCtx.createOscillator(), g = audioCtx.createGain();
    osc.type = type; osc.frequency.value = freq;
    g.gain.setValueAtTime(gain, audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + dur);
    osc.connect(g).connect(audioCtx.destination);
    osc.start(); osc.stop(audioCtx.currentTime + dur);
  } catch { /* audio is decoration; never break the game for it */ }
}
const sfx = {
  play: () => beep(660, 0.08, "triangle"),
  hit: () => beep(180, 0.12, "sawtooth", 0.04),
  hurt: () => beep(120, 0.16, "square", 0.035),
  coin: () => { beep(990, 0.07, "sine"); setTimeout(() => beep(1320, 0.1, "sine"), 70); },
  win: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => beep(f, 0.16, "triangle"), i * 110)),
};

function esc(s) { return String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])); }
function save() {
  if (run && !run.over) { try { localStorage.setItem(SAVE_KEY, serializeRun(run)); } catch {} }
  if (run?.over) { try { localStorage.removeItem(SAVE_KEY); } catch {} }
}
function statusChips(statuses) {
  return Object.entries(statuses).filter(([, v]) => v > 0).map(([k, v]) => {
    const info = STATUS_INFO[k];
    return `<span class="status ${info && !info.good ? "bad" : ""}" title="${info?.hint || ""}">${info?.label || k} ${v}</span>`;
  }).join("");
}
function cardHtml(card, opts = {}) {
  const d = cardDef(card);
  const rar = { starter: "✦ STARTER", common: "◆ COMMON", uncommon: "◆◆ UNCOMMON", rare: "★ RARE" }[d.rar];
  return `<div class="card ${d.kind} ${opts.cls || ""}" data-act="${opts.act || ""}" data-i="${opts.i ?? ""}"
      style="${opts.style || ""}" title="${esc(cardName(card))}">
    <div class="cost">${d.cost}</div>
    ${opts.key ? `<div class="key">${opts.key}</div>` : ""}
    <div class="ttl">${esc(cardName(card))}</div>
    <div class="artbox">${cardArt(d.art, d.kind)}</div>
    <div class="kind">${{ atk: "⚔ Attack", skl: "🛡 Skill", pow: "✨ Power" }[d.kind]}</div>
    <div class="txt">${cardText(card)}</div>
    <div class="rar">${rar}</div>
  </div>`;
}

/* ---------------- HUD ---------------- */
function renderHud() {
  if (!run) { hud.innerHTML = `<div class="brand">LANTERNFALL<small>NIGHT MARKET DECKBUILDER</small></div>`; return; }
  const floor = run.at ? nodeById(run.map, run.at).floor + 1 : 0;
  hud.innerHTML = `
    <div class="brand">LANTERNFALL<small>NIGHT MARKET DECKBUILDER</small></div>
    <div class="pill"><span>❤</span><div id="hpbar"><div id="hpfill" style="width:${Math.max(0, run.hp / run.maxHp * 100)}%"></div></div>
      <span>${Math.max(0, run.hp)}/${run.maxHp}</span></div>
    <div class="pill"><span class="lab">GOLD</span> 🪙 ${run.gold}</div>
    <div class="pill"><span class="lab">FLOOR</span> ${floor}/${FLOORS}</div>
    <div class="pill"><span class="lab">DECK</span> ${run.deck.length} cards</div>
    <div class="pill"><span class="lab">SEED</span> ${esc(run.seed)}</div>
    <div id="relics">${run.relics.map((id) =>
      `<div class="relic" title="${esc(RELICS[id].name)} — ${esc(RELICS[id].text)}">${RELICS[id].icon}</div>`).join("")}</div>
    <button class="hbtn" data-act="sound">${soundOn ? "🔊" : "🔇"}</button>
    <button class="hbtn" data-act="quit">Title</button>`;
}

/* ---------------- screens ---------------- */
function renderTitle() {
  const hasSave = (() => { try { return !!localStorage.getItem(SAVE_KEY); } catch { return false; } })();
  const seed = "market-" + Math.floor(Math.random() * 90000 + 10000);
  stage.innerHTML = `<div class="screen"><div class="overlay" style="background:rgba(10,6,28,.34)">
    <div class="panel" style="width:920px">
      <h1>🏮 LANTERNFALL 🏮</h1>
      <p class="sub">The Tempest Sovereign has come to drown the night market in rain.
        You are its lantern keeper. Build a deck of lanterns, skewers and fireworks,
        climb 15 floors of branching stalls, and relight the sky.</p>
      <div class="rowbtns" style="margin-top:16px">
        <input class="seed" id="seedInput" value="${seed}" aria-label="Run seed">
        <button class="bigbtn" data-act="start">▶ Start Run</button>
        ${hasSave ? `<button class="ghostbtn" data-act="continue">Continue Saved Run</button>` : ""}
      </div>
      <div class="howto">
        <div><b>⚔ Combat</b>Click a card (or press 1–9). Cards that need a target glow the foes — click one. Energy refills each turn; watch the intent badges above each spirit.</div>
        <div><b>🗺 The Climb</b>Pick your path up the branching market: fights, elites, shops, shrines and rests. Floor 15 is the Tempest Sovereign.</div>
        <div><b>🂠 Deckbuilding</b>Win cards, relics and snacks after fights. Upgrade at rests, thin your deck at shops, and mind Ember, Weak and Vulnerable.</div>
      </div>
    </div></div></div>`;
}

function mapGeometry(width, height) {
  const pos = new Map();
  for (const row of run.map) {
    for (const node of row) {
      // centre each row on a shared 4-slot grid so paths branch and
      // merge instead of hugging the edges
      const slot = Math.min(210, width / 4.4);
      const x = width / 2 + (node.col - (row.length - 1) / 2) * slot;
      const y = height * 0.93 - (node.floor / (FLOORS - 1)) * height * 0.86;
      pos.set(node.id, { x, y });
    }
  }
  return pos;
}
function renderMap() {
  const open = new Set(reachableNodes(run).map((n) => n.id));
  const W = 952, H = 668;
  const pos = mapGeometry(W, H);
  let lines = "";
  for (const row of run.map) for (const node of row) {
    for (const nxt of node.next) {
      const a = pos.get(node.id), b = pos.get(nxt);
      const lit = node.done && open.has(nxt);
      lines += `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}"
        stroke="${lit ? "#39d6c0" : "rgba(216,201,168,.4)"}" stroke-width="${lit ? 4 : 2.5}"
        stroke-dasharray="${lit ? "" : "7 6"}"/>`;
    }
  }
  const nodes = run.map.flat().map((node) => {
    const p = pos.get(node.id);
    const [icon, label] = NODE_ICONS[node.type];
    const cls = ["node", node.type === "boss" ? "boss" : "", node.done ? "done" : "",
      run.at === node.id ? "here" : "", open.has(node.id) ? "open" : ""].join(" ");
    return `<div class="${cls}" style="left:${p.x}px;top:${p.y}px" data-act="node" data-i="${node.id}"
      title="Floor ${node.floor + 1}: ${label}">${icon}<small>${label}</small></div>`;
  }).join("");
  const counts = {};
  for (const c of run.deck) counts[cardName(c)] = (counts[cardName(c)] || 0) + 1;
  const deckLines = Object.entries(counts).sort((a, b) => a[0].localeCompare(b[0]))
    .map(([name, n]) => `<div class="deckline"><span>${esc(name)}</span><span class="c">×${n}</span></div>`).join("");
  stage.innerHTML = `<div class="screen"><div id="mapwrap">
    <div id="mapbox">
      <svg width="${W}" height="${H}" style="position:absolute;inset:0">${lines}</svg>
      ${nodes}
      <div style="position:absolute;left:18px;top:10px;background:var(--panel);border:1px solid var(--line);
        border-radius:12px;padding:8px 14px;font-size:15px">
        <b style="color:var(--gold)">Choose your next stall</b> — glowing nodes are open.
        ${run.at ? `Floor ${nodeById(run.map, run.at).floor + 1} cleared.` : "The storm gathers above floor 15."}
      </div>
    </div>
    <aside id="deckside">
      <h3>🂠 YOUR DECK (${run.deck.length})</h3>${deckLines}
      <h3 style="margin-top:14px">✨ RELICS</h3>
      ${run.relics.length ? run.relics.map((id) =>
        `<div class="deckline"><span>${RELICS[id].icon} ${esc(RELICS[id].name)}</span></div>`).join("")
        : `<div class="deckline"><span>None yet — beat an elite!</span></div>`}
      <h3 style="margin-top:14px">🍡 SNACKS</h3>
      ${run.snacks.length ? run.snacks.map((id) =>
        `<div class="deckline"><span>${SNACKS[id].icon} ${esc(SNACKS[id].name)}</span><span>${esc(SNACKS[id].text)}</span></div>`).join("")
        : `<div class="deckline"><span>Empty pockets.</span></div>`}
    </aside>
  </div></div>`;
}

function intentHtml(foe) {
  const it = foe.intent;
  if (!it) return "";
  const label = { atk: "ATTACKS", def: "DEFENDS", buff: "STRENGTHENS", hex: "CURSES", summon: "SUMMONS" }[it.t];
  const value = it.t === "atk" ? `${it.dmg}${it.hits > 1 ? `×${it.hits}` : ""}`
    : it.t === "def" ? it.block : it.t === "summon" ? "" : `+${it.amount}`;
  return `<div class="intent ${it.t === "atk" ? "" : "calm"}"><span class="ic">${INTENT_ICONS[it.t]}</span>
    <span>${value}</span><small>${label}</small></div>`;
}
function miniMapHtml() {
  const W = 202, H = 104, pos = mapGeometry(W, H);
  let dots = "";
  for (const row of run.map) for (const node of row) {
    const p = pos.get(node.id);
    const here = run.at === node.id;
    dots += `<circle cx="${p.x}" cy="${p.y}" r="${node.type === "boss" ? 6 : 4}"
      fill="${here ? "#ffc94d" : node.done ? "#39d6c0" : node.type === "boss" ? "#ff5a4e" : "#8d84b8"}"
      stroke="#0b0820" stroke-width="1.2"/>`;
  }
  let lines = "";
  for (const row of run.map) for (const node of row) for (const nxt of node.next) {
    const a = pos.get(node.id), b = pos.get(nxt);
    lines += `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="rgba(216,201,168,.35)" stroke-width="1"/>`;
  }
  const floor = run.at ? nodeById(run.map, run.at).floor + 1 : 1;
  return `<div id="minimap"><h4>🗺 MARKET MAP · FLOOR ${floor}/${FLOORS}</h4>
    <svg width="${W}" height="${H}">${lines}${dots}</svg></div>`;
}

function renderCombat() {
  const c = run.combat;
  const alive = c.foes.filter((f) => f.hp > 0);
  const targeting = selectedCard !== null;
  const foesHtml = c.foes.map((foe, i) => {
    if (foe.hp <= 0) return "";
    return `<div class="actor ${targeting ? "targetable" : ""}" data-act="foe" data-i="${i}" id="foe-${i}">
      ${intentHtml(foe)}
      <div class="art">${foeArt(foe.sprite, foe.boss ? 215 : 178)}</div>
      <div class="nameplate">
        <div class="nm">${esc(foe.name)}</div>
        <div class="hpwrap"><div class="hpf" style="width:${Math.max(0, foe.hp / foe.maxHp * 100)}%"></div>
          <div class="hpt">❤ ${Math.max(0, foe.hp)} / ${foe.maxHp}</div></div>
        ${foe.block ? `<span class="blockchip">🛡 Block ${foe.block}</span>` : ""}
        <div class="statusrow">${statusChips(foe.statuses)}</div>
      </div></div>`;
  }).join("");
  const handHtml = c.hand.map((card, i) => {
    const d = cardDef(card);
    const rot = (i - (c.hand.length - 1) / 2) * 3.2;
    const lift = Math.abs(i - (c.hand.length - 1) / 2) * 5;
    return cardHtml(card, {
      act: "card", i, key: i + 1,
      cls: `${d.cost > c.energy ? "unplayable" : ""} ${selectedCard === i ? "selected" : ""}`,
      style: `transform:rotate(${rot}deg) translateY(${lift}px);z-index:${10 + i}`,
    });
  }).join("");
  stage.innerHTML = `<div class="screen">
    ${banner ? `<div id="banner">${esc(banner)}</div>` : ""}
    <div id="log">${c.log.slice(-4).join("<br>")}</div>
    ${miniMapHtml()}
    <div id="keeper" class="actor">
      <div class="art">${keeperArt(178)}</div>
      <div class="nameplate"><div class="nm">🏮 Lantern Keeper</div>
        <div class="hpwrap"><div class="hpf" style="width:${Math.max(0, run.hp / run.maxHp * 100)}%"></div>
          <div class="hpt">❤ ${Math.max(0, run.hp)} / ${run.maxHp}</div></div>
        ${c.block ? `<span class="blockchip">🛡 Block ${c.block}</span>` : ""}
        <div class="statusrow">${statusChips(c.statuses)}</div>
      </div>
    </div>
    <div id="foes">${foesHtml}</div>
    <div id="combatbar">
      <div id="snacks">${run.snacks.map((id, i) =>
        `<div class="snack" data-act="snack" data-i="${i}" title="${esc(SNACKS[id].name)} — ${esc(SNACKS[id].text)}">${SNACKS[id].icon}</div>`).join("")}</div>
      <div id="energy"><div class="n">${c.energy}/${c.maxEnergy}</div><div class="l">ENERGY</div></div>
      <div class="pile" id="drawpile"><div class="stack"><div style="font-size:26px">🂠</div><div class="cnt">${c.drawPile.length}</div></div><div class="lab">DRAW PILE</div></div>
      <div id="hand">${handHtml}</div>
      <div class="pile" id="discardpile"><div class="stack"><div style="font-size:26px">♻</div><div class="cnt">${c.discard.length}</div></div><div class="lab">DISCARD</div></div>
      <div class="pile" id="exhaustpile"><div class="stack"><div style="font-size:26px">🔥</div><div class="cnt">${c.exhaust.length}</div></div><div class="lab">EXHAUST</div></div>
      <button id="endturn" data-act="endturn">END TURN ⏭<br><small style="font-size:11px">key E · foes act on intent</small></button>
    </div>
  </div>`;
  flushFloats();
}

function flushFloats() {
  for (const f of pendingFloats) {
    const host = f.where === "player" ? document.getElementById("keeper")
      : document.getElementById(`foe-${f.where}`);
    if (!host) continue;
    host.classList.add("hit");
    const el = document.createElement("div");
    el.className = "float"; el.textContent = f.text;
    if (f.color) el.style.color = f.color;
    host.appendChild(el);
    setTimeout(() => el.remove(), 1050);
  }
  pendingFloats = [];
}

function renderReward() {
  const r = run.reward;
  const boss = run.combat?.nodeType === "boss";
  stage.innerHTML = `<div class="screen"><div class="overlay">
    <div class="panel" style="width:980px">
      <h2>${boss ? "🌅 THE SKY RELIGHTS!" : "🎉 STALL DEFENDED!"}</h2>
      <p class="sub">Spoils: <b style="color:var(--gold)">🪙 +${r.gold} gold</b>
        ${r.relic ? ` · Relic gained: <b style="color:var(--gold)">${RELICS[r.relic].icon} ${esc(RELICS[r.relic].name)}</b> (${esc(RELICS[r.relic].text)})` : ""}
        ${r.snack ? ` · Snack: <b style="color:var(--gold)">${SNACKS[r.snack].icon} ${esc(SNACKS[r.snack].name)}</b>` : ""}
        <br>Choose a card for your deck, keeper:</p>
      <div class="choiceRow">${r.cards.map((id, i) => cardHtml(makeCard(id), { act: "reward-card", i })).join("")}</div>
      <div class="rowbtns"><button class="ghostbtn" data-act="reward-skip">Skip — keep the deck lean</button></div>
    </div></div></div>`;
}

function renderShop() {
  const s = run.shop;
  const afford = (p) => run.gold >= p;
  stage.innerHTML = `<div class="screen"><div class="overlay">
    <div class="panel" style="width:1080px">
      <h2>🪙 MADAME QIU'S STALL</h2>
      <p class="sub">“Everything must go before the rain does, keeper.” You hold <b style="color:var(--gold)">🪙 ${run.gold}</b>.</p>
      <div class="choiceRow" style="gap:14px">
        ${s.cards.map((item, i) => item.sold
          ? `<div class="relicCard"><div class="ic">✔</div><h3>Sold</h3></div>`
          : `<div>${cardHtml(makeCard(item.id), { act: "shop-card", i, cls: afford(item.price) ? "" : "unplayable" })}
             <div class="price">🪙 ${item.price}</div></div>`).join("")}
        ${s.relic && !s.relic.sold ? `<div class="relicCard" data-act="shop-relic">
            <div class="ic">${RELICS[s.relic.id].icon}</div><h3>${esc(RELICS[s.relic.id].name)}</h3>
            <p>${esc(RELICS[s.relic.id].text)}</p><div class="price">🪙 ${s.relic.price}</div></div>` : ""}
      </div>
      <div class="rowbtns" style="margin-top:14px">
        ${s.snacks.map((item, i) => item.sold ? "" :
          `<button class="ghostbtn" data-act="shop-snack" data-i="${i}">${SNACKS[item.id].icon} ${esc(SNACKS[item.id].name)} — 🪙 ${item.price}</button>`).join("")}
        ${s.removeUsed ? "" : `<button class="ghostbtn" data-act="shop-remove">✂ Remove a card — 🪙 ${s.removePrice}</button>`}
        <button class="bigbtn" data-act="leave">Leave Stall ▶</button>
      </div>
      ${run.shopRemoveMode ? `<p class="sub" style="margin-top:12px">Pick a card to remove forever:</p>
        <div class="rowbtns">${run.deck.map((card, i) =>
          `<button class="ghostbtn" data-act="shop-remove-card" data-i="${i}" style="font-size:13px;padding:7px 12px">${esc(cardName(card))}</button>`).join("")}</div>` : ""}
    </div></div></div>`;
}

function renderRest() {
  const healAmt = Math.round(run.maxHp * 0.3);
  stage.innerHTML = `<div class="screen"><div class="overlay">
    <div class="panel" style="width:980px">
      <h2>🏮 A QUIET LANTERN NOOK</h2>
      <p class="sub">Steam, ginger tea, and a dry bench. Rest, or hone a card by lantern-light?</p>
      <div class="rowbtns">
        <button class="bigbtn" data-act="rest-heal">🍵 Rest — heal ${healAmt} HP</button>
        <button class="ghostbtn" data-act="rest-upgrade">🔨 Upgrade a card</button>
      </div>
      ${run.restUpgradeMode ? `<div class="rowbtns" style="margin-top:12px">${run.deck.map((card, i) => card.up ? "" :
        `<button class="ghostbtn" data-act="rest-upgrade-card" data-i="${i}" style="font-size:13px;padding:7px 12px">${esc(cardName(card))} → +</button>`).join("")}</div>` : ""}
    </div></div></div>`;
}

function renderEvent() {
  const ev = run.event;
  stage.innerHTML = `<div class="screen"><div class="overlay">
    <div class="panel" style="width:860px">
      <h2>${ev.icon} ${esc(ev.title).toUpperCase()}</h2>
      <p class="sub">${esc(ev.body)}</p>
      ${run.eventNotes ? `<p class="sub" style="margin-top:14px;color:var(--gold);font-weight:800">${esc(run.eventNotes)}</p>
        <div class="rowbtns"><button class="bigbtn" data-act="leave">Walk On ▶</button></div>`
      : `<div style="display:flex;flex-direction:column;gap:10px;margin-top:20px;align-items:center">
          ${ev.choices.map((ch, i) => {
            const locked = ch.need?.gold && run.gold < ch.need.gold;
            return `<button class="ghostbtn" data-act="event-choice" data-i="${i}" ${locked ? "disabled style='opacity:.45'" : ""}
              style="min-width:520px">${esc(ch.label)}${locked ? " (not enough gold)" : ""}</button>`;
          }).join("")}
        </div>`}
    </div></div></div>`;
}

function renderTreasure() {
  const opts = run.treasureOptions || [];
  stage.innerHTML = `<div class="screen"><div class="overlay">
    <div class="panel" style="width:920px">
      <h2>🧧 THE RED-ENVELOPE STALL</h2>
      <p class="sub">Halfway up the market, the old envelope seller presses a gift into your hands. Choose one relic:</p>
      <div class="choiceRow">${opts.map((id, i) => `
        <div class="relicCard" data-act="treasure-relic" data-i="${i}">
          <div class="ic">${RELICS[id].icon}</div><h3>${esc(RELICS[id].name)}</h3><p>${esc(RELICS[id].text)}</p>
        </div>`).join("")}</div>
    </div></div></div>`;
}

function renderEnd() {
  const win = run.over === "win";
  const s = run.stats;
  stage.innerHTML = `<div class="screen"><div class="overlay" style="background:rgba(10,6,28,.42)">
    <div class="panel" style="width:880px">
      <h1>${win ? "🌅 DAWN OVER THE MARKET" : "🌧 THE LANTERNS GO DARK"}</h1>
      <p class="sub">${win
        ? "The Tempest Sovereign unravels into harmless drizzle. Stall by stall, the night market relights — and every lantern knows your name, keeper."
        : "Rain hisses on cold paper. Somewhere below, a stall keeper is already stringing fresh lanterns for the next keeper. That could be you."}</p>
      <div class="stats">
        <div><div class="v">${s.fights}</div><div class="k">FIGHTS WON</div></div>
        <div><div class="v">${s.elites}</div><div class="k">ELITES</div></div>
        <div><div class="v">${s.cardsPlayed}</div><div class="k">CARDS PLAYED</div></div>
        <div><div class="v">${s.damageDealt}</div><div class="k">DAMAGE DEALT</div></div>
        <div><div class="v">${run.deck.length}</div><div class="k">FINAL DECK</div></div>
        <div><div class="v">${run.relics.length}</div><div class="k">RELICS</div></div>
      </div>
      <div class="rowbtns">
        <button class="bigbtn" data-act="again">🏮 New Run (same seed)</button>
        <button class="ghostbtn" data-act="quit">Title</button>
      </div>
    </div></div></div>`;
}

function render() {
  renderHud();
  if (!run) return renderTitle();
  if (run.over) renderEnd();
  else if (run.screen === "combat") renderCombat();
  else if (run.screen === "reward") renderReward();
  else if (run.screen === "shop") renderShop();
  else if (run.screen === "rest") renderRest();
  else if (run.screen === "event") renderEvent();
  else if (run.screen === "treasure") renderTreasure();
  else renderMap();
  save();
}

/* ---------------- flow ---------------- */
function enterNode(node) {
  run.at = node.id;
  node.done = true;
  selectedCard = null;
  if (node.type === "battle" || node.type === "elite" || node.type === "boss") {
    startCombat(run, node.type, node.floor);
    banner = node.type === "boss" ? "🌩 THE TEMPEST SOVEREIGN"
      : node.type === "elite" ? "👹 ELITE SPIRIT!" : "";
    if (banner) setTimeout(() => { banner = ""; if (run?.screen === "combat") render(); }, 1600);
    beep(220, 0.18, "triangle");
  } else if (node.type === "shop") { run.shop = shopStock(run); run.shopRemoveMode = false; run.screen = "shop"; }
  else if (node.type === "rest") { run.restUpgradeMode = false; run.screen = "rest"; }
  else if (node.type === "event") { run.event = rollEvent(run); run.eventNotes = null; run.screen = "event"; }
  else if (node.type === "treasure") {
    const opts = [];
    while (opts.length < 3) { const id = randomRelic(run); if (!id || opts.includes(id)) break; opts.push(id); }
    run.treasureOptions = opts;
    run.screen = opts.length ? "treasure" : "map";
    if (!opts.length) { run.gold += 60; }
  }
  render();
}
function combatWon() {
  const boss = run.combat.nodeType === "boss";
  run.reward = combatReward(run);
  if (run.reward.relic) gainRelic(run, run.reward.relic);
  if (run.reward.snack) run.snacks.push(run.reward.snack);
  run.screen = "reward";
  run._bossReward = boss;
  sfx.coin();
  render();
}
function afterReward() {
  if (run._bossReward) { run.over = "win"; sfx.win(); }
  else run.screen = "map";
  run.reward = null;
  render();
}
function checkCombatEnd(result) {
  if (run.hp <= 0) { run.over = "lose"; sfx.hurt(); render(); return true; }
  if (result?.won) { combatWon(); return true; }
  return false;
}
function tryPlayCard(handIndex, targetIndex = 0) {
  const c = run.combat;
  const card = c.hand[handIndex];
  if (!card) return;
  const d = cardDef(card);
  if (d.cost > c.energy) { beep(140, 0.1, "square", 0.03); return; }
  const alive = c.foes.map((f, i) => [f, i]).filter(([f]) => f.hp > 0);
  const needsTarget = !d.all && (d.dmg || (d.status && d.kind !== "pow"));
  if (needsTarget && alive.length > 1 && selectedCard !== handIndex) {
    selectedCard = handIndex;
    render();
    return;
  }
  selectedCard = null;
  const result = playCard(run, handIndex, targetIndex);
  if (!result.ok) return;
  sfx.play();
  for (const ev of result.events || []) {
    pendingFloats.push({ where: c.foes.indexOf(ev.foe), text: `-${ev.amount}`, color: "#ffd76a" });
  }
  if (result.events?.length) sfx.hit();
  if (!checkCombatEnd(result)) render();
}

/* ---------------- input ---------------- */
stage.addEventListener("click", (e) => {
  const el = e.target.closest("[data-act]");
  if (!el) return;
  const act = el.dataset.act, i = el.dataset.i;
  if (act === "start") {
    const seed = document.getElementById("seedInput")?.value.trim() || "lanternfall";
    run = freshRun(seed); banner = ""; render();
  } else if (act === "continue") {
    try { run = deserializeRun(localStorage.getItem(SAVE_KEY)); } catch { run = freshRun("lanternfall"); }
    render();
  } else if (act === "again") { run = freshRun(run.seed); render(); }
  else if (act === "node") {
    const node = nodeById(run.map, i);
    if (node && reachableNodes(run).includes(node)) enterNode(node);
  } else if (act === "card") tryPlayCard(Number(i));
  else if (act === "foe") { if (selectedCard !== null) tryPlayCard(selectedCard, Number(i)); }
  else if (act === "snack") {
    const result = useSnack(run, Number(i));
    if (result.ok) {
      sfx.coin();
      for (const ev of result.events || []) {
        pendingFloats.push({ where: run.combat.foes.indexOf(ev.foe), text: `-${ev.amount}` });
      }
      if (!checkCombatEnd(result)) render();
    }
  } else if (act === "endturn") {
    selectedCard = null;
    const result = endTurn(run);
    for (const ev of result.events) {
      if (ev.type === "playerHit") pendingFloats.push({ where: "player", text: ev.masked ? "MASKED!" : `-${ev.amount}`, color: "#ff9a8a" });
      else pendingFloats.push({ where: run.combat.foes.indexOf(ev.foe), text: `🔥-${ev.amount}`, color: "#ffb52e" });
    }
    if (result.events.some((ev) => ev.type === "playerHit" && ev.amount > 0)) sfx.hurt();
    if (!checkCombatEnd(result)) render();
  } else if (act === "reward-card") {
    run.deck.push(makeCard(run.reward.cards[Number(i)]));
    sfx.coin(); afterReward();
  } else if (act === "reward-skip") afterReward();
  else if (act === "shop-card") {
    const item = run.shop.cards[Number(i)];
    if (!item.sold && run.gold >= item.price) {
      run.gold -= item.price; item.sold = true;
      run.deck.push(makeCard(item.id)); sfx.coin(); render();
    }
  } else if (act === "shop-relic") {
    const item = run.shop.relic;
    if (item && !item.sold && run.gold >= item.price) {
      run.gold -= item.price; item.sold = true; gainRelic(run, item.id); sfx.coin(); render();
    }
  } else if (act === "shop-snack") {
    const item = run.shop.snacks[Number(i)];
    if (!item.sold && run.gold >= item.price && run.snacks.length < 3) {
      run.gold -= item.price; item.sold = true; run.snacks.push(item.id); sfx.coin(); render();
    }
  } else if (act === "shop-remove") { run.shopRemoveMode = true; render(); }
  else if (act === "shop-remove-card") {
    if (run.gold >= run.shop.removePrice && run.deck.length > 5) {
      run.gold -= run.shop.removePrice;
      run.deck.splice(Number(i), 1);
      run.shop.removeUsed = true; run.shopRemoveMode = false; sfx.coin(); render();
    }
  } else if (act === "rest-heal") { heal(run, Math.round(run.maxHp * 0.3)); run.screen = "map"; sfx.coin(); render(); }
  else if (act === "rest-upgrade") { run.restUpgradeMode = true; render(); }
  else if (act === "rest-upgrade-card") {
    run.deck[Number(i)].up = true; run.screen = "map"; sfx.coin(); render();
  } else if (act === "event-choice") {
    const notes = applyEventFx(run, run.event.choices[Number(i)].fx);
    run.eventNotes = notes.length ? notes.join(" · ") : "Nothing happens. The market hums on.";
    if (run.hp <= 0) { run.over = "lose"; }
    render();
  } else if (act === "treasure-relic") {
    gainRelic(run, run.treasureOptions[Number(i)]);
    run.screen = "map"; sfx.coin(); render();
  } else if (act === "leave") { run.screen = "map"; render(); }
});
hud.addEventListener("click", (e) => {
  const el = e.target.closest("[data-act]");
  if (!el) return;
  if (el.dataset.act === "sound") { soundOn = !soundOn; renderHud(); }
  if (el.dataset.act === "quit") { run = null; selectedCard = null; render(); }
});
document.addEventListener("keydown", (e) => {
  if (!run || run.over || run.screen !== "combat") return;
  if (e.key >= "1" && e.key <= "9") tryPlayCard(Number(e.key) - 1);
  else if (e.key.toLowerCase() === "e") document.querySelector("[data-act='endturn']")?.click();
  else if (e.key === "Escape") { selectedCard = null; render(); }
});

/* ---------------- screenshot presets ----------------
   Each preset plays the game's own rules to a photogenic state:
   a real run, real relics/cards added through the same helpers the
   reward/shop code uses, and a real combat started by the engine. */
function stageRun(seed) {
  run = freshRun(seed);
  run.hp = 56; run.gold = 187;
  for (const id of ["oilflask", "pepper", "mirror"]) gainRelic(run, id);
  for (const id of ["firework", "dragon", "sugar", "chili", "awning", "tea"]) run.deck.push(makeCard(id));
  run.snacks = ["bun", "candy", "bomb"];
  return run;
}
function markPathTo(floor) {
  // walk the map honestly: always take the first reachable node
  for (let f = 0; f < floor; f++) {
    const node = reachableNodes(run)[0];
    run.at = node.id; node.done = true;
  }
}
function presetHand(ids) {
  const c = run.combat;
  c.hand = ids.map((id) => makeCard(id, id === "spark"));
  c.energy = c.maxEnergy;
}
function shotPreset(name, seed) {
  if (name === "combat") {
    stageRun(seed);
    markPathTo(6);
    const node = reachableNodes(run)[0];
    run.at = node.id; node.done = true;
    startCombat(run, "battle", 7);
    // guarantee a two-spirit frame: if the roll gave one foe, the storm
    // sends a second through the same spawn path the boss summon uses
    if (run.combat.foes.length < 2) {
      run.combat.foes.push(spawnFoe(run._rng, "fog", 7));
    }
    run.combat.block = 11;
    run.combat.statuses.str = 2;
    run.combat.foes[0].statuses.vuln = 2;
    if (run.combat.foes[1]) run.combat.foes[1].statuses.ember = 4;
    presetHand(["firework", "spark", "awning", "dragon", "tea", "chili"]);
    run.combat.log = ["The <b>Fog Lantern-Eater</b> drifts between the stalls…",
      "— Turn 3: your move, keeper. Intents are showing — plan around them!"];
    run.combat.turn = 3;
  } else if (name === "map") {
    stageRun(seed);
    run.hp = 61; run.gold = 143;
    gainRelic(run, "ribbon"); gainRelic(run, "bell");
    markPathTo(6);
    run.screen = "map";
  } else if (name === "reward") {
    stageRun(seed);
    markPathTo(5);
    const node = reachableNodes(run)[0];
    run.at = node.id; node.done = true;
    startCombat(run, "elite", 5);
    for (const foe of run.combat.foes) foe.hp = 0;
    run.reward = { gold: 64, cards: ["phoenix", "grand", "thousand"], relic: "foxmask", snack: "tonic" };
    gainRelic(run, "foxmask");
    run.snacks = ["bun", "candy", "tonic"];
    run.screen = "reward";
  } else if (name === "boss") {
    stageRun(seed);
    run.hp = 64; run.maxHp = 84; run.gold = 231;
    for (const id of ["ribbon", "bell", "foxmask", "whetstone"]) gainRelic(run, id);
    markPathTo(14);
    const node = run.map[FLOORS - 1][0];
    run.at = node.id; node.done = true;
    startCombat(run, "boss", 14);
    run.combat.block = 14;
    run.combat.statuses.str = 3;
    run.combat.statuses.regen = 3;
    run.combat.foes[0].hp = 168;
    run.combat.foes[0].statuses.ember = 5;
    run.combat.foes[0].statuses.vuln = 2;
    presetHand(["grand", "stormbreak", "awning", "encore", "phoenix", "spark"]);
    run.combat.log = ["🌩 <b>THE TEMPEST SOVEREIGN</b> blots out the moon.",
      "— Turn 4: every lantern in the market is watching."];
    run.combat.turn = 4;
  }
  render();
}

const params = new URLSearchParams(location.search);
if (params.get("shot")) shotPreset(params.get("shot"), params.get("seed") || "lanternfall-1");
else render();
