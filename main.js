// Lanternfall — Keeper of the Drowned Light.
// Screen flow, rendering and input. Rules live in battle.js, content in
// cards.js / enemies.js, the tower layout in map.js, art in art.js.

import { CARD_LIBRARY, RELIC_LIBRARY, cardDef, cardDisplayName, draftChoices,
  makeCard, makeRng, needsTarget, relicDisplayName, relicDisplayText,
  starterDeck } from "./cards.js";
import { enemyDisplayName, intentBadge, pickEncounter, spawnEnemy } from "./enemies.js";
import { ROOM_TYPES, floorY, generateMap, reachableRooms, roomBlurb, roomLabel } from "./map.js";
import { getLang, setLang, t } from "./i18n.js";
import { burnCard, cardLightGain, checkBattleEnd, effectiveCost, healKeeper,
  isDarkCard, lightBonus, lightTier, litCount, newBattle, playCard,
  previewDamage, rotateHand, runEnemyTurn, startPlayerTurn } from "./battle.js";
import { creatureSvg, iconSvg, keeperArt } from "./art.js";

const $ = (id) => document.getElementById(id);
const SCREENS = ["title", "map", "battle", "reward", "room", "end"];

const state = {
  screen: "title", seed: 0, rng: makeRng(1), player: null, map: null,
  currentRoomId: null, visited: new Set(), battle: null, battleKind: "battle",
  selectedCard: null, aimedUid: null, soundOn: true, shop: null, burnMode: false,
  reward: null, stats: null, overlayPick: null,
  roomRender: null, roomData: null, endWon: false, overlayKind: null,
};

/* ------------------------------------------------------------------ audio */
let audioCtx = null;
function blip(freq, dur = 0.09, type = "sine", gain = 0.05) {
  if (!state.soundOn) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const osc = audioCtx.createOscillator();
    const amp = audioCtx.createGain();
    osc.type = type; osc.frequency.value = freq;
    amp.gain.setValueAtTime(gain, audioCtx.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + dur);
    osc.connect(amp).connect(audioCtx.destination);
    osc.start(); osc.stop(audioCtx.currentTime + dur);
  } catch { /* sound is decoration; never break the game for it */ }
}
const sfx = {
  play: () => blip(660, 0.08, "triangle"),
  hit: () => blip(160, 0.14, "sawtooth", 0.045),
  block: () => blip(320, 0.1, "square", 0.03),
  coin: () => { blip(1180, 0.07, "sine"); setTimeout(() => blip(1560, 0.1, "sine"), 70); },
  win: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => blip(f, 0.16, "triangle"), i * 110)),
  lose: () => [392, 330, 262, 196].forEach((f, i) => setTimeout(() => blip(f, 0.2, "sine"), i * 140)),
};

/* ------------------------------------------------------------------ setup */
function newRun(seed) {
  state.seed = seed;
  state.rng = makeRng(seed);
  state.player = {
    hp: 64, maxHp: 64, gold: 99, baseEnergy: 3,
    deck: starterDeck(), relics: [],
  };
  state.map = generateMap(state.rng);
  state.currentRoomId = null;
  state.visited = new Set();
  state.battle = null;
  state.stats = { battlesWon: 0, cardsDrafted: 0, goldEarned: 0, rooms: 0, elites: 0 };
  updateHud();
}

function showScreen(name) {
  state.screen = name;
  for (const s of SCREENS) $("screen-" + s).classList.toggle("hidden", s !== name);
  updateHud();
}

function updateHud() {
  const p = state.player;
  if (!p) return;
  $("hud-hp").textContent = `HP ${p.hp}/${p.maxHp}`;
  $("hud-gold").textContent = `◉ ${p.gold}`;
  const node = state.currentRoomId ? state.map.nodes.get(state.currentRoomId) : null;
  $("hud-floor").textContent = node
    ? `${t("ascent", { floor: node.floor + 1 })} · ${roomLabel(node.type)}`
    : t("floodedDoor");
  $("hud-seed").textContent = t("seed", { seed: state.seed });
  $("hud-relics").innerHTML = p.relics.map((id) =>
    `<span class="relic" title="${relicDisplayName(id)}: ${relicDisplayText(id)}">${iconSvg(RELIC_LIBRARY[id].icon)}</span>`).join("");
}

let toastTimer = null;
function toast(message) {
  const el = $("toast");
  el.textContent = message;
  el.classList.remove("hidden");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add("hidden"), 2400);
}

/* ------------------------------------------------------------------- map */
function mapBoardHtml(interactive) {
  const reachable = new Set(reachableRooms(state.map, state.currentRoomId));
  let lines = "";
  for (const node of state.map.nodes.values()) {
    for (const nextId of node.next) {
      const up = state.map.nodes.get(nextId);
      const live = node.id === state.currentRoomId && reachable.has(nextId);
      lines += `<line class="${live ? "live" : ""}" x1="${node.x}%" y1="${floorY(node.floor)}%" ` +
        `x2="${up.x}%" y2="${floorY(up.floor)}%"></line>`;
    }
  }
  let nodes = "";
  for (const node of state.map.nodes.values()) {
    const room = ROOM_TYPES[node.type];
    const cls = ["map-node",
      node.type === "boss" ? "boss" : "",
      state.visited.has(node.id) ? "done" : "",
      node.id === state.currentRoomId ? "current" : "",
      interactive && reachable.has(node.id) ? "reachable" : "",
    ].join(" ");
    nodes += `<div class="${cls}" data-room="${node.id}" title="${roomLabel(node.type)}: ${roomBlurb(node.type)}" ` +
      `style="left:${node.x}%;top:${floorY(node.floor)}%">${iconSvg(room.icon, "icon node-icon")}<small>${roomLabel(node.type)}</small></div>`;
  }
  return { lines, nodes };
}

function renderMap() {
  const { lines, nodes } = mapBoardHtml(true);
  $("map-lines").innerHTML = lines;
  $("map-nodes").innerHTML = nodes;
  for (const el of document.querySelectorAll("#map-nodes .reachable")) {
    el.addEventListener("click", () => enterRoom(state.map.nodes.get(el.dataset.room)));
  }
  showScreen("map");
}

function enterRoom(node) {
  state.roomData = null;
  state.currentRoomId = node.id;
  state.visited.add(node.id);
  state.stats.rooms++;
  blip(440, 0.1, "triangle");
  updateHud();
  if (node.type === "battle" || node.type === "elite" || node.type === "boss") {
    startBattle(node.type, node.floor);
  } else if (node.type === "rest") renderRest();
  else if (node.type === "shop") { state.shop = rollShopStock(); renderShop(); }
  else if (node.type === "treasure") renderTreasure();
  else renderMystery();
}

/* ---------------------------------------------------------------- battle */
function battleBannerText() {
  const kind = state.battleKind;
  const label = kind === "boss" ? t("bossBanner")
    : kind === "elite" ? t("eliteBattle") : t("battle");
  return `${label} · ${t("ascent", { floor: (state.battleFloor ?? 0) + 1 })}`;
}

function startBattle(kind, floor) {
  state.battleKind = kind;
  const ids = pickEncounter(state.rng, floor, kind);
  const scale = kind === "boss" ? 0 : Math.floor(floor * 1.8);
  const enemies = ids.map((id) => spawnEnemy(id, state.rng, scale));
  for (const e of enemies) e.strength += kind === "elite" ? 1 : floor >= 6 ? 1 : 0;
  state.battle = newBattle(state.player, enemies, state.rng);
  state.selectedCard = null;
  state.burnMode = false;
  const events = [];
  startPlayerTurn(state.player, state.battle, events);
  state.battleFloor = floor;
  $("battle-banner").textContent = battleBannerText();
  // Guide line: first battle, first turn only; hidden after first card played.
  setLog(state.stats.battlesWon === 0 && kind === "battle" ? t("battleHint") : "");
  showScreen("battle");
  renderBattle();
}

function setLog(html) {
  const el = $("battle-log");
  el.innerHTML = html || "";
  el.classList.toggle("log-hidden", !html);
}

function statusChips(list) {
  return list.filter(Boolean).map(([cls, text]) => `<span class="status ${cls}">${text}</span>`).join("");
}

function renderBattle() {
  const p = state.player;
  const b = state.battle;
  if (!b) return;
  $("turn-banner").textContent = b.over
    ? t(b.won ? "victory" : "defeat")
    : t("turnMove", { turn: b.turn });
  $("keeper-art").innerHTML = keeperArt();
  $("keeper-hpfill").style.width = `${Math.max(0, (100 * p.hp) / p.maxHp)}%`;
  $("keeper-hptext").textContent = `${p.hp} / ${p.maxHp} HP`;
  $("keeper-status").innerHTML = statusChips([
    b.block > 0 && ["block", t("statusBlock", { n: b.block })],
    b.radiance > 0 && ["good", t("statusRadiance", { n: b.radiance })],
    b.ward > 0 && ["good", t("statusWard", { n: b.ward })],
    b.storm > 0 && ["good", t("statusStorm", { n: b.storm })],
    b.weak > 0 && ["bad", t("statusDim", { n: b.weak })],
    b.vulnerable > 0 && ["bad", t("statusGlowmarked", { n: b.vulnerable })],
  ]);

  const zone = $("enemy-zone");
  zone.innerHTML = "";
  for (const enemy of b.enemies) {
    const badge = intentBadge(enemy);
    const el = document.createElement("div");
    el.className = "enemy" + (enemy.boss ? " boss-enemy" : "") + (enemy.hp <= 0 ? " dead" : "");
    el.dataset.uid = enemy.uid;
    if (state.selectedCard && enemy.hp > 0) el.classList.add("targetable");
    if (state.aimedUid === enemy.uid && state.selectedCard) el.classList.add("aimed");
    el.innerHTML = `
      <div class="intent ${badge.cls}" title="${t("intentNext", { label: badge.label })}">${iconSvg(badge.icon, "icon intent-icon")} ${badge.text}
        <small>${badge.label}</small></div>
      <div class="enemy-art">${creatureSvg(enemy.art, enemy.boss)}</div>
      <div class="fighter-name">${enemyDisplayName(enemy)}</div>
      <div class="hpbar"><div style="width:${Math.max(0, (100 * enemy.hp) / enemy.maxHp)}%"></div>
        <span>${enemy.hp} / ${enemy.maxHp} HP</span></div>
      <div class="status-row">${statusChips([
        enemy.block > 0 && ["block", t("statusBlockOnly", { n: enemy.block })],
        enemy.strength > 0 && ["bad", t("statusStr", { n: enemy.strength })],
        enemy.brine > 0 && ["poison", t("statusBrine", { n: enemy.brine })],
        enemy.vulnerable > 0 && ["bad", t("statusGlowmark", { n: enemy.vulnerable })],
        enemy.weak > 0 && ["good", t("statusDim", { n: enemy.weak })],
      ])}</div>`;
    el.addEventListener("click", () => {
      if (state.selectedCard && enemy.hp > 0) playSelectedOn(enemy);
    });
    zone.appendChild(el);
  }

  $("draw-count").textContent = b.drawPile.length;
  $("discard-count").textContent = b.discardPile.length;
  const orb = $("energy-orb");
  $("energy-text").textContent = `${b.energy}/${b.maxEnergy + (p.relics.includes("brassKey") ? 1 : 0)}`;
  orb.classList.toggle("empty", b.energy === 0);
  renderLight(b);
  $("btn-endturn").disabled = b.busy || b.over;

  // Light Window: lit cards from the left, dark cards past the boundary.
  const hand = $("hand");
  hand.innerHTML = "";
  hand.classList.toggle("burn-mode", state.burnMode);
  const n = b.hand.length;
  const lit = litCount(b.light, n);
  $("zone-status").textContent = n === 0 ? ""
    : lit >= n ? `◆ ${t("zoneAllLit")} (${n})`
    : `◆ ${t("zoneLit")} ${lit} · ${t("zoneDark")} ${n - lit}`;
  const dialBtn = $("btn-dial");
  dialBtn.disabled = b.busy || b.over || b.dialUsed || n < 2;
  dialBtn.title = b.dialUsed ? t("dialUsed") : t("dialLampSub");
  const burnBtn = $("btn-burn");
  burnBtn.disabled = b.busy || b.over || b.burnUsed || p.deck.length <= 5;
  burnBtn.classList.toggle("burn-active", state.burnMode);
  burnBtn.title = b.burnUsed ? t("burnUsed")
    : p.deck.length <= 5 ? t("burnTooFew") : t("burnCardSub");
  b.hand.forEach((card, i) => {
    if (i === lit && lit > 0 && lit < n) {
      const boundary = document.createElement("div");
      boundary.className = "light-boundary";
      boundary.setAttribute("aria-hidden", "true"); // no floating zone labels (v3 seal)
      hand.appendChild(boundary);
    }
    const dark = i >= lit;
    const el = cardElement(card, { keyIndex: i + 1, dark, battle: b });
    el.classList.add(dark ? "dark-card" : "lit-card");
    if (state.burnMode) el.classList.add("burn-target");
    const tilt = (i - (n - 1) / 2) * 1.5;
    el.style.transform = `rotate(${tilt}deg) translateY(${Math.abs(i - (n - 1) / 2) * 1.4}px)`;
    el.style.zIndex = String(10 + i);
    if (!state.burnMode && effectiveCost(b, card) > b.energy) el.classList.add("unaffordable");
    if (state.selectedCard === card) el.classList.add("selected");
    el.addEventListener("click", () => clickHandCard(card));
    hand.appendChild(el);
  });
  updateHud();
}

/** Lantern Light bar + arena vignette: Dim closes the dark in, Blaze opens it. */
function renderLight(b) {
  const fill = $("light-fill");
  if (!fill) return;
  fill.style.width = `${b.light * 10}%`;
  const tier = lightTier(b.light);
  $("light-bar").dataset.tier = tier.toLowerCase();
  $("light-tier").textContent = `${t("tier" + tier)} ${b.light}/10`;
  const bonus = lightBonus(b.light);
  $("light-bonus").textContent = bonus ? t("lightAttacks", { n: bonus }) : t("lightKindle");
  $("arena-vignette").style.opacity = String(Math.max(0.08, 0.92 - b.light * 0.095));
}

/** Dark-face card text: the printed damage number is rewritten halved. */
function darkCardText(card, d) {
  let text = d.displayText;
  if (d.type === "attack" && d.dmg) {
    text = text.replace(/<b>(\d+)<\/b>/, (m, num) =>
      `<s class="dark-orig">${num}</s> <b class="dark-num">${Math.max(1, Math.floor(Number(num) / 2))}</b>`);
  }
  return text;
}

function cardElement(card, { keyIndex = null, dark = false, battle = null } = {}) {
  const d = cardDef(card);
  const el = document.createElement("div");
  el.className = `card ${d.type} card-${card.id} ${d.rarity === "rare" ? "rare" : ""} ${card.up ? "upgraded" : ""}`;
  const effCost = battle ? effectiveCost(battle, card) : d.cost;
  const costHtml = dark && effCost < d.cost
    ? `<s class="dark-orig">${d.cost}</s>${effCost}` : `${effCost}`;
  const darkTag = dark
    ? `<span class="dark-tag">${t(d.type === "attack" ? "darkTagAttack"
        : d.type === "skill" ? "darkTagSkill" : "darkTagPower")}</span>` : "";
  el.innerHTML = `
    <div class="card-cost" title="${t("oilCost")}">${costHtml}</div>
    ${keyIndex ? `<kbd class="card-key">${keyIndex}</kbd>` : ""}
    <div class="card-name">${cardDisplayName(card)}</div>
    <div class="card-art">${iconSvg(d.icon, "icon card-icon")}</div>
    <div class="card-type">${t("type" + d.type[0].toUpperCase() + d.type.slice(1))} · ${t("rarity" + d.rarity[0].toUpperCase() + d.rarity.slice(1))}</div>
    <div class="card-text">${dark ? darkCardText(card, d) : d.displayText}</div>
    <div class="card-foot">${darkTag}${cardLightGain(card) ? `<span class="light-tag">${t("lightTag", { n: cardLightGain(card) })}</span>` : ""}${d.exhaust ? `<span class="exhaust-tag">${t("exhaustTag")}</span>` : ""}</div>`;
  return el;
}

/** Dial the lamp: rotate the leftmost hand card to the right end (1/turn). */
function doDial() {
  const b = state.battle;
  if (!b || b.busy || b.over || state.screen !== "battle") return;
  if (b.hand.length < 2) { toast(t("dialNeedCards")); return; }
  if (b.dialUsed) { toast(t("dialUsed")); return; }
  const events = [];
  if (rotateHand(b, events)) {
    state.selectedCard = null;
    state.aimedUid = null;
    blip(880, 0.09, "triangle");
    presentEvents(events);
    renderBattle();
  }
}

/** Enter/leave burn-pick mode (also triggered by tapping the Keeper's lamp). */
function toggleBurnMode() {
  const b = state.battle;
  if (!b || b.busy || b.over || state.screen !== "battle") return;
  if (state.burnMode) {
    state.burnMode = false;
    setLog("");
    renderBattle();
    return;
  }
  if (b.burnUsed) { toast(t("burnUsed")); return; }
  if (state.player.deck.length <= 5) { toast(t("burnTooFew")); return; }
  state.burnMode = true;
  state.selectedCard = null;
  state.aimedUid = null;
  setLog(t("burnPick"));
  blip(520, 0.1, "triangle");
  renderBattle();
}

function doBurn(card) {
  const b = state.battle;
  const events = [];
  state.burnMode = false;
  if (burnCard(state.player, b, card, events)) {
    blip(220, 0.18, "sawtooth", 0.04);
    setTimeout(() => blip(990, 0.12, "triangle"), 90);
    presentEvents(events);
  }
  renderBattle();
  afterBattleAction();
}

function clickHandCard(card) {
  const b = state.battle;
  if (!b || b.busy || b.over) return;
  if (state.burnMode) { doBurn(card); return; }
  const d = cardDef(card);
  const cost = effectiveCost(b, card);
  if (cost > b.energy) { toast(t("notOil", { name: cardDisplayName(card), cost })); blip(180, 0.12, "square", 0.03); return; }
  if (needsTarget(card)) {
    if (state.selectedCard === card) { state.selectedCard = null; state.aimedUid = null; }
    else {
      state.selectedCard = card;
      const first = b.enemies.find((e) => e.hp > 0);
      state.aimedUid = first ? first.uid : null;
      const aimed = b.enemies.find((e) => e.uid === state.aimedUid);
      setLog(t("readyLog", { name: cardDisplayName(card) }) +
        (d.dmg && aimed ? t("readyDmg", { dmg: previewDamage(state.player, b, card, aimed, false, isDarkCard(b, card)) }) : "。".replace("。", getLang() === "zh" ? "。" : ".")));
      sfx.play();
    }
    renderBattle();
  } else {
    state.selectedCard = null;
    playSelectedOn(null, card);
  }
}

function playSelectedOn(enemy, cardOverride = null) {
  const b = state.battle;
  const card = cardOverride || state.selectedCard;
  if (!card || b.busy || b.over) return;
  const events = [];
  const ok = playCard(state.player, b, card, enemy, events);
  state.selectedCard = null;
  state.aimedUid = null;
  if (!ok) { renderBattle(); return; }
  setLog(""); // first card played: guide line hides for good
  sfx.play();
  presentEvents(events);
  renderBattle();
  afterBattleAction();
}

function endTurn() {
  const b = state.battle;
  if (!b || b.busy || b.over || state.screen !== "battle") return;
  state.selectedCard = null;
  state.burnMode = false;
  b.busy = true;
  renderBattle();
  const events = [];
  runEnemyTurn(state.player, b, events);
  presentEvents(events);
  setTimeout(() => {
    b.busy = false;
    if (!b.over) {
      const startEvents = [];
      startPlayerTurn(state.player, b, startEvents);
      presentEvents(startEvents);
      setLog("");
    }
    renderBattle();
    afterBattleAction();
  }, 650);
  renderBattle();
}

function afterBattleAction() {
  const b = state.battle;
  if (!b.over) return;
  if (b.won) { sfx.win(); setTimeout(showReward, 950); }
  else { sfx.lose(); setTimeout(() => showEnd(false), 1100); }
}

/** Floating numbers + shakes + the latest log line, from battle events. */
function presentEvents(events) {
  // The centre line is a turn-1 hint only; combat speaks through floaters.
  const major = events.filter((e) => ["death", "victory", "defeat", "burn"].includes(e.kind));
  if (major.length) setLog(major[major.length - 1].text);
  else if (state.battle && state.battle.turn > 1) setLog("");
  events.forEach((event, i) => {
    if (event.kind === "damage" || event.kind === "hurt") {
      sfx.hit();
      setTimeout(() => arenaImpact(event), i * 130);
    }
    if (event.kind === "block") sfx.block();
    if (!event.amount || !event.who) return;
    setTimeout(() => floatNumber(event), i * 130);
  });
}

/** Screen shake + impact flash; golden when Lantern Light boosted the hit. */
function arenaImpact(event) {
  const arena = $("arena");
  arena.classList.remove("arena-shake");
  void arena.offsetWidth;
  arena.classList.add("arena-shake");
  const flash = $("flash-overlay");
  flash.className = event.bonus ? "flash-gold" : event.kind === "hurt" ? "flash-hurt" : "flash-hit";
  void flash.offsetWidth;
  flash.classList.add("flash-on");
}

function floatNumber(event) {
  const anchor = event.who === "keeper"
    ? $("keeper-zone")
    : document.querySelector(`.enemy[data-uid="${event.who}"]`);
  if (!anchor) return;
  if (event.kind === "damage" || event.kind === "hurt") {
    anchor.classList.remove("hit");
    void anchor.offsetWidth;
    anchor.classList.add("hit");
  }
  const rect = anchor.getBoundingClientRect();
  const el = document.createElement("div");
  el.className = "floater " + (event.bonus ? "bonus"
    : event.kind === "hurt" ? "hurt" : event.kind === "heal" ? "heal"
    : event.kind === "block" ? "block"
    : event.kind === "light" || event.kind === "burn" ? "light" : "");
  el.textContent = event.kind === "light" || event.kind === "burn" ? t("floaterLight", { n: event.amount })
    : (event.kind === "heal" || event.kind === "block" ? "+" : "-") + event.amount
      + (event.bonus ? ` (+${event.bonus})` : "");
  el.style.left = `${rect.left + rect.width / 2 + (Math.random() * 50 - 25)}px`;
  el.style.top = `${rect.top + rect.height * 0.32}px`;
  $("floaters").appendChild(el);
  setTimeout(() => el.remove(), 1150);
}

/* ---------------------------------------------------------------- reward */
function randomUnownedRelic() {
  const owned = new Set(state.player.relics);
  const pool = Object.keys(RELIC_LIBRARY).filter((id) => !owned.has(id));
  return pool.length ? pool[Math.floor(state.rng() * pool.length)] : null;
}

function grantRelic(id) {
  if (!id) return null;
  state.player.relics.push(id);
  if (id === "ironLung") { state.player.maxHp += 14; state.player.hp += 14; }
  updateHud();
  return RELIC_LIBRARY[id];
}

function showReward() {
  const kind = state.battleKind;
  const p = state.player;
  state.stats.battlesWon++;
  if (kind === "elite") state.stats.elites++;
  if (p.relics.includes("pearlHeart")) {
    const events = [];
    healKeeper(p, 4, events, t("srcPearlHeart"));
  }
  if (kind === "boss") { showEnd(true); return; }
  let gold = kind === "elite" ? 55 + Math.floor(state.rng() * 30)
    : 18 + Math.floor(state.rng() * 16);
  if (p.relics.includes("luckyShell")) gold = Math.floor(gold * 1.5);
  p.gold += gold;
  state.stats.goldEarned += gold;
  const relicId = kind === "elite" ? randomUnownedRelic() : null;
  if (relicId) grantRelic(relicId);
  state.reward = { choices: draftChoices(state.rng, 3, kind === "elite"), gold, relicId, kind };
  renderReward();
}

function renderReward() {
  const p = state.player;
  const { gold, relicId, kind } = state.reward;
  const relic = relicId ? RELIC_LIBRARY[relicId] : null;
  $("reward-title").textContent = kind === "elite" ? t("eliteDefeated") : t("victory");
  $("reward-text").innerHTML =
    t("rewardGold", { gold }) +
    (relic ? t("rewardRelic", { icon: iconSvg(relic.icon, "icon inline-icon"),
      name: relicDisplayName(relicId), text: relicDisplayText(relicId) }) : "") +
    t("rewardDeck", { n: p.deck.length });
  $("reward-choose").textContent = t("chooseCard");
  $("btn-skip-reward").textContent = t("skipReward");
  const row = $("reward-cards");
  row.innerHTML = "";
  for (const card of state.reward.choices) {
    const el = cardElement(card);
    el.addEventListener("click", () => {
      p.deck.push(card);
      state.stats.cardsDrafted++;
      sfx.coin();
      toast(t("cardAdded", { name: cardDisplayName(card), n: p.deck.length }));
      renderMap();
    });
    row.appendChild(el);
  }
  showScreen("reward");
  updateHud();
}

/* ------------------------------------------------------------------ rooms */
function roomShell(title, art, text) {
  $("room-title").textContent = title;
  $("room-art").innerHTML = iconSvg(art, "icon room-icon");
  $("room-text").innerHTML = text;
  $("room-options").innerHTML = "";
  showScreen("room");
}

function roomOption(icon, title, sub, onClick, disabled = false) {
  const btn = document.createElement("button");
  btn.className = "room-option";
  btn.disabled = disabled;
  btn.innerHTML = `<span class="opt-icon">${iconSvg(icon, "icon opt-svg")}</span><span><b>${title}</b><small>${sub}</small></span>`;
  btn.addEventListener("click", onClick);
  $("room-options").appendChild(btn);
  return btn;
}

function leaveRoomButton(label = t("climbOn")) {
  roomOption("ladder", label, t("returnMap"), () => renderMap());
}

function renderRest() {
  state.roomRender = renderRest;
  const p = state.player;
  const heal = Math.floor(p.maxHp * 0.3);
  roomShell(t("restTitle"), "lantern",
    t("restText", { hp: p.hp, maxHp: p.maxHp, n: p.deck.length }));
  roomOption("rest", t("restHeal", { n: heal }), t("restHealSub"),
    () => {
      const events = [];
      healKeeper(p, heal, events, t("srcRest"));
      toast(t("healedToast", { hp: p.hp, maxHp: p.maxHp }));
      renderMap();
    }, p.hp >= p.maxHp);
  roomOption("wrench", t("tinker"), t("tinkerSub"),
    () => openDeckOverlay(t("chooseUpgrade"), (card) => {
      card.up = true;
      toast(t("upgradedToast", { name: cardDisplayName(card) }));
      closeOverlay();
      renderMap();
    }, (card) => !card.up));
  leaveRoomButton(t("skipRest"));
}

function rollShopStock() {
  const priceOf = (card) => ({ common: 45, uncommon: 70, rare: 115 }[CARD_LIBRARY[card.id].rarity] || 60);
  return {
    cards: draftChoices(state.rng, 3).map((card) => ({ card, price: priceOf(card), sold: false })),
    relicId: randomUnownedRelic(), relicPrice: 150, relicSold: false,
    removalUsed: false,
  };
}

function renderShop() {
  state.roomRender = renderShop;
  const p = state.player;
  const shop = state.shop;
  roomShell(t("shopTitle"), "divingBell", t("shopText", { gold: p.gold }));
  const grid = document.createElement("div");
  grid.className = "shop-cards";
  for (const item of shop.cards) {
    const wrap = document.createElement("div");
    wrap.className = "shop-item";
    const el = cardElement(item.card);
    if (item.sold) el.style.opacity = "0.3";
    el.addEventListener("click", () => {
      if (item.sold) return;
      if (p.gold < item.price) { toast(t("notGold")); return; }
      p.gold -= item.price;
      item.sold = true;
      p.deck.push(item.card);
      state.stats.cardsDrafted++;
      sfx.coin();
      toast(t("boughtToast", { name: cardDisplayName(item.card), n: p.deck.length }));
      renderShop();
    });
    wrap.appendChild(el);
    const tag = document.createElement("div");
    tag.className = "price-tag";
    tag.textContent = item.sold ? t("sold") : `◉ ${item.price}`;
    wrap.appendChild(tag);
    grid.appendChild(wrap);
  }
  $("room-options").appendChild(grid);
  if (shop.relicId && !shop.relicSold) {
    const relic = RELIC_LIBRARY[shop.relicId];
    roomOption(relic.icon, t("relicOffer", { name: relicDisplayName(shop.relicId), price: shop.relicPrice }), relicDisplayText(shop.relicId),
      () => {
        if (p.gold < shop.relicPrice) { toast(t("notGold")); return; }
        p.gold -= shop.relicPrice;
        shop.relicSold = true;
        grantRelic(shop.relicId);
        sfx.coin();
        renderShop();
      }, p.gold < shop.relicPrice);
  }
  roomOption("scissors", t("removal"), t("removalSub"),
    () => {
      if (p.gold < 75) { toast(t("notGold")); return; }
      openDeckOverlay(t("chooseRemove"), (card) => {
        p.gold -= 75;
        p.deck.splice(p.deck.indexOf(card), 1);
        shop.removalUsed = true;
        toast(t("removedToast", { name: cardDisplayName(card), n: p.deck.length }));
        closeOverlay();
        renderShop();
      });
    }, shop.removalUsed || p.gold < 75);
  roomOption("cup", t("tea"), t("teaSub"),
    () => {
      if (p.gold < 40) { toast(t("notGold")); return; }
      p.gold -= 40;
      const events = [];
      healKeeper(p, 14, events, t("srcTea"));
      renderShop();
    }, p.gold < 40 || p.hp >= p.maxHp);
  leaveRoomButton(t("leaveMerchant"));
  updateHud();
}

function renderTreasure() {
  state.roomRender = renderTreasure;
  const p = state.player;
  if (!state.roomData) state.roomData = { relicId: randomUnownedRelic() };
  const relicId = state.roomData.relicId;
  roomShell(t("treasureTitle"), "chest", t("treasureText"));
  if (relicId) {
    const relic = RELIC_LIBRARY[relicId];
    roomOption(relic.icon, t("takeRelic", { name: relicDisplayName(relicId) }), relicDisplayText(relicId), () => {
      grantRelic(relicId);
      sfx.coin();
      toast(t("claimedToast", { name: relicDisplayName(relicId) }));
      renderMap();
    });
  }
  roomOption("orb", t("takeGold"), t("takeGoldSub"), () => {
    p.gold += 90;
    state.stats.goldEarned += 90;
    sfx.coin();
    renderMap();
  });
}

function renderMystery() {
  state.roomRender = renderMystery;
  const p = state.player;
  if (!state.roomData) state.roomData = { roll: state.rng() };
  const roll = state.roomData.roll;
  roomShell(t("mysteryTitle"), "orb", t("mysteryText"));
  roomOption("pray", t("pray"), t("praySub"), () => {
    const events = [];
    healKeeper(p, 12, events, t("srcShrine"));
    toast(t("shrineToast", { hp: p.hp, maxHp: p.maxHp }));
    renderMap();
  });
  roomOption("dice", t("smash"), t("smashSub"), () => {
    if (roll < 0.6) {
      const rare = draftChoices(state.rng, 1, true)[0];
      p.deck.push(rare);
      state.stats.cardsDrafted++;
      toast(t("smashWin", { name: cardDisplayName(rare) }));
    } else {
      p.hp = Math.max(1, p.hp - 9);
      toast(t("smashLose"));
      sfx.hit();
    }
    renderMap();
  });
  roomOption("walk", t("walkAway"), t("walkSub"), () => renderMap());
}

/* -------------------------------------------------------------------- end */
function showEnd(won) {
  state.endWon = won;
  const p = state.player;
  const s = state.stats;
  $("end-title").textContent = t(won ? "endWinTitle" : "endLoseTitle");
  $("end-art").innerHTML = iconSvg(won ? "lantern" : "grave", "icon room-icon");
  $("end-text").innerHTML = t(won ? "endWinText" : "endLoseText");
  $("btn-again").textContent = t("newRun");
  $("end-stats").innerHTML = [
    t("statBattles", { n: s.battlesWon }), t("statElites", { n: s.elites }),
    t("statDeck", { n: p.deck.length }), t("statDrafted", { n: s.cardsDrafted }),
    t("statGold", { n: s.goldEarned }), t("statRelics", { n: p.relics.length }),
    `HP: ${p.hp}/${p.maxHp}`, t("seed", { seed: state.seed }),
  ].map((x) => `<span>${x}</span>`).join("");
  showScreen("end");
}

/* ---------------------------------------------------------------- overlay */
function openOverlay(title, bodyHtml, kind = null) {
  state.overlayKind = kind;
  $("overlay-title").textContent = title;
  $("overlay-body").innerHTML = bodyHtml;
  $("overlay").classList.remove("hidden");
}
function closeOverlay() {
  $("overlay").classList.add("hidden");
  state.overlayPick = null;
  state.overlayKind = null;
}

/** Deck viewer; with onPick it becomes a card picker (upgrade / remove). */
function openDeckOverlay(title, onPick = null, filter = null) {
  const p = state.player;
  const counts = { attack: 0, skill: 0, power: 0 };
  for (const card of p.deck) counts[CARD_LIBRARY[card.id].type]++;
  const sorted = [...p.deck].sort((a, b) =>
    cardDef(a).cost - cardDef(b).cost || cardDisplayName(a).localeCompare(cardDisplayName(b)));
  openOverlay(title || t("deckTitle", { n: p.deck.length }),
    `<div class="deck-summary">${t("deckSummary", { a: counts.attack, s: counts.skill, p: counts.power })}` +
    (onPick ? t("clickChoose") : "") + `</div><div class="deck-grid"></div>`,
    onPick ? "pick" : "deck");
  const grid = document.querySelector(".deck-grid");
  for (const card of sorted) {
    const el = cardElement(card);
    if (filter && !filter(card)) el.style.opacity = "0.35";
    if (onPick && (!filter || filter(card))) {
      el.style.cursor = "pointer";
      el.addEventListener("click", () => onPick(card));
    }
    grid.appendChild(el);
  }
}

function openHelp() {
  openOverlay(t("helpTitle"), t("helpHtml"), "help");
}

function openMapOverlay() {
  const { lines, nodes } = mapBoardHtml(false);
  openOverlay(t("mapTitle"),
    `<div id="map-board" class="overlay-map-board"><svg id="map-lines" preserveAspectRatio="none">${lines}</svg>` +
    `<div id="map-nodes">${nodes}</div></div>` +
    `<div id="map-legend">${Object.entries(ROOM_TYPES).map(([type, r]) =>
      `<span>${iconSvg(r.icon, "icon legend-icon")} ${roomLabel(type)}</span>`).join("")}</div>`, "map");
}

/* ------------------------------------------------------------------ input */
function aimStep(dir) {
  const b = state.battle;
  if (!b || !state.selectedCard) return;
  const alive = b.enemies.filter((e) => e.hp > 0);
  if (!alive.length) return;
  let idx = alive.findIndex((e) => e.uid === state.aimedUid);
  idx = (idx + dir + alive.length) % alive.length;
  state.aimedUid = alive[idx].uid;
  renderBattle();
}

document.addEventListener("keydown", (event) => {
  const overlayOpen = !$("overlay").classList.contains("hidden");
  if (event.key === "Escape") {
    if (overlayOpen) closeOverlay();
    else if (state.burnMode) { state.burnMode = false; setLog(""); renderBattle(); }
    else if (state.selectedCard) { state.selectedCard = null; state.aimedUid = null; renderBattle(); }
    return;
  }
  if (overlayOpen) return;
  const key = event.key.toLowerCase();
  if (key === "d") { openDeckOverlay(); return; }
  if (key === "h") { openHelp(); return; }
  if (key === "m") { if (state.screen === "map") return; openMapOverlay(); return; }
  if (state.screen === "title" && (event.key === "Enter" || event.key === " ")) {
    event.preventDefault(); startFromTitle(); return;
  }
  if (state.screen !== "battle") return;
  if (event.key === " " || key === "e") { event.preventDefault(); endTurn(); return; }
  if (key === "r") { doDial(); return; }
  if (key === "b") { toggleBurnMode(); return; }
  if (event.key === "ArrowLeft") { aimStep(-1); return; }
  if (event.key === "ArrowRight") { aimStep(1); return; }
  if (event.key === "Enter" && state.selectedCard) {
    const target = state.battle.enemies.find((e) => e.uid === state.aimedUid);
    if (target) playSelectedOn(target);
    return;
  }
  const num = Number.parseInt(event.key, 10);
  if (num >= 1 && num <= 9) {
    const card = state.battle.hand[num - 1];
    if (card) clickHandCard(card);
  }
});

function startFromTitle() {
  newRun(Math.floor(Math.random() * 900000) + 100000);
  renderMap();
  toast(t("chooseRoom"));
}

function makeBubbles() {
  const wrap = $("bubbles");
  for (let i = 0; i < 26; i++) {
    const bubble = document.createElement("span");
    bubble.className = "bubble";
    const size = 5 + Math.random() * 17;
    bubble.style.width = bubble.style.height = `${size}px`;
    bubble.style.left = `${Math.random() * 100}%`;
    bubble.style.animationDuration = `${9 + Math.random() * 14}s`;
    bubble.style.animationDelay = `${-Math.random() * 18}s`;
    wrap.appendChild(bubble);
  }
  const plankton = $("plankton");
  for (let i = 0; i < 22; i++) {
    const mote = document.createElement("span");
    mote.className = "mote";
    const size = 1.5 + Math.random() * 2.8;
    mote.style.width = mote.style.height = `${size}px`;
    mote.style.left = `${Math.random() * 100}%`;
    mote.style.top = `${Math.random() * 100}%`;
    mote.style.animationDuration = `${2.6 + Math.random() * 4.5}s`;
    mote.style.animationDelay = `${-Math.random() * 6}s`;
    if (Math.random() < 0.22) mote.classList.add("warm");
    plankton.appendChild(mote);
  }
}

/* ------------------------------------------------- screenshot scene setup */
/** ?scene=battle|map|reward|deck|boss jumps to a rich mid-run moment (for
 *  screenshots and quick testing). Without it, the title screen opens. */
function setupScene(scene) {
  newRun(20261213);
  const p = state.player;
  p.hp = 48; p.gold = 164;
  p.relics = ["sharkTooth", "coralArmor", "pearlHeart"];
  p.deck.push(makeCard("anchorDrop"), makeCard("brineSplash"), makeCard("prismLens"),
    makeCard("riptide"), makeCard("secondWind"), makeCard("barnacleShell", true));
  if (scene === "map") {
    const path = [state.map.floors[0][0], state.map.floors[1][1] || state.map.floors[1][0],
      state.map.floors[2][0], state.map.floors[3][0]];
    for (const node of path) state.visited.add(node.id);
    state.currentRoomId = path[path.length - 1].id;
    renderMap();
    return;
  }
  if (scene === "boss") {
    state.currentRoomId = state.map.floors[8][0].id;
    state.visited.add(state.currentRoomId);
    startBattle("boss", 8);
    const b = state.battle;
    b.enemies[0].hp = 134;
    b.enemies[0].brine = 4;
    b.enemies[0].vulnerable = 1;
    b.enemies[0].charging = true;
    b.enemies[0].intent = { kind: "charge", label: "Inhales the sea…", chargeNext: "SWALLOW THE LIGHT" };
    b.hand = [makeCard("supernova"), makeCard("mirrorShield"), makeCard("tideGuard", true),
      makeCard("leviathanBite"), makeCard("lampOil")];
    b.block = 11; b.radiance = 2; b.energy = 3;
    setLog(t("sceneBossLog"));
    b.light = 8;
    renderBattle();
    return;
  }
  state.map.floors[4][0].type = scene === "reward" ? "elite" : "battle";
  state.currentRoomId = state.map.floors[4][0].id;
  state.visited.add(state.currentRoomId);
  startBattle(scene === "reward" ? "elite" : "battle", 4);
  const b = state.battle;
  if (scene === "reward") {
    for (const enemy of b.enemies) enemy.hp = 0;
    b.over = true; b.won = true;
    showReward();
    return;
  }
  // A lively mid-battle: two intents to read, statuses ticking, combo in hand.
  if (b.enemies[0]) { b.enemies[0].hp = Math.ceil(b.enemies[0].maxHp * 0.62); b.enemies[0].brine = 3; b.enemies[0].vulnerable = 1; }
  if (b.enemies[1]) { b.enemies[1].hp = Math.ceil(b.enemies[1].maxHp * 0.8); b.enemies[1].block = 6; }
  b.hand = [makeCard("focusBeam"), makeCard("igniteMark"), makeCard("shadowRiposte"),
    makeCard("boilBrine"), makeCard("coronaFall")];
  b.block = 8; b.radiance = 1; b.energy = 3; b.turn = 3;
  b.light = 6; // LIT: 3 lit / 2 dark — the Light Window showcase
  if (scene === "dim") b.light = 2; // DIM: only the leftmost card is lit
  if (scene === "burn") { state.burnMode = true; setLog(t("burnPick")); }
  else if (scene === "window" || scene === "dim") setLog(t("windowHint"));
  else setLog("");
  renderBattle();
  if (scene === "deck") openDeckOverlay();
}

/* ------------------------------------------------------------------- boot */
$("btn-start").addEventListener("click", startFromTitle);
$("btn-again").addEventListener("click", startFromTitle);
$("btn-endturn").addEventListener("click", endTurn);
$("btn-dial").addEventListener("click", doDial);
$("btn-burn").addEventListener("click", toggleBurnMode);
$("keeper-art").addEventListener("click", toggleBurnMode);
$("btn-skip-reward").addEventListener("click", () => renderMap());
$("btn-deck").addEventListener("click", () => openDeckOverlay());
$("btn-map").addEventListener("click", () => {
  if (state.screen === "map") return;
  openMapOverlay();
});
$("btn-help").addEventListener("click", openHelp);
$("btn-close-overlay").addEventListener("click", closeOverlay);
$("overlay").addEventListener("click", (event) => {
  if (event.target === $("overlay")) closeOverlay();
});
$("btn-sound").addEventListener("click", () => {
  state.soundOn = !state.soundOn;
  renderHudButtons();
  if (state.soundOn) sfx.coin();
});

function renderHudButtons() {
  $("btn-deck").innerHTML = iconSvg("deck", "icon btn-icon") + ` ${t("deck")} <kbd>D</kbd>`;
  $("btn-map").innerHTML = iconSvg("map", "icon btn-icon") + ` ${t("map")} <kbd>M</kbd>`;
  $("btn-sound").innerHTML = iconSvg(state.soundOn ? "sound" : "mute", "icon btn-icon")
    + " " + t(state.soundOn ? "sound" : "muted");
  $("btn-help").innerHTML = `${t("help")} <kbd>H</kbd>`;
  $("btn-lang").title = t("langTitle");
  for (const el of document.querySelectorAll("#btn-lang [data-lang-opt]")) {
    el.classList.toggle("lang-active", el.dataset.langOpt === getLang());
  }
}

function renderLegend() {
  document.querySelector(".map-panel #map-legend").innerHTML =
    Object.entries(ROOM_TYPES).map(([type, r]) =>
      `<span>${iconSvg(r.icon, "icon legend-icon")} ${roomLabel(type)}</span>`).join("");
}

/** Every static string in index.html, in the current language. */
function applyStaticI18n() {
  document.documentElement.lang = getLang() === "zh" ? "zh-CN" : "en";
  document.title = t("docTitle");
  $("game-subtitle").textContent = t("subtitle");
  $("hud-hp").title = t("hudHealth");
  $("hud-gold").title = t("hudGold");
  $("hud-floor").title = t("hudAscent");
  $("hud-seed").title = t("hudSeedTitle");
  $("hud-relics").title = t("hudRelics");
  $("title-tagline").textContent = t("tagline");
  $("title-howto").innerHTML = t("howto");
  $("rule-oil").textContent = t("ruleOil");
  $("rule-draw").textContent = t("ruleDraw");
  $("rule-kindle").textContent = t("ruleKindle");
  $("rule-intents").textContent = t("ruleIntents");
  $("btn-start").textContent = t("begin");
  $("title-keys").innerHTML = t("keysLine");
  $("map-title-text").textContent = t("mapTitle");
  $("map-note").textContent = t("mapNote");
  $("light-label").textContent = t("lightLabel");
  $("light-bar").title = t("lightTitle");
  $("keeper-name").textContent = t("keeper");
  $("pile-draw").title = t("drawPile");
  $("pile-discard").title = t("discardPile");
  $("draw-label").textContent = t("draw");
  $("discard-label").textContent = t("discard");
  $("energy-orb").title = t("oilTitle");
  $("oil-label").textContent = t("oil");
  $("endturn-label").textContent = t("endTurn");
  $("dial-label").textContent = t("dialLamp");
  $("dial-sub").textContent = t("dialLampSub");
  $("burn-label").textContent = t("burnCard");
  $("burn-sub").textContent = t("burnCardSub");
  $("keeper-art").title = `${t("burnCard")} — ${t("burnCardSub")}`;
  $("btn-close-overlay").innerHTML = `${t("close")} <kbd>Esc</kbd>`;
  $("rotate-hint-text").textContent = t("rotateHint");
  $("btn-rotate-dismiss").textContent = t("rotateDismiss");
  renderHudButtons();
  renderLegend();
}

/** Re-render whatever is on screen after a language switch (no reload). */
function rerenderCurrent() {
  applyStaticI18n();
  updateHud();
  if (!$("overlay").classList.contains("hidden")) {
    if (state.overlayKind === "help") openHelp();
    else if (state.overlayKind === "map") openMapOverlay();
    else if (state.overlayKind === "deck") openDeckOverlay();
    // "pick" overlays keep their callbacks; their cards re-render next open.
  }
  if (state.screen === "map") renderMap();
  else if (state.screen === "battle" && state.battle) {
    $("battle-banner").textContent = battleBannerText();
    if (state.battle.turn <= 1 && !state.battle.over && state.battle.cardsPlayed === 0
        && state.stats.battlesWon === 0 && state.battleKind === "battle") {
      setLog(t("battleHint"));
    }
    if (state.burnMode) setLog(t("burnPick"));
    renderBattle();
  } else if (state.screen === "reward" && state.reward) renderReward();
  else if (state.screen === "room" && state.roomRender) state.roomRender();
  else if (state.screen === "end") showEnd(state.endWon);
}

$("btn-lang").addEventListener("click", () => {
  setLang(getLang() === "zh" ? "en" : "zh");
  rerenderCurrent();
});

/* Portrait phones: a dismissible rotate hint; the game stays playable. */
function updateRotateHint() {
  const portraitPhone = window.innerWidth < 560 && window.innerHeight > window.innerWidth;
  const dismissed = sessionStorage.getItem("lanternfall-rotate-dismissed") === "1";
  $("rotate-hint").classList.toggle("hidden", !portraitPhone || dismissed);
}
$("btn-rotate-dismiss").addEventListener("click", () => {
  sessionStorage.setItem("lanternfall-rotate-dismissed", "1");
  updateRotateHint();
});
window.addEventListener("resize", updateRotateHint);
window.addEventListener("orientationchange", updateRotateHint);
makeBubbles();
applyStaticI18n();
updateRotateHint();
newRun(20261213);
const scene = new URLSearchParams(window.location.search).get("scene");
if (scene) setupScene(scene);
else showScreen("title");
