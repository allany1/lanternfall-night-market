// Lanternfall engine: seeded runs, the branching market map, and combat
// resolution. No DOM in here — ui.js renders whatever state this returns,
// which keeps the whole game testable from Node with plain function calls.

import { CARDS, STARTER_DECK, FOES, ENCOUNTERS, RELICS, SNACKS, EVENTS } from "./data.js";

/* ---------------- seeded randomness ---------------- */
// mulberry32: tiny, fast, and good enough that a seed string fully
// determines a run (map, encounters, rewards, shuffles).
export function hashSeed(text) {
  let h = 2166136261;
  for (let i = 0; i < String(text).length; i++) {
    h ^= String(text).charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
export function makeRng(seedText) {
  let a = hashSeed(seedText);
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  // Every helper routes through rng.next so the save counter in
  // attachCounter sees each draw, whichever helper made it.
  const rng = {
    next,
    int: (lo, hi) => lo + Math.floor(rng.next() * (hi - lo + 1)),
    pick: (arr) => arr[Math.floor(rng.next() * arr.length)],
    shuffle(arr) {
      const out = arr.slice();
      for (let i = out.length - 1; i > 0; i--) {
        const j = Math.floor(rng.next() * (i + 1));
        [out[i], out[j]] = [out[j], out[i]];
      }
      return out;
    },
    chance: (p) => rng.next() < p,
  };
  return rng;
}

/* ---------------- cards ---------------- */
let uidCounter = 1;
export function makeCard(id, upgraded = false) {
  return { uid: uidCounter++, id, up: upgraded };
}
export function cardDef(card) {
  const base = CARDS[card.id];
  if (!card.up || !base.plus) return base;
  return { ...base, ...base.plus };
}
export function cardName(card) {
  return CARDS[card.id].name + (card.up ? "+" : "");
}
export function cardText(card) {
  const d = cardDef(card);
  return d.text.replace(/\{(\w+)\}/g, (_, k) => `<b>${d[k] ?? ""}</b>`);
}
export function rewardPool() {
  return Object.keys(CARDS).filter((id) => CARDS[id].rar !== "starter");
}
export function rollCardChoices(rng, n = 3) {
  const pool = rewardPool();
  const chosen = [];
  while (chosen.length < n) {
    const roll = rng.next();
    const rar = roll < 0.09 ? "rare" : roll < 0.42 ? "uncommon" : "common";
    const ofRar = pool.filter((id) => CARDS[id].rar === rar && !chosen.includes(id));
    chosen.push(rng.pick(ofRar.length ? ofRar : pool));
  }
  return chosen;
}

/* ---------------- the branching map ---------------- */
// 15 floors. Floor 0 is always a fight, floor 7 a treasure, floor 14 the
// Tempest Sovereign; the rest mix battle/elite/rest/shop/event with
// elites kept off the first floors. Each node links to 1-3 nodes above.
export const FLOORS = 15;
export function generateMap(rng) {
  const rows = [];
  for (let f = 0; f < FLOORS; f++) {
    const width = f === 0 || f === FLOORS - 1 ? 1 : rng.int(2, 4);
    const row = [];
    for (let i = 0; i < width; i++) {
      let type = "battle";
      if (f === FLOORS - 1) type = "boss";
      else if (f === 7) type = "treasure";
      else if (f > 0) {
        const r = rng.next();
        if (f >= 4 && r < 0.16) type = "elite";
        else if (r < 0.30) type = "rest";
        else if (r < 0.42) type = "shop";
        else if (r < 0.58) type = "event";
      }
      row.push({ id: `${f}-${i}`, floor: f, col: i, type, next: [], done: false });
    }
    rows.push(row);
  }
  for (let f = 0; f < FLOORS - 1; f++) {
    const cur = rows[f], nxt = rows[f + 1];
    for (const node of cur) {
      const span = nxt.length === 1 ? [0]
        : [Math.max(0, Math.round((node.col / Math.max(1, cur.length - 1)) * (nxt.length - 1)))];
      if (nxt.length > 1 && rng.chance(0.75)) {
        const extra = span[0] + (rng.chance(0.5) ? 1 : -1);
        if (extra >= 0 && extra < nxt.length && !span.includes(extra)) span.push(extra);
      }
      node.next = span.map((i) => nxt[i].id);
    }
    // guarantee every node above is reachable from somewhere below
    for (const up of nxt) {
      if (!cur.some((n) => n.next.includes(up.id))) {
        rng.pick(cur).next.push(up.id);
      }
    }
  }
  return rows;
}
export function nodeById(map, id) {
  for (const row of map) for (const n of row) if (n.id === id) return n;
  return null;
}

/* ---------------- run state ---------------- */
export function newRun(seedText, rngOverride = null) {
  const rng = rngOverride || makeRng(seedText);
  return {
    seed: String(seedText),
    rngState: null, // live rng object is re-created and fast-forwarded on load
    hp: 84, maxHp: 84, gold: 99,
    deck: STARTER_DECK.map((id) => makeCard(id)),
    relics: [], snacks: ["bun"],
    map: generateMap(rng),
    at: null,               // current node id (null = before floor 0)
    screen: "map",
    combat: null, reward: null, event: null, shop: null,
    stats: { fights: 0, elites: 0, cardsPlayed: 0, damageDealt: 0, goldEarned: 0, turns: 0 },
    log: [],
    over: null,             // "win" | "lose"
    _rng: rng,
  };
}
export function hasRelic(run, id) { return run.relics.includes(id); }
export function gainRelic(run, id) {
  if (hasRelic(run, id)) return false;
  run.relics.push(id);
  if (id === "lanternheart") { run.maxHp += 12; heal(run, 12); }
  return true;
}
export function randomRelic(run) {
  const left = Object.keys(RELICS).filter((id) => !hasRelic(run, id));
  return left.length ? run._rng.pick(left) : null;
}
export function heal(run, n) { run.hp = Math.min(run.maxHp, run.hp + n); }
export function reachableNodes(run) {
  if (!run.at) return run.map[0];
  const here = nodeById(run.map, run.at);
  return here.next.map((id) => nodeById(run.map, id));
}

/* ---------------- combat ---------------- */
function scaleFor(floor) { return 1 + floor * 0.025; }

export function startCombat(run, nodeType, floor) {
  const rng = run._rng;
  const band = nodeType === "boss" ? "boss" : nodeType === "elite" ? "elite"
    : floor < 4 ? "early" : floor < 10 ? "mid" : "late";
  const group = rng.pick(ENCOUNTERS[band]);
  const foes = group.map((id) => spawnFoe(rng, id, floor));
  const drawPile = rng.shuffle(run.deck.map((c) => ({ ...c })));
  const combat = {
    foes, floor, nodeType, turn: 0,
    energy: 0, maxEnergy: 3 + (hasRelic(run, "oilflask") ? 1 : 0),
    block: hasRelic(run, "mirror") ? 8 : 0,
    statuses: {},           // player statuses: str/dex/regen/thorns/weak/vuln
    drawPile, hand: [], discard: [], exhaust: [],
    foxMaskReady: hasRelic(run, "foxmask"),
    log: [],
  };
  if (hasRelic(run, "whetstone")) combat.statuses.str = 1;
  if (hasRelic(run, "umbrella")) combat.statuses.dex = 1;
  if (hasRelic(run, "pepper")) for (const f of foes) addStatus(f, "ember", 3);
  run.combat = combat;
  run.screen = "combat";
  beginPlayerTurn(run, true);
  return combat;
}
export function spawnFoe(rng, id, floor) {
  const def = FOES[id];
  const hp = Math.round(rng.int(def.hp[0], def.hp[1]) * (def.boss ? 1 : scaleFor(floor)));
  const foe = { id, name: def.name, sprite: def.sprite, hp, maxHp: hp, block: 0,
                statuses: {}, intent: null, elite: !!def.elite, boss: !!def.boss };
  foe.intent = rollIntent(rng, foe, floor);
  return foe;
}
export function rollIntent(rng, foe, floor) {
  const def = FOES[foe.id];
  const total = def.moves.reduce((s, m) => s + m.w, 0);
  let r = rng.next() * total;
  let move = def.moves[0];
  for (const m of def.moves) { r -= m.w; if (r <= 0) { move = m; break; } }
  const intent = { ...move };
  if (intent.t === "atk") {
    intent.dmg = Math.round(intent.dmg * (foe.boss ? 1 : scaleFor(floor))) + (foe.statuses.str || 0);
    intent.hits = intent.hits || 1;
  }
  return intent;
}
export function addStatus(who, key, amount) {
  who.statuses[key] = (who.statuses[key] || 0) + amount;
  if (who.statuses[key] <= 0) delete who.statuses[key];
}
export function drawCards(run, n) {
  const c = run.combat;
  for (let i = 0; i < n; i++) {
    if (!c.drawPile.length) {
      if (!c.discard.length) break;
      c.drawPile = run._rng.shuffle(c.discard);
      c.discard = [];
    }
    if (c.hand.length >= 10) break;
    c.hand.push(c.drawPile.pop());
  }
}
export function beginPlayerTurn(run, first = false) {
  const c = run.combat;
  c.turn++;
  run.stats.turns++;
  c.block = first ? c.block : 0;
  c.energy = c.maxEnergy + (first && hasRelic(run, "teapot") ? 1 : 0);
  if (c.statuses.regen) heal(run, c.statuses.regen);
  drawCards(run, 5 + (first && hasRelic(run, "ribbon") ? 1 : 0));
  c.log.push(`— Turn ${c.turn}: your move, keeper.`);
}

// Damage pipeline shared by cards, snacks, thorns and foe attacks.
// Returns the HP actually lost (after block).
export function dealDamage(run, target, raw, sourceStatuses = {}) {
  // The keeper's block/statuses live on the combat object, foes carry
  // their own — resolve both shapes through one holder.
  const holder = target === run ? run.combat : target;
  let dmg = raw;
  if (sourceStatuses.weak) dmg = Math.floor(dmg * 0.75);
  if (holder?.statuses?.vuln) dmg = Math.floor(dmg * 1.5);
  const blocked = Math.min(holder?.block || 0, dmg);
  if (holder) holder.block = (holder.block || 0) - blocked;
  const lost = dmg - blocked;
  target.hp -= lost;
  return lost;
}

export function playCard(run, handIndex, targetIndex = 0) {
  const c = run.combat;
  const card = c.hand[handIndex];
  if (!card) return { ok: false, why: "no card" };
  const d = cardDef(card);
  if (d.cost > c.energy) return { ok: false, why: "not enough energy" };
  const alive = c.foes.filter((f) => f.hp > 0);
  const target = c.foes[targetIndex]?.hp > 0 ? c.foes[targetIndex] : alive[0];
  c.energy -= d.cost;
  c.hand.splice(handIndex, 1);
  run.stats.cardsPlayed++;
  const events = [];
  const str = c.statuses.str || 0, dex = c.statuses.dex || 0;

  if (d.dmg) {
    const targets = d.all ? alive : [target].filter(Boolean);
    for (const t of targets) {
      for (let h = 0; h < (d.hits || 1); h++) {
        const lost = dealDamage(run, t, d.dmg + str, c.statuses);
        run.stats.damageDealt += lost;
        events.push({ type: "hit", foe: t, amount: lost });
      }
    }
  }
  if (d.status && d.kind === "pow") addStatus(c, d.status, d.amount);
  else if (d.status) {
    const targets = d.all ? alive : [target].filter(Boolean);
    for (const t of targets) addStatus(t, d.status, d.amount);
  }
  if (d.block) c.block += d.block + dex;
  if (d.heal) heal(run, d.heal);
  if (d.energy) c.energy += d.energy;
  if (d.draw) drawCards(run, d.draw);
  (d.exhaust ? c.exhaust : c.discard).push(card);
  c.log.push(`You play <b>${cardName(card)}</b>.`);
  return { ok: true, events, won: c.foes.every((f) => f.hp <= 0) };
}

export function useSnack(run, index) {
  const id = run.snacks[index];
  if (!id || !run.combat) return { ok: false };
  const s = SNACKS[id];
  const c = run.combat;
  run.snacks.splice(index, 1);
  if (s.heal) heal(run, s.heal);
  if (s.energy) c.energy += s.energy;
  if (s.draw) drawCards(run, s.draw);
  const events = [];
  if (s.dmgAll) for (const f of c.foes.filter((x) => x.hp > 0)) {
    events.push({ type: "hit", foe: f, amount: dealDamage(run, f, s.dmgAll) });
  }
  c.log.push(`Snack: <b>${s.name}</b>.`);
  return { ok: true, events, won: c.foes.every((f) => f.hp <= 0) };
}

// Enemy phase: ember burns, then each living foe acts on its intent,
// statuses tick down, fresh intents roll, and the player draws again.
export function endTurn(run) {
  const c = run.combat;
  const events = [];
  for (const card of c.hand) (cardDef(card).ethereal ? c.exhaust : c.discard).push(card);
  c.hand = [];
  for (const foe of c.foes) {
    if (foe.hp <= 0) continue;
    if (foe.statuses.ember) {
      const burn = foe.statuses.ember;
      foe.hp -= burn;
      events.push({ type: "hit", foe, amount: burn, burn: true });
      addStatus(foe, "ember", -1);
      if (foe.hp <= 0) { c.log.push(`<b>${foe.name}</b> burns away.`); continue; }
    }
    foe.block = 0;
    const it = foe.intent;
    if (it.t === "atk") {
      for (let h = 0; h < it.hits; h++) {
        if (c.foxMaskReady) {
          c.foxMaskReady = false;
          events.push({ type: "playerHit", amount: 0, masked: true });
          c.log.push("The Fox Mask swallows the blow.");
          continue;
        }
        const lost = dealDamage(run, run, it.dmg, foe.statuses);
        events.push({ type: "playerHit", amount: lost });
        if (c.statuses.thorns && lost >= 0) foe.hp -= c.statuses.thorns;
        if (run.hp <= 0) break;
      }
      c.log.push(`<b>${foe.name}</b> strikes for ${it.dmg}${it.hits > 1 ? ` ×${it.hits}` : ""}.`);
    } else if (it.t === "def") {
      foe.block += it.block;
      c.log.push(`<b>${foe.name}</b> gathers cloud-armor (+${it.block} Block).`);
    } else if (it.t === "buff") {
      addStatus(foe, "str", it.amount);
      c.log.push(`<b>${foe.name}</b> grows stronger (+${it.amount} Strength).`);
    } else if (it.t === "hex") {
      addStatus(c, it.status, it.amount);
      c.log.push(`<b>${foe.name}</b> curses you: ${it.amount} ${it.status === "weak" ? "Weak" : "Vulnerable"}.`);
    } else if (it.t === "summon") {
      if (c.foes.filter((f) => f.hp > 0).length < 3) {
        const minion = spawnFoe(run._rng, run._rng.pick(["drizzle", "gust"]), c.floor);
        c.foes.push(minion);
        c.log.push(`<b>${foe.name}</b> calls a <b>${minion.name}</b> from the clouds!`);
      }
    }
    if (run.hp <= 0) break;
  }
  // status decay: timed debuffs fade by 1; permanent buffs stay
  for (const key of ["weak", "vuln"]) if (c.statuses[key]) addStatus(c, key, -1);
  for (const foe of c.foes) {
    for (const key of ["weak", "vuln"]) if (foe.statuses[key]) addStatus(foe, key, -1);
    if (foe.hp > 0) foe.intent = rollIntent(run._rng, foe, c.floor);
  }
  const result = { events, won: c.foes.every((f) => f.hp <= 0), lost: run.hp <= 0 };
  if (!result.won && !result.lost) beginPlayerTurn(run);
  return result;
}

/* ---------------- rewards, shop, rest, events ---------------- */
export function combatReward(run) {
  const c = run.combat;
  const rng = run._rng;
  let gold = 0;
  for (const foe of c.foes) {
    const def = FOES[foe.id];
    gold += rng.int(def.gold[0], def.gold[1]);
  }
  if (hasRelic(run, "coinpurse")) gold = Math.round(gold * 1.25);
  run.gold += gold;
  run.stats.goldEarned += gold;
  run.stats.fights++;
  if (c.nodeType === "elite") run.stats.elites++;
  heal(run, 3); // lantern-warmth: the market looks after its keeper
  if (hasRelic(run, "bell")) heal(run, 4);
  const reward = { gold, cards: rollCardChoices(rng), relic: null, snack: null };
  if (c.nodeType === "elite" || c.nodeType === "boss") reward.relic = randomRelic(run);
  if (rng.chance(0.3) && run.snacks.length < 3) reward.snack = rng.pick(Object.keys(SNACKS));
  return reward;
}
export function shopStock(run) {
  const rng = run._rng;
  const discount = hasRelic(run, "jade") ? 0.75 : 1;
  const price = (base) => Math.round(base * discount);
  return {
    cards: rollCardChoices(rng, 4).map((id) => ({
      id, price: price(CARDS[id].rar === "rare" ? 150 : CARDS[id].rar === "uncommon" ? 90 : 55),
    })),
    relic: (() => { const id = randomRelic(run); return id ? { id, price: price(160) } : null; })(),
    snacks: [0, 1].map(() => ({ id: rng.pick(Object.keys(SNACKS)), price: price(35) })),
    removePrice: price(75),
  };
}
export function rollEvent(run) {
  return run._rng.pick(EVENTS);
}
export function applyEventFx(run, fx) {
  const rng = run._rng;
  const notes = [];
  if (fx.gamble) {
    const p = fx.gamble.p ?? 0.5;
    if (fx.gamble.stake) run.gold -= fx.gamble.stake;
    const won = rng.chance(p);
    const branch = won ? fx.gamble.win : fx.gamble.lose;
    notes.push(won ? "Fortune smiles!" : "The wind takes its due…");
    notes.push(...applyEventFx(run, branch));
    return notes;
  }
  if (fx.gold) { run.gold = Math.max(0, run.gold + fx.gold); notes.push(`${fx.gold > 0 ? "+" : ""}${fx.gold} gold`); }
  if (fx.heal) { heal(run, fx.heal); notes.push(`healed ${fx.heal} HP`); }
  if (fx.hurt) { run.hp -= fx.hurt; notes.push(`lost ${fx.hurt} HP`); }
  if (fx.upgradeRandom) {
    const plain = run.deck.filter((c) => !c.up);
    if (plain.length) { const c = rng.pick(plain); c.up = true; notes.push(`${cardName(c)} upgraded`); }
  }
  if (fx.removeRandom && run.deck.length > 5) {
    const i = rng.int(0, run.deck.length - 1);
    notes.push(`removed ${cardName(run.deck[i])}`);
    run.deck.splice(i, 1);
  }
  if (fx.relic) { const id = randomRelic(run); if (id) { gainRelic(run, id); notes.push(`gained ${RELICS[id].name}`); } }
  if (fx.snack && run.snacks.length < 3) { const id = rng.pick(Object.keys(SNACKS)); run.snacks.push(id); notes.push(`gained ${SNACKS[id].name}`); }
  if (fx.rareCard) {
    const rares = Object.keys(CARDS).filter((id) => CARDS[id].rar === "rare");
    const id = rng.pick(rares);
    run.deck.push(makeCard(id));
    notes.push(`gained ${CARDS[id].name}`);
  }
  return notes;
}

/* ---------------- save / load ---------------- */
// The live rng cannot be serialized, so a save stores the seed plus a
// draw counter; loading re-creates the rng and fast-forwards it. We wrap
// next() with a counter from the moment a run starts (see attachCounter).
export function attachCounter(run) {
  const rng = run._rng;
  if (rng._counted) return run;
  const raw = rng.next;
  rng.draws = 0;
  rng.next = () => { rng.draws++; return raw(); };
  rng._counted = true;
  return run;
}
export function serializeRun(run) {
  const { _rng, ...rest } = run;
  return JSON.stringify({ ...rest, rngDraws: _rng.draws || 0 });
}
export function deserializeRun(json) {
  const data = JSON.parse(json);
  const run = { ...data, _rng: makeRng(data.seed) };
  attachCounter(run);
  // fast-forward: newRun already consumed draws for the map, so replay
  // the whole stream from the seed to land on the same position.
  for (let i = 0; i < (data.rngDraws || 0); i++) run._rng.next();
  return run;
}
export function freshRun(seedText) {
  // Count draws from birth so serialize/deserialize line up: wrap the
  // rng first, then let map generation consume counted draws.
  const holder = { _rng: makeRng(seedText) };
  attachCounter(holder);
  return newRun(seedText, holder._rng);
}
