// Lanternfall — Keeper of the Drowned Light.
// Screen flow, rendering and input. Rules live in battle.js, content in
// cards.js / enemies.js, the tower layout in map.js, art in art.js.

import { CARD_LIBRARY, RELIC_LIBRARY, cardDef, cardDisplayName, draftChoices,
  makeCard, makeRng, needsTarget, relicDisplayName, relicDisplayText,
  starterDeck } from "./cards.js";
import { ENEMY_LIBRARY, enemyDisplayName, intentBadge, pickEncounter, spawnEnemy } from "./enemies.js";
import { ROOM_TYPES, actOf, generateMap, reachableRooms, roomBlurb, roomLabel } from "./map.js";
import { getLang, setLang, t } from "./i18n.js";
import { burnCard, cardLightGain, checkBattleEnd, dialLimit, effectiveCost, healKeeper,
  isDarkCard, lightBonus, lightTier, litCount, newBattle, playCard,
  previewDamage, companionKind, canCrabAct, coverWithCrab, parleyStatus, parleyOffers, recruitEnemy, callCompanion, ramPreview, ramCompanion, rotateHand, runEnemyTurn, startPlayerTurn, expeditionPreview } from "./battle.js";
import { creatureSvg, iconSvg, keeperArt, keeperPortrait } from "./art.js";
import { setLightTier, setSoundEnabled, sfx, unlockAudio } from "./audio.js";
import { EXP_VERSION, CABINS, EXP_KEEPERS, keeperSpec, randomExpFlex, expDeck, newExpMap, applyTideRoutes, applyFloodRoutes, airReserve, AIR_MAX, INTEL_COST, INTEL_CAP, intelBalance, saveHaul, buyRouteIntel, applyRouteIncidents, applyGuideRoute, rememberTactics, tacticCounter, freshExp, stream, availability, moveExp, pollCard, salvageValue, recoverSalvage, carriedSalvage, extractionOffer, expeditionOutcome, haulCargo, pullWinch, canLeaveWinch, leaveWinch } from "./expedition.js";

import { EXP_VIEW, DIVE_VIEW, expLayout, diveLayout, bindExpCamera } from "./expedition-view.js";

import { gamePoint, installOrientation } from "./orientation.js";

const $ = (id) => document.getElementById(id);
const GOLD_CAP = 120;
/** Add gold capped at GOLD_CAP; returns the amount actually gained. */
function gainGold(p, amount) {
  const gained = Math.max(0, Math.min(amount, GOLD_CAP - p.gold));
  p.gold += gained;
  return gained;
}
const SCREENS = ["title", "map", "battle", "reward", "room", "end"];

const state = {
  screen: "title", seed: 0, rng: makeRng(1), player: null, map: null,
  currentRoomId: null, visited: new Set(), battle: null, battleKind: "battle",
  selectedCard: null, aimedUid: null, soundOn: true, shop: null, burnMode: false,
  reward: null, stats: null, overlayPick: null,
  roomRender: null, roomData: null, endWon: false, overlayKind: null,
  deep: 0, deepPick: 0, tutorial: false, battleFloor: 0, harvested: null, touchPreviewUid: null,
  daily: null, dailyResult: null, dailyMetaSnapshot: null, runStartedAt: null, elapsedBeforeMs: 0, endRecorded: false,
};

/* ------------------------------------------------------- meta + save (P0) */
const winchTrial = new URLSearchParams(window.location.search).get("scene")==="winch";
const guideTrial = new URLSearchParams(window.location.search).get("scene")==="guide";
const testScene = new URLSearchParams(window.location.search).get("scene") || (document.documentElement.dataset.crabDemo === "1" ? "crab-alliance" : document.documentElement.dataset.evacDemo === "1" ? "evac-ui" : document.documentElement.dataset.intelDemo === "1" ? "intel-demo" : null);
const slot = key => ["flood","atlas","ram","crew","stance-light","stance-tide","crab-alliance","evac-ui","intel-demo","knight-read"].includes(testScene) ? testScene+"-sample:"+key : winchTrial ? "winch-sample:"+key : guideTrial ? "guide-sample:"+key : key;
const META_KEY = slot("lanternfall-meta-v1");
const RUN_KEY = slot("lanternfall-run-v1");
const EXP_KEY = slot("lanternfall-threecabins-expedition-v1");
const DAILY_KEY = slot("lanternfall-daily-v1");
const EXTRACTION_KEY = slot("lanternfall-extraction-record-v1");
function extractionRecord() {
 try{return JSON.parse(localStorage.getItem(EXTRACTION_KEY))||{best:0,last:null};}
 catch{return {best:0,last:null};}
}
function recordExtraction(result,earnIntel=false) {
  const next=saveHaul(extractionRecord(),result,earnIntel);
  try{localStorage.setItem(EXTRACTION_KEY,JSON.stringify(next));return next.last.intelEarned;}catch{return 0;}
}
function intelRunKey(){return state.exp?.intelRunId||"legacy-"+state.seed;}
function intelForThisRun(record){return !!state.exp?.routeIntel||record.intelRun===intelRunKey();}
function openRouteIntel(log,e,node){
 const record=extractionRecord(),key=intelRunKey(),bought=intelForThisRun(record);
 if(!bought&&(node.id!=="e1H"||!e.firstCombat))return;
 if(bought&&node.cabin!==1)return;
 if(bought)e.routeIntel=true; // receipt also survives a reload before the map save
 const panel=document.createElement("div");panel.className="exp-intel";log.appendChild(panel);
 const title=document.createElement("strong");title.textContent=expT("航路情报","Route intelligence");panel.appendChild(title);
 const copy=document.createElement("p");panel.appendChild(copy);
 if(!bought){
  copy.textContent=expT("花 "+INTEL_COST+" 份已入库打捞，提前看三条入口的敌群与遗物仓条件。每局只换一次。","Spend "+INTEL_COST+" secured salvage to scout all three entrances and the relic cache. Once per run.");
  expButton(panel,expT("换取情报 · 库存 "+intelBalance(record),"Buy intelligence · Bank "+intelBalance(record)),()=>{
   if(state.screen!=="map"||state.exp!==e||state.currentRoomId!=="e1H"||!e.firstCombat||e.routeIntel)return;
   const next=buyRouteIntel(extractionRecord(),key);
   if(!next)return;
   try{localStorage.setItem(EXTRACTION_KEY,JSON.stringify(next));}catch{toast(expT("未能保存，未扣库存。","Could not save. Nothing was spent."));return;}
   e.routeIntel=true;renderMap();
  },intelBalance(record)<INTEL_COST,"exp-title-secondary");
  return;
 }
 copy.textContent=expT("报告来自这局的实际敌群，不会改变房间、敌人或奖励。","This report uses the actual encounter rolls. It does not change rooms, enemies, or rewards.");
 const list=document.createElement("ul");
 for(const id of ["e1L1","e1C1","e1R1"]){
  const room=state.map.nodes.get(id);if(!room)continue;
  const names=expEncounterIds(room,"battle").map(allyName).join("、");
  const item=document.createElement("li");item.textContent=expName(room)+"："+names;list.appendChild(item);
 }
 const cache=state.map.nodes.get("e1R4");
 if(cache?.expKind==="relic"){
  const item=document.createElement("li");item.textContent=expName(cache)+expT("：有遗物，需先完成吊索打捞。",": Relics; finish the winch job first.");list.appendChild(item);
 }
 panel.appendChild(list);
}
const runKey=()=>state.exp?EXP_KEY:RUN_KEY;
/** Daily modifiers rotate by UTC day number (see dailyInfoFor). */
const DAILY_MODIFIERS = ["dimStart", "doubleShift", "extraElite",
  "blazingStart", "ironKeeper", "glassKeeper"];
const modifierName = (id) => t("mod" + id[0].toUpperCase() + id.slice(1));
const modifierDesc = (id) => t("mod" + id[0].toUpperCase() + id.slice(1) + "Desc");
/** FNV-1a + avalanche: stable string -> uint32 seed across sessions. */
function hashSeed(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  h ^= h >>> 16; h = Math.imul(h, 0x7feb352d);
  h ^= h >>> 15; h = Math.imul(h, 0x846ca68b);
  h ^= h >>> 16;
  return (h >>> 0) || 1;
}
/** UTC calendar day as YYYYMMDD — the daily challenge identity. */
function utcDateKey(date = new Date()) {
  return `${date.getUTCFullYear()}${String(date.getUTCMonth() + 1).padStart(2, "0")}` +
    String(date.getUTCDate()).padStart(2, "0");
}
function dateKeyToUtcMs(key) {
  return Date.UTC(+key.slice(0, 4), +key.slice(4, 6) - 1, +key.slice(6, 8));
}
function shiftDateKey(key, days) {
  return utcDateKey(new Date(dateKeyToUtcMs(key) + days * 86400000));
}
/** Everything about a day's challenge derives from its YYYYMMDD key:
 *  hashed seed (map / drops / boss) + modifier rotating by day number. */
function dailyInfoFor(dateKey = utcDateKey()) {
  const seed = hashSeed(`Lanternfall:${dateKey}`);
  const dayNumber = Math.floor(dateKeyToUtcMs(dateKey) / 86400000);
  const modifier = DAILY_MODIFIERS[((dayNumber % DAILY_MODIFIERS.length)
    + DAILY_MODIFIERS.length) % DAILY_MODIFIERS.length];
  const bossId = makeRng(hashSeed(`Lanternfall:${dateKey}:boss`))() < 0.5
    ? "maw" : "fallenKeeper";
  return { dateKey, seed, modifier, bossId };
}
function defaultDailyMeta() {
  return { dailyBest: 0, bestDate: null, streak: 0,
    officialDate: null, officialCompletedDate: null,
    lastCompletedDate: null, lastScore: null };
}
function loadDailyMeta() {
  try {
    const raw = localStorage.getItem(DAILY_KEY);
    if (raw) return { ...defaultDailyMeta(), ...JSON.parse(raw) };
  } catch { /* private mode / corrupt */ }
  return defaultDailyMeta();
}
function saveDailyMeta(dailyMeta) {
  try { localStorage.setItem(DAILY_KEY, JSON.stringify(dailyMeta)); } catch { /* ignore */ }
}
/** Independent deterministic stream for one daily subsystem (reward draft,
 *  shop stock, a room's encounter...), so drops stay fixed for the day
 *  regardless of the route taken or rng spent elsewhere. */
function dailyStream(label) {
  return makeRng(hashSeed(`Lanternfall:${state.daily.dateKey}:${label}`));
}
function currentElapsedMs() {
  return state.elapsedBeforeMs
    + (state.runStartedAt ? Math.max(0, Date.now() - state.runStartedAt) : 0);
}
function formatElapsed(ms) {
  const sec = Math.floor(ms / 1000);
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`;
}
const RELIC_UNLOCKS = { // window relics unlock from lifetime meta stats
  crackedLens: (m) => m.stats.battlesWon >= 1,
  brassDial: (m) => m.stats.dials >= 3,
  charredWick: (m) => m.stats.crossings >= 5,
  abyssPrism: (m) => m.stats.darkPlays >= 5,
  keeperWatch: (m) => m.stats.blazing >= 3,
  sunkenOil: (m) => m.stats.burns >= 1,
  reverseCompass: (m) => m.stats.dials >= 8,
  phosphorLamp: (m) => m.stats.darkPlays >= 15,
  nightStove: (m) => m.stats.battlesWon >= 5,
  moonEye: (m) => m.stats.bossKills >= 1 || m.stats.crossings >= 20,
};
function defaultMeta() {
  return { tutorialDone: false, dialHintSeen: false, burnHintSeen: false,
    deepUnlocked: 0, deepBest: 0, unlockedRelics: [], honors: [],
    codex: { cards: [], enemies: [] },
    stats: { runs: 0, wins: 0, battlesWon: 0, bossKills: 0, elitesKilled: 0,
      dials: 0, burns: 0, crossings: 0, darkPlays: 0, blazing: 0 } };
}
let meta = defaultMeta();
function loadMeta() {
  try {
    const raw = localStorage.getItem(META_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      meta = { ...defaultMeta(), ...parsed,
        codex: { cards: [], enemies: [], ...(parsed.codex || {}) },
        honors: parsed.honors || [],
        stats: { ...defaultMeta().stats, ...(parsed.stats || {}) } };
    }
  } catch { /* private mode / corrupt: play with defaults */ }
  refreshUnlocks(false);
  refreshHonors(false);
}
function saveMeta() {
  try { localStorage.setItem(META_KEY, JSON.stringify(meta)); } catch { /* ignore */ }
}
function refreshUnlocks(announce = true) {
  for (const [id, cond] of Object.entries(RELIC_UNLOCKS)) {
    if (!meta.unlockedRelics.includes(id) && cond(meta)) {
      meta.unlockedRelics.push(id);
      if (announce) toast(t("unlockToast", { name: relicDisplayName(id) }));
    }
  }
  saveMeta();
}
const HONORS = [
  { id: "firstWin", icon: "lantern", cond: (m) => m.stats.wins >= 1 },
  { id: "eliteHunter", icon: "swords", cond: (m) => (m.stats.elitesKilled || 0) >= 3 },
  { id: "darkWalker", icon: "moon", cond: (m) => m.stats.darkPlays >= 20 },
];
function refreshHonors(announce = true) {
  for (const h of HONORS) {
    if (!meta.honors.includes(h.id) && h.cond(meta)) {
      meta.honors.push(h.id);
      if (announce) toast(t("honorToast", { name: t("honor" + h.id[0].toUpperCase() + h.id.slice(1)) }));
    }
  }
  saveMeta();
}
function codexSee(kind, ids) {
  let changed = false;
  for (const id of ids) if (!meta.codex[kind].includes(id)) { meta.codex[kind].push(id); changed = true; }
  if (changed) saveMeta();
}
/** Merge battle counters (dials/burns/crossings/...) into lifetime meta. */
function harvestCounters() {
  const b = state.battle;
  if (!b || !b.counters) return;
  state.harvested = state.harvested || {};
  for (const k of Object.keys(b.counters)) {
    const delta = b.counters[k] - (state.harvested[k] || 0);
    if (delta > 0) meta.stats[k] = (meta.stats[k] || 0) + delta;
    state.harvested[k] = b.counters[k];
  }
  refreshUnlocks();
  refreshHonors();
}
const serializeCard = (c) => ({ id: c.id, up: Boolean(c.up), ...(c.expId?{expId:c.expId}:{}) });
const reviveCard = (c) => Object.assign(makeCard(c.id,c.up),c.expId?{expId:c.expId}:{});
function saveRun(screen) {
  if (!state.player || !state.map || state.screen === "title" || state.screen === "end") return;
  try {
    localStorage.setItem(runKey(), JSON.stringify({
      v: 1, screen, exp: state.exp||null, expEdges: state.exp?state.map.edges:null, seed: state.seed, rngState: state.rng.getState ? state.rng.getState() : null,
      deep: state.deep, daily: state.daily, elapsedMs: currentElapsedMs(),
      player: { ...state.player, deck: state.player.deck.map(serializeCard) },
      floors: state.map.floors, currentRoomId: state.currentRoomId,
      visited: [...state.visited], stats: state.stats, battleKind: state.battleKind,
      reward: state.reward ? { ...state.reward, choices: state.reward.choices.map(serializeCard) } : null,
      roomData: state.roomData,
      shop: state.shop ? { ...state.shop,
        cards: state.shop.cards.map((i) => ({ ...i, card: serializeCard(i.card) })) } : null,
    }));
  } catch { /* storage full / private mode */ }
}
function loadRunSave(key = RUN_KEY) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}
function clearRunSave(key = runKey()) {
  try { localStorage.removeItem(key); } catch { /* ignore */ }
}
let classicMapView = "full";

function continueRun(key = RUN_KEY) {
  const save = loadRunSave(key);
  if (!save) return;
  classicMapView = "full";
  state.exp=save.exp||null;
  if(state.exp&&!Array.isArray(state.exp.salvage))
    state.exp.salvage=(state.exp.seals||[false,false,false]).map((cleared,i)=>cleared?i+1:0);
  if(state.exp&&(state.exp.version!==EXP_VERSION||!Array.isArray(save.expEdges))){toast(expT("远征存档版本不支持","Unsupported expedition save"));return;}
  state.seed = save.seed;
  state.rng = makeRng(save.seed);
  if (save.rngState != null && state.rng.setState) state.rng.setState(save.rngState);
  state.deep = save.deep || 0;
  state.daily = save.daily || null;
  state.dailyResult = null;
  state.dailyMetaSnapshot = null;
  state.endRecorded = false;
  state.elapsedBeforeMs = save.elapsedMs || 0;
  state.runStartedAt = Date.now();
  state.player = { ...save.player, deck: save.player.deck.map(reviveCard) };
  const oldRole=state.exp&&keeperSpec(state.exp.keeper);
  if(oldRole&&!state.exp.roleKit){
    if(!state.player.deck.some(c=>c.id===oldRole.card))state.player.deck.push(Object.assign(makeCard(oldRole.card),{expId:"role-"+oldRole.id}));
    state.exp.roleKit=1;
  }
  state.player.gold = Math.min(state.player.gold || 0, GOLD_CAP);
  // Migrate pre-15-floor / malformed saves: regenerate the tower and
  // re-seat the player at the proportional depth, keeping deck/HP/gold.
  const floorsOk = Array.isArray(save.floors) && save.floors.length === 15
    && save.floors.flat().length === 27 // 三舱27节点图; older maps regenerate
    && save.floors.every((row) => Array.isArray(row) && row.length
      && row.every((n) => n && n.id && Number.isFinite(n.floor) && Number.isFinite(n.x)
        && Array.isArray(n.next) && ROOM_TYPES[n.type]));
  if(state.exp){
    state.map=applyTideRoutes({floors:save.floors,nodes:new Map(save.floors.flat().map(n=>[n.id,n])),edges:save.expEdges,expVersion:EXP_VERSION},save.seed);
    if(state.exp.floodline)applyFloodRoutes(state.map,save.seed);
    state.currentRoomId=save.currentRoomId;state.visited=new Set(save.visited);
  } else if (floorsOk) {
    state.map = { floors: save.floors,
      nodes: new Map(save.floors.flat().map((n) => [n.id, n])) };
    state.currentRoomId = save.currentRoomId;
    state.visited = new Set(save.visited);
  } else {
    const oldFloors = Array.isArray(save.floors) ? save.floors : [];
    const oldNode = oldFloors.flat().find((n) => n && n.id === save.currentRoomId);
    const oldDepth = oldNode ? oldNode.floor : 0;
    const depth = oldFloors.length > 1
      ? Math.min(13, Math.round((oldDepth * 13) / (oldFloors.length - 1))) : 0;
    state.map = generateMap(makeRng((save.seed || 1) ^ 0x5eed));
    state.visited = new Set();
    for (let f = 0; f <= depth; f++) state.visited.add(state.map.floors[f][0].id);
    state.currentRoomId = state.map.floors[depth][0].id;
    save.screen = "map"; save.reward = null; save.shop = null; save.roomData = null;
  }
  state.stats = { battlesWon: 0, cardsDrafted: 0, goldEarned: 0, rooms: 0,
    elites: 0, turns: 0, burns: 0, ...(save.stats || {}) };
  state.battleKind = save.battleKind || "battle";
  state.battle = null; state.tutorial = false; state.harvested = null;
  state.roomData = save.roomData || null;
  state.shop = save.shop ? { ...save.shop,
    cards: save.shop.cards.map((i) => ({ ...i, card: reviveCard(i.card) })) } : null;
  state.reward = save.reward ? { ...save.reward,
    choices: save.reward.choices.map(reviveCard) } : null;
  updateHud();
  const node = state.currentRoomId ? state.map.nodes.get(state.currentRoomId) : null;
  if (save.screen === "reward" && state.reward) renderReward();
  else if (save.screen === "room" && node) {
    if(state.exp&&["repair","clinic","air","relic","meme","circuit","tune","lamp","forge"].includes(node.expKind))renderExpRoom(node);
    else if (node.type === "rest") renderRest();
    else if (node.type === "shop") renderShop();
    else if (node.type === "treasure") renderTreasure();
    else renderMystery();
  } else renderMap();
}

/* audio: procedural engine in audio.js (zero assets) */

/* ------------------------------------------------------------------ setup */
function newRun(seed, deep = 0, opts = {}) {
  classicMapView = "full";
  state.seed = seed;
  state.exp=opts.exp?{...freshExp(),salvage:[0,0,0],keeper:keeperSpec(opts.keeper)?.id||null,ally:null,roleKit:1}:null;
  state.deep = deep;
  state.daily = opts.daily || null;
  state.dailyResult = null;
  state.dailyMetaSnapshot = null;
  state.endRecorded = false;
  state.elapsedBeforeMs = 0;
  state.runStartedAt = Date.now();
  state.rng = makeRng(seed);
  const mod = state.daily?.modifier;
  let hp = deep >= 5 ? 58 : 64;
  if (mod === "ironKeeper") hp += 10;
  if (mod === "glassKeeper") hp -= 8;
  state.player = {
    hp, maxHp: hp, gold: 99, baseEnergy: mod === "glassKeeper" ? 4 : 3,
    maxLightBonus: 0, deck: starterDeck(state.rng), relics: [],
  };
  if(opts.exp)state.player.deck=expDeck(opts.exp,state.exp.keeper);
  state.map = opts.exp?newExpMap(seed):generateMap(state.rng);
  if(state.exp&&opts.floodline){
    state.exp.floodline=true;state.exp.air=AIR_MAX;
    state.exp.intelRunId=globalThis.crypto?.randomUUID?.()||seed+"-"+state.runStartedAt+"-"+Math.random().toString(36).slice(2);
    applyFloodRoutes(state.map,seed);
  }
  if (deep >= 2 || mod === "extraElite") { // one extra Elite on floor 4
    const row = state.map.floors[4];
    if (!row.some((n) => n.type === "elite")) row[0].type = "elite";
  }
  state.currentRoomId = opts.exp?"e1H":null;
  state.visited = new Set(opts.exp?["e1H"]:[]);
  state.battle = null;
  state.stats = { battlesWon: 0, cardsDrafted: 0, goldEarned: 0, rooms: 0,
    elites: 0, turns: 0, burns: 0 };
  updateHud();
}

function showScreen(name) {
  state.screen = name;
  for (const s of SCREENS) $("screen-" + s).classList.toggle("hidden", s !== name);
  const home=$("btn-run-home");
  home.hidden=!["map","room","reward"].includes(name);
  home.textContent=getLang()==="zh"?"返回主菜单":"Main menu";
  updateHud();
}

function updateHud() {
  const p = state.player;
  if (!p) return;
  $("hud-hp").textContent = `HP ${p.hp}/${p.maxHp}`;
  $("hud-gold").textContent = `◉ ${p.gold}`;
  const node = state.currentRoomId ? state.map.nodes.get(state.currentRoomId) : null;
  $("hud-floor").textContent = state.exp&&node ? CABINS[node.cabin-1].name[getLang()]+" · "+expName(node) : node
    ? `${getLang() === "zh" ? `第${actOf(node.floor)}段` : `Act ${actOf(node.floor)}`} · ${t("ascent", { floor: node.floor + 1 })} · ${roomLabel(node.type)}`
    : t("floodedDoor");
  $("hud-seed").textContent = state.daily
    ? t("dailyChip", { date: state.daily.dateKey, modifier: modifierName(state.daily.modifier) })
    : t("seed", { seed: state.seed })
      + (state.deep > 0 ? ` · ${t("deepChip", { n: state.deep })}` : "");
  $("hud-relics").innerHTML = p.relics.map((id) =>
    `<span class="relic" title="${relicDisplayName(id)}: ${relicDisplayText(id)}">${iconSvg(RELIC_LIBRARY[id].icon)}</span>`).join("");
}

let toastTimer = null;

/* Single-tap large card preview (shop / reward / deck): tap card -> big
   readable card, confirm via the action button, tap backdrop to close. */
function openCardZoom(card, { actionLabel = null, onAction = null, disabled = false } = {}) {
  closeCardZoom();
  const back = document.createElement("div");
  back.id = "card-zoom";
  const box = document.createElement("div");
  box.className = "card-zoom-box";
  const el = cardElement(card);
  el.classList.add("card-zoom-card");
  box.appendChild(el);
  if (actionLabel) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "big-btn card-zoom-action";
    btn.textContent = actionLabel;
    btn.disabled = disabled;
    btn.addEventListener("click", () => { closeCardZoom(); if (onAction) onAction(); });
    box.appendChild(btn);
  }
  const hint = document.createElement("p");
  hint.className = "card-zoom-hint";
  hint.textContent = getLang() === "zh" ? "点空白处关闭" : "Tap outside to close";
  box.appendChild(hint);
  back.appendChild(box);
  back.addEventListener("click", (ev) => { if (ev.target === back) closeCardZoom(); });
  document.body.appendChild(back);
}
function closeCardZoom() { document.getElementById("card-zoom")?.remove(); }

function toast(message) {
  const el = $("toast");
  el.textContent = message;
  el.classList.remove("hidden");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add("hidden"), 2400);
}

/* ------------------------------------------------------------------- map */
/* Separate Expedition mode: classic, daily, and deployed saves are untouched. */
const expT=(zh,en)=>getLang()==="zh"?zh:en;
const expName=n=>n?.name?.[getLang()]||"";
const expRng=(name,id=state.currentRoomId||"start")=>stream(state.seed,name+":"+id);
function expButton(parent,label,fn,disabled=false,cls="secondary-btn"){
 const b=document.createElement("button");b.type="button";b.className=cls;b.textContent=label;b.disabled=disabled;
 b.addEventListener("click",fn);parent.appendChild(b);return b;
}
function openExpStart(){
 openOverlay(expT("选择远征角色","Choose a keeper"),'<div id="exp-role-choices" class="exp-role-choices"></div>',"exp-keeper");
 const parent=$("exp-role-choices");
 const note=document.createElement("p");note.className="exp-role-note";
 note.textContent=expT("只选角色特性。起手牌由系统随机发放。","Choose a trait only. Starting cards are dealt at random.");
 for(const role of EXP_KEEPERS){
  const b=expButton(parent,"",()=>startExpWith(role.id),false,"exp-role-card role-"+role.id);
  b.setAttribute("aria-label",role.name[getLang()]+": "+role.trait[getLang()]);
  const mark=document.createElement("span");mark.className="exp-role-portrait";mark.innerHTML=keeperPortrait(role.id);
  const name=document.createElement("strong");name.textContent=role.name[getLang()];
  const tag=document.createElement("small");tag.textContent=role.tag[getLang()]+" · "+cardDisplayName({id:role.card});
  const trait=document.createElement("span");trait.className="exp-role-trait";trait.textContent=role.trait[getLang()];
  b.append(mark,name,tag,trait);
 }
 parent.appendChild(note);
}
function startExpWith(keeper){
 if(!keeperSpec(keeper))return;
 const params=new URLSearchParams(window.location.search),specified=Number(params.get("seed"));
 const seed=Number.isInteger(specified)&&specified>0&&specified<=4294967295?specified:Math.floor(Math.random()*900000)+100000;
 closeOverlay();
 newRun(seed,0,{exp:randomExpFlex(seed),keeper,floodline:true});meta.stats.runs++;saveMeta();renderMap();
 toast(expT("已随机发放起始牌组","Random starting deck dealt"));
}
function returnRunHome(){
 if(!state.player||!["map","room","reward"].includes(state.screen))return;
 saveRun(state.screen);
 closeOverlay();showScreen("title");renderTitle();
}
function expTitle(){
 const wrap=$("exp-title");if(!wrap)return;
 wrap.innerHTML="";const saved=loadRunSave(EXP_KEY);
 if(saved){
  const current=saved.floors?.flat().find(n=>n.id===saved.currentRoomId),d=current?.cabin??1;
  const role=keeperSpec(saved.exp?.keeper);
  const resume=expButton(wrap,expT("继续远征","Continue expedition"),()=>continueRun(EXP_KEY),false,"big-btn exp-resume");
  const resumeLabel=document.createElement("span");resumeLabel.textContent=resume.textContent;resume.textContent="";
  const resumeDetail=document.createElement("small");
  resumeDetail.textContent=expT("第 "+d+" 舱","Cabin "+d)+(role?" · "+role.name[getLang()]:"");
  resume.append(resumeLabel,resumeDetail);
  expButton(wrap,expT("另开远征…","New expedition…"),()=>{
   openOverlay(expT("替换远征进度？","Replace expedition progress?"),'<div id="exp-confirm"></div>',"exp-confirm");
   expButton($("exp-confirm"),expT("确认新开","Confirm new run"),openExpStart,false,"big-btn");
  },false,"exp-title-secondary");
 }else expButton(wrap,expT("开始三舱远征","Start Three Cabins"),openExpStart,false,"big-btn");
 const record=extractionRecord();
 if(record.last){
  const summary=document.createElement("span");summary.className="exp-record";
  const head=document.createElement("strong");head.textContent=expT("远征记录","Expedition record");
  const route=document.createElement("span");
  const tag=record.last.outcome==="extracted"?expT("已撤离","Extracted"):record.last.outcome==="cleared"?expT("已通关","Cleared"):expT("已折返失败","Lost");
  route.textContent=tag+" · "+expT("带回 "+record.last.secured+" / "+record.last.held,"Secured "+record.last.secured+" / "+record.last.held);
  const best=document.createElement("small");best.textContent=expT("单局最高 "+record.best,"Best in one run "+record.best);
  summary.append(head,route,best);
  const bank=document.createElement("small");
  bank.textContent=expT("情报库存 "+intelBalance(record)+" / "+INTEL_CAP,"Intel bank "+intelBalance(record)+" / "+INTEL_CAP);
  summary.appendChild(bank);
  wrap.appendChild(summary);
 }
 if(testScene==="intel-demo")expButton(wrap,expT("单独试玩 · 骑士读招","Practice · Knight reads"),()=>{
  window.location.search="?scene=knight-read";
 },false,"exp-title-secondary");
}
const expLane=branch=>branch==="L"?expT("维修","Repair"):branch==="C"?expT("构筑","Build"):expT("夺宝","Raid");
const expIcons={hub:"✦",gate:"⊡",exit:"◆",battle:"×",elite:"♦",repair:"+",clinic:"+",air:"+",rest:"+",relic:"✧",circuit:"ϟ",tune:"◇",lamp:"☼",forge:"⚒",mystery:"?",meme:"?"};
function renderExpMap(){
 const e=state.exp,node=state.map.nodes.get(state.currentRoomId),c=node.cabin,root=$("exp-root");
 root.querySelector(".exp-chart")?.expDispose?.();
 root.innerHTML="";root.hidden=false;root.classList.toggle("exp-logbook",Boolean(e.floodline));$("classic-map").hidden=true;
 const incident=e.floodline?null:applyRouteIncidents(state.map,e,state.seed,node.id);
 applyGuideRoute(state.map,e,node.id);
 const view=e.floodline?DIVE_VIEW:EXP_VIEW;
 const {points,chambers,edges}=e.floodline?diveLayout(state.map):expLayout(state.map);
 const trail=new Set(e.trail||[]);
 const ac=n=>availability(state.map,e,state.player,node.id,n.id);
 const toolbar=document.createElement("div");toolbar.className="exp-chart-toolbar";root.appendChild(toolbar);
 const intro=document.createElement("div");intro.className="exp-chart-heading";
 const overline=document.createElement("span");overline.textContent=expT("三舱远征","THREE CABINS");if(!e.floodline)intro.appendChild(overline);
 const title=document.createElement("h2");title.className="exp-chart-title";
 title.textContent=e.floodline?expT("沉塔潜航","Floodline chart"):expT("沉塔航图","Dive chart");intro.appendChild(title);toolbar.appendChild(intro);
 const cargo=document.createElement("span");cargo.className="exp-cargo-chip";
 cargo.textContent=expT("未入库 ","Unsecured ")+carriedSalvage(e);toolbar.appendChild(cargo);
 if(e.floodline){
  const air=document.createElement("span");air.className="exp-air"+(airReserve(e)<2?" low":"");
  air.textContent=expT("氧气 ","Oxygen ")+airReserve(e)+"/"+AIR_MAX;toolbar.appendChild(air);
 }
 const controls=document.createElement("div");controls.className="exp-chart-actions";toolbar.appendChild(controls);
 const control=(text,desc)=>{const b=expButton(controls,text,()=>{},false,"exp-chart-control");b.title=desc;b.setAttribute("aria-label",desc);return b;};
 const buttons={minus:control("−",expT("缩小","Zoom out")),plus:control("+",expT("放大","Zoom in")),
  reset:control(expT("全图","Fit"),expT("显示三舱全图","Fit all three cabins")),
  focus:control(expT("定位","Locate"),expT("定位当前位置","Locate current room"))};
 const board=document.createElement("div");board.className="exp-chart";root.appendChild(board);
 const log=e.floodline?document.createElement("aside"):null;
 if(log){
  log.className="exp-dive-log";root.appendChild(log);
  const heading=document.createElement("h3");heading.textContent=expT("潜航日志","Dive log");log.appendChild(heading);
  openRouteIntel(log,e,node);
 }
 const side=el=>log?log.appendChild(el):root.insertBefore(el,board);
 const world=document.createElement("div");world.className="exp-chart-world";board.appendChild(world);
 const NS="http://www.w3.org/2000/svg";
 const shape=(parent,name,attrs)=>{const tag=document.createElementNS(NS,name);for(const [k,v] of Object.entries(attrs))tag.setAttribute(k,v);parent.appendChild(tag);return tag;};
 const svg=shape(world,"svg",{viewBox:"0 0 "+view.width+" "+view.height,"aria-hidden":"true"});
 if(e.floodline){
  for(const [i,ch] of chambers.entries()){
   if(i===c-1)shape(svg,"rect",{x:0,y:ch.y-39,width:view.width,height:192,class:"exp-dive-active-band"});
   if(i)shape(svg,"path",{d:`M 0 ${ch.y-38} H ${view.width}`,class:"exp-dive-divider"});
   const label=document.createElement("div");label.className="exp-dive-depth"+(i+1===c?" here":"");
   label.style.top=(ch.y+50)+"px";
   const depth=document.createElement("small");depth.textContent=["040 m","120 m","260 m"][i];
   label.append(depth,CABINS[i].name[getLang()]);world.appendChild(label);
  }
  const compass=document.createElement("span");compass.className="exp-dive-compass";compass.setAttribute("aria-hidden","true");compass.textContent="✥";world.appendChild(compass);
 }else{
 const defs=shape(svg,"defs",{});
 for(const [i,col] of ["#355849","#23454c","#423845"].entries()){
  const g=shape(defs,"linearGradient",{id:"ch-depth-"+i,x1:"0",y1:"0",x2:".22",y2:"1"});
  shape(g,"stop",{offset:"0","stop-color":col,"stop-opacity":".7"});shape(g,"stop",{offset:"1","stop-color":"#101a20","stop-opacity":".65"});
 }
 const hulls=[
  "M-175 -61 Q-158 -87 -111 -94 L-79 -124 H64 L85 -103 H112 Q130 -100 138 -76 L150 -17 L130 70 Q121 98 88 112 L-59 120 Q-123 110 -154 61 Z",
  "M-174 -65 L-140 -95 L-98 -100 L-70 -116 H81 L104 -93 L132 -85 Q144 -78 144 -59 V66 L110 82 L102 113 H-99 L-134 88 L-165 81 L-174 38 Z",
  "M-175 -58 L-128 -106 L-68 -121 L-7 -116 L54 -130 L114 -114 L146 -73 L150 -21 L128 18 L141 49 L103 103 L37 122 L-47 113 L-103 127 L-145 89 Z"];
 chambers.forEach(({x,y},i)=>{
  const group=shape(svg,"g",{transform:"translate("+x+" "+y+")",class:"exp-hull-group"+(i+1===c?" here":"")});
  for(const k of [1.17,1.1,1.045])shape(group,"path",{d:hulls[i],transform:"scale("+k+")",class:"exp-contour"});
  shape(group,"path",{d:hulls[i],fill:"url(#ch-depth-"+i+")",class:"exp-hull"});
  shape(group,"path",{d:i===0?"M-150 52h25m-27 9h32m189-144h19m-19 8h25m-66 171h79":i===1?"M-160 78h69v13h29m140-165h53m-33 10h35m-41 141h20": "M-133 -78l17 -15m-12 23l23 -19m181 181l23 -14m-53 27l25 -8",class:"exp-hull-etch"});
  const n=document.createElement("div");n.className="exp-basin-label"+(i+1===c?" now":"");
  n.style.left=(x-145)+"px";n.style.top=(y-136)+"px";
  const depth=document.createElement("small");depth.textContent=["– 040 m","– 120 m","– 260 m"][i];n.appendChild(depth);
  n.append(CABINS[i].name[getLang()]||CABINS[i].name.en);world.appendChild(n);
 });
 }
 for(const edge of [...edges].sort((a,b)=>Number(!!a.transition)-Number(!!b.transition))){
  const a=state.map.nodes.get(edge.from),b=state.map.nodes.get(edge.to);
  const live=!edge.closed&&((a.id===node.id&&ac(b).ok)||(edge.both&&b.id===node.id&&ac(a).ok));
  const path=shape(svg,"path",{d:edge.path,class:"exp-route"+(live?" live":"")+
   (edge.gold?" shortcut":"")+(edge.pivot?" pivot":"")+(edge.closed?" sealed":"")+(edge.incident?" emergency":"")+(edge.transition?" descent":"")+(edge.guide?" guide":"")+(edge.shaft||edge.bypass?" shaft":"")+(edge.ring?" ring":"")+(edge.reverse?" loopback":"")+
   (trail.has(edge.from+">"+edge.to)||edge.both&&trail.has(edge.to+">"+edge.from)?" traveled":"")});
  if((live||edge.transition)&&!edge.both&&path.getTotalLength&&!edge.closed){
   const l=path.getTotalLength(),p=path.getPointAtLength(l*.55),q=path.getPointAtLength(l*.55+1);
   const yaw=Math.atan2(q.y-p.y,q.x-p.x)*180/Math.PI;
   shape(svg,"path",{d:"M-3,-3 L1,0 L-3,3",transform:"translate("+p.x+","+p.y+") rotate("+yaw+")",
    class:"exp-route-arrow"+(live?" live":"")+(edge.transition?" descent":"")+(edge.pivot?" pivot":"")});
   if(edge.gold){const txt=shape(svg,"text",{x:p.x-5,y:p.y+23,class:"exp-toll"});txt.textContent=edge.gold+" ◉";}
  }
 }
 for(const n of state.map.nodes.values()){
  const a=ac(n),is=n.id===node.id,done=state.visited.has(n.id),p=points.get(n.id),name=expName(n);
  const toll=a.ok&&a.edge.gold&&!e.paid.includes(node.id+">"+n.id);
  const travel=a.cost?expT(" · "+a.cost+" 氧"," · "+a.cost+" O₂"):"";
  const loot=salvageValue(n,e);
  const estimate=n.branch==="R"&&n.terminal&&!Number.isInteger(e.haulByCabin?.[n.cabin-1]);
  const label=name+travel+(toll?" · "+a.edge.gold+" ◉":"")+(n.haulJob?expT(" · 拉索或清场"," · Winch or fight"):
   estimate?expT(" · 打捞 "+(2*n.cabin)+"–"+(4*n.cabin)," · Salvage "+(2*n.cabin)+"–"+(4*n.cabin)):
   loot?expT(" · 打捞 "+loot," · Salvage "+loot):"");
  const b=expButton(world,"",()=>enterRoom(n),!a.ok,"exp-pin"+(a.ok?" ready":"")+(is?" is-current":"")+(done?" done":"")+
   (n.branch?" lane-"+n.branch:" main")+" kind-"+n.expKind);
  b.dataset.expRoom=n.id;b.dataset.cabin=n.cabin;b.style.left=p.x+"px";b.style.top=p.y+"px";
  b.setAttribute("aria-label",label);if(is)b.setAttribute("aria-current","location");
  const edge=state.map.edges.find(edge=>edge.from===node.id&&edge.to===n.id&&!edge.closed);
  b.title=label+(edge?.pivot?expT(" · 岔路"," · Junction"):"")+(n.branch?" · "+expLane(n.branch):"")+
   (a.reason==="gold"?expT(" · 需要 "+edge.gold+" 金"," · Requires "+edge.gold+" Gold"):"");
  const icon=document.createElement("span");icon.className="exp-pin-icon";icon.textContent=expIcons[n.expKind]||"·";b.appendChild(icon);
  const text=document.createElement("span");text.className="exp-pin-label";text.textContent=label;b.appendChild(text);
 }
 const status=document.createElement("div");status.className="exp-chart-status";side(status);
 const current=document.createElement("span");
 const role=keeperSpec(e.keeper);
 current.textContent=(role?role.name[getLang()]+" · ":"")+expT("当前位置：","You are here: ")+expName(node)+
  (e.seals[c-1]?expT(" · 已取钥匙"," · key secured"):"");status.appendChild(current);
 if(!log&&companionKind(e.ally)){const ally=document.createElement("span");ally.className="exp-ally-chip";ally.textContent=expT("队友：","Ally: ")+allyName(e.ally);status.appendChild(ally);}
 const hint=document.createElement("span");hint.className="exp-chart-key";
 hint.textContent=e.floodline?expT("舱内可折返 · 缺 1 氧扣 2 血 · 补气站仅用一次","Revisit rooms · 2 HP per missing Oxygen · refill once"):expT("金色可走 · 青色为盟友通道","Gold: available · Teal: ally passage");status.appendChild(hint);
 if(incident){
  const alert=document.createElement("div");alert.className="exp-breach";
  alert.textContent=expT("潮闸破裂 · 原通道封闭，改道不会结算跳过的房间。","Sluice breach: the original passage flooded. Reroute. Skipped rooms give no rewards.");
  side(alert);
 }
 const nearby=state.map.edges.filter(edge=>edge.from===node.id&&(!edge.transition||edge.bypass)&&!edge.closed);
 if(nearby.length){
  const choices=document.createElement("div");choices.className="exp-fork-choices";side(choices);
  const caption=document.createElement("span");caption.className="exp-choice-caption";caption.textContent=expT(log?"可前往的航点":"下一站","NEXT STOP");choices.appendChild(caption);
  for(const edge of nearby){
   const n=state.map.nodes.get(edge.to),check=ac(n),fee=edge.gold&&!e.paid.includes(edge.from+">"+edge.to)?edge.gold:0;
   const label=edge.bypass?expT("潜越守门战 · 进入下一舱","Bypass the gatekeeper · Next cabin"):
    edge.guide?expT("跟灯鱼走密道 · 直达吊索","Follow the guppy · straight to the winch"):
    edge.pivot==="salvage"?expT("压舱打捞 · 拉吊索 → 战利品仓","Pressure salvage · Winch → Cache"):
    n.expKind==="gate"?expT("前往下潜闸","Head to the dive gate"):
    n.expKind==="exit"?expT("挑战守门人","Fight the gatekeeper"):
    n.expKind==="hub"?expT("折返中央井","Return to the hub"):
    e.floodline&&state.visited.has(n.id)?expT("折返","Backtrack"):
    n.haulJob?expT("去拉索打捞 · 可以不打死守卫","Winch salvage · No kill required"):
    n.type==="elite"?expT("打精英 · 通向遗物","Fight the elite · Leads to relics"):
    ["repair","air","clinic","rest"].includes(n.expKind)?expT("去补给","Head to supplies"):
    n.expKind==="meme"||n.expKind==="mystery"?expT("去事件","Head to event"):
    n.type==="battle"?expT("去战斗","Head to battle"):expT("继续构筑","Improve your deck");
   const details=edge.bypass||edge.guide||n.expKind==="hub"||n.expKind==="exit"||edge.pivot==="salvage"||n.expKind==="gate"||n.haulJob?"":" · "+expName(n);
   const cost=fee?expT(" · "+fee+" 金"," · "+fee+" Gold"):
    check.hpLoss&&!edge.bypass?expT(" · 缺氧 −"+check.hpLoss+" 血"," · −"+check.hpLoss+" HP"):
    check.cost?expT(" · "+check.cost+" 氧"," · "+check.cost+" O₂"):"";
   const lock=check.reason==="winch"?expT(" · 需先完成吊索"," · Winch required"):check.reason==="seal"?expT(" · 需钥匙"," · Key required"):"";
   const refill=e.floodline&&!state.visited.has(n.id)&&n.id.endsWith("L2")?expT(" · 补 3 氧"," · +3 O₂"):"";
   const skip=edge.skip?expT(" · 跳过 "," · skips ")+expName(state.map.nodes.get(edge.skip)):"";
   const routeBtn=expButton(choices,label+details+cost+refill+lock+skip,()=>enterRoom(n),!check.ok,"exp-fork-choice"+(edge.pivot?" pivot":"")+(edge.guide?" guide":"")+(edge.bypass||edge.shaft?" shaft":""));
   if(log){
    const mark=document.createElement("span");mark.className="exp-route-mark";
    mark.textContent=edge.bypass?"⇣":edge.guide?"✦":expIcons[n.expKind]||"·";mark.setAttribute("aria-hidden","true");
    const routeCopy=document.createElement("span");routeCopy.className="exp-route-copy";
    const name=document.createElement("strong");name.textContent=(edge.bypass||edge.guide)?label:expName(n);
    const note=document.createElement("small");note.textContent=edge.bypass||edge.guide?expT("特殊通道","Special passage"):label;
    routeCopy.append(name,note);
    const badge=document.createElement("span");badge.className="exp-route-cost";
    badge.textContent=[cost,refill,lock,skip].map(v=>v.replace(/^ · /,"")).filter(Boolean).join(" / ")||expT("不耗氧","No oxygen");
    routeBtn.setAttribute("aria-label",label+details+cost+refill+lock+skip);
    routeBtn.textContent="";routeBtn.append(mark,routeCopy,badge);
   }
  }
 }
 const carried=carriedSalvage(e);
 const decision=document.createElement("div");decision.className="exp-extract-panel";decision.id="exp-extract-panel";
 const amount=document.createElement("strong");
 amount.textContent=expT("未入库打捞："+carried,"Unsecured salvage: "+carried);
 decision.appendChild(amount);
 const offer=extractionOffer(e,node,state.visited.has(node.id),state.player.hp);
 const desc=document.createElement("p");
 desc.textContent=offer
  ?expT("现在撤离可带回 "+offer.held+"。下一舱最多再得 "+offer.maxNext+"，但倒下会丢掉全部未入库打捞。",
        "Extract now with "+offer.held+". The next cabin adds up to "+offer.maxNext+", but defeat loses all unsecured salvage.")
  :expT("每舱最多保留一份打捞。前两舱击败守门人后可撤离；攻克最终 Boss 则直接结算。",
        "Keep one haul per cabin. The first two gatekeepers open an extraction point. The final boss secures your haul.");
 decision.appendChild(desc);if(offer||node.next.some(id=>state.map.nodes.get(id)?.cabin!==c&&ac(state.map.nodes.get(id)).ok&&!ac(state.map.nodes.get(id)).edge.bypass)) (log||root).appendChild(decision);
 if(offer)expButton(decision,expT("安全撤离 · 带回 "+offer.held,"Extract safely · Secure "+offer.held),confirmExtraction,false,"big-btn exp-extract-btn");
 for(const id of node.next){const n=state.map.nodes.get(id);if(n?.cabin!==c&&ac(n).ok&&!ac(n).edge.bypass)expButton(decision,expT("继续下潜 · 进入下一舱","Push deeper · Enter next cabin"),()=>enterRoom(n),false,"secondary-btn exp-advance");}
 if(log){
  const roster=document.createElement("div");roster.className="exp-log-roster";log.appendChild(roster);
  const head=document.createElement("h4");head.textContent=expT("随行","Crew");roster.appendChild(head);
  const id=e.ally;const row=document.createElement("div");row.className="exp-log-crew";
  row.appendChild(companionPortrait(id));
  const copy=document.createElement("div");copy.className="exp-companion-copy";
  const name=document.createElement("strong");name.textContent=id?allyName(id):expT("暂无随从","No companion");copy.appendChild(name);
  const small=document.createElement("small");small.textContent=id==="crab"&&e.floodline?expT("下一战并肩上场，每回合可夹击或护卫","Fights alongside you; pincer or cover each turn"):id?e.floodline?expT("进房前选站位 · 每战下令 1 次","Choose a stance before entering · 1 command per fight"):allyEffect(id)+expT(" · 可点名撞击"," · or a targeted ram"):
   expT("首战后，普通敌人残血时可花金币和灯油签约。","After the first battle, spend Gold and Oil to recruit wounded foes.");
  copy.appendChild(small);row.appendChild(copy);roster.appendChild(row);
  if(id&&e.floodline&&id!=="crab"){
   const st=e.crewStance==="tide"?"tide":"lamp";
   const box=document.createElement("div");box.className="exp-stance-choice";
   box.setAttribute("role","group");box.setAttribute("aria-label",expT("下场随从站位","Companion stance for next fight"));
   for(const [key,label] of [["lamp",expT("灯侧 · 呼援","Lamp side · Assist")],["tide",expT("潮侧 · 撞击","Tide side · Ram")]]){
    const select=expButton(box,label,()=>{
      if(state.screen!=="map"||state.exp!==e||!e.ally||key===st)return;
      e.crewStance=key; renderMap();
    },false,"exp-crew-btn exp-stance-btn");
    select.setAttribute("aria-pressed",String(key===st));
   }
   roster.appendChild(box);
   const help=document.createElement("p");help.className="exp-stance-note";
   help.textContent=st==="lamp"?allyEffect(id):expT("点名打 6；本回合先用暗攻给同一目标挂盐，命中蓄势重击可耗 1 盐蚀再减 4。","Deal 6 to one target. Apply Brine to that target with a dark attack this turn to spend 1 Brine and trim a charged strike by 4.");
   roster.appendChild(help);
  }
 }
 const resize=bindExpCamera(board,world,buttons,points.get(node.id),view);
 showScreen("map");resize();saveRun("map");
}
function confirmExtraction(){
 const node=state.map?.nodes.get(state.currentRoomId);
 if(state.screen!=="map"||!node)return;
 const offer=extractionOffer(state.exp,node,state.visited.has(node.id),state.player.hp);if(!offer)return;
 openOverlay(expT("确认安全撤离？","Extract safely?"),'<div id="exp-extract-confirm"></div>',"exp-extract");
 const target=$("exp-extract-confirm");
 target.innerHTML="";
 const msg=document.createElement("p");
 msg.textContent=expT("这次可带回 "+offer.held+" 份打捞。撤离会结束本局，不能回来。","Secure "+offer.held+" salvage. Extracting ends this run; you cannot return.");
 target.appendChild(msg);
 expButton(target,expT("确认撤离","Confirm extraction"),()=>{
  if(state.screen!=="map"||state.currentRoomId!==node.id||!state.visited.has(node.id)||
      !extractionOffer(state.exp,node,true,state.player.hp))return;
  closeOverlay();showEnd(false,"extracted");
 },false,"big-btn");
 expButton(target,expT("返回航图","Back to chart"),closeOverlay,false,"exp-title-secondary exp-extract-cancel");
}
function expRoomDone(node){
 if(node.terminal){
  state.exp.seals[node.cabin-1]=true;
  const delta=recoverSalvage(state.exp,node);
  if(delta)toast(expT("打捞 +"+delta+"（撤离才入库）","Salvage +"+delta+" (unsecured)"));
 }
 renderMap();
}
function renderExpRoom(node){
 if(!node)return renderMap();
 state.roomRender=()=>renderExpRoom(node);
 const p=state.player,e=state.exp,finish=(fn)=>()=>{fn?.();expRoomDone(node);};
 const rest=(n)=>()=>healKeeper(p,n,[],expT("休整","Rest"));
 const chooseUpgrade=()=>openDeckOverlay(t("chooseUpgrade"),(c)=>{c.up=true;closeOverlay();expRoomDone(node);},c=>!c.up);
 const kind=node.expKind;
 if(kind==="meme"&&!state.roomData){
   const marked=pollCard(state.seed,p.deck);
   state.roomData={echoId:marked?.expId||null};
 }
 let story=expT("这里的选择只结算一次。","This room pays out once.");
 if(kind==="meme")story=expT("留声筒反复说：把我放到下一张。标记只持续下一战。亮面净化；暗面传给右边，首次返 1 油抽 1；留在手里过回合掉 2 生命。",
  "The recorder whispers: put me on the next card. One battle only. Light clears it, Dark passes it right (+1 Oil, draw 1 once). Holding it through end turn loses 2 HP.");
 if(node.terminal)story+=expT(" 完成这里可取得钥匙与 "+salvageValue(node,e)+" 点打捞；每舱只留最高一份。"," Finish here for a key and "+salvageValue(node,e)+" salvage; only the largest haul per cabin counts.");
 roomShell(expName(node),kind==="meme"?"eye":kind==="relic"?"chest":"lantern",story);
 const opt=(zh,en,subZh,subEn,cb,disabled=false,icon="lantern")=>roomOption(icon,expT(zh,en),expT(subZh,subEn),cb,disabled);
 if(kind==="meme"){
   const card=p.deck.find(x=>x.expId===state.roomData.echoId);
   opt("封存唱片：回 6 血","Seal the recording: heal 6","不带走回声","Leave the echo behind",finish(rest(6)));
   opt("带走录音："+(card?cardDisplayName(card):"无可标牌"),"Record: "+(card?cardDisplayName(card):"no match"),"给这张实体牌加回声；不改其他同名牌","Mark this physical card, not other copies",finish(()=>{e.offered=true;e.pollution=card.expId;}),!card||e.offered,"eye");
 }else if(kind==="circuit"){
   for(const id of ["expCircuit","expFilm","expLever"]){
     const card=makeCard(id);const title=cardDisplayName(card);
     roomOption(cardDef(card).icon,title,cardDef(card).displayText,finish(()=>{card.expId="exp-loot-"+(++e.nextId);p.deck.push(card);codexSee("cards",[id]);}),p.deck.some(c=>c.id===id));
   }
 }else if(kind==="repair"||kind==="tune"){
   opt("升级一张牌","Upgrade one card","选择牌组里未升级的牌","Choose an unupgraded card",chooseUpgrade,!p.deck.some(c=>!c.up),"wrench");
   if(kind==="repair")opt("休整 +9","Heal 9","不升级","Skip the upgrade",finish(rest(9)),p.hp>=p.maxHp);
   else {
    const ids=["expCircuit","expFilm","expLever"].filter(id=>!p.deck.some(c=>c.id===id));const id=ids[0];
    if(id)opt("用普通牌换："+cardDisplayName(makeCard(id)),"Trade a common for "+cardDisplayName(makeCard(id)),"交换前先选择交出的牌","Choose the card you trade away",()=>openDeckOverlay(expT("选择要换掉的普通牌","Choose a common to exchange"),c=>{
     const at=p.deck.indexOf(c);if(at<0)return; p.deck[at]=Object.assign(makeCard(id),{expId:"exp-loot-"+(++e.nextId)});codexSee("cards",[id]);closeOverlay();expRoomDone(node);
    },c=>["common","starter"].includes(cardDef(c).rarity)),!p.deck.some(c=>["common","starter"].includes(cardDef(c).rarity)));
   }
 }else if(kind==="clinic"||kind==="air"){
   const n=kind==="clinic"?12:14;
   opt("休整 +"+n,"Heal "+n,"最多回到生命上限","Capped at max HP",finish(rest(n)),p.hp>=p.maxHp);
   if(kind==="air")opt("带盾进 Boss 战","Take a shield to the boss","开场 +6 格挡，只用一次","+6 starting Block, once",finish(()=>{e.bossBlock=6;}));
   else opt("移除一张牌","Remove one card","牌组最少保留五张","Keep at least five",()=>openDeckOverlay(t("chooseRemove"),c=>{if(p.deck.length<=5)return;p.deck.splice(p.deck.indexOf(c),1);closeOverlay();expRoomDone(node);}),p.deck.length<=5,"scissors");
 }else if(kind==="relic"){
   if(!state.roomData){const r=expRng("relic");const a=randomUnownedRelic(r),b=randomUnownedRelic(r);state.roomData={choices:[...new Set([a,b].filter(Boolean))]};saveRun("room");}
   for(const id of state.roomData.choices)roomOption(RELIC_LIBRARY[id].icon,relicDisplayName(id),relicDisplayText(id),finish(()=>grantRelic(id)));
   if(node.cabin===1||!state.roomData.choices.length)opt("拿 30 金","Take 30 Gold","受持金上限限制","Subject to gold cap",finish(()=>{state.stats.goldEarned+=gainGold(p,30);}),false,"orb");
 }else if(kind==="lamp"){
   for(const l of [3,6])opt("Boss 开局灯火 "+l,"Boss starting Light "+l,"只设置下一场 Boss 战","Boss fight only",finish(()=>{e.bossLight=l;}));
 }else if(kind==="forge"){
   const pick=(left)=>openDeckOverlay(expT("选一张未升级牌","Pick an unupgraded card"),c=>{c.up=true;left--;state.roomData={left};saveRun("room");closeOverlay();if(left&&p.deck.some(x=>!x.up))renderExpRoom(node);else expRoomDone(node);},c=>!c.up);
   const left=state.roomData?.left??2;
   opt("剩余升级 "+left,"Remaining upgrades "+left,"一次选一张","One pick at a time",()=>pick(left),!left||!p.deck.some(c=>!c.up),"wrench");
 }
 opt(node.terminal?"离开并取舱门钥匙":"离开",node.terminal?"Leave with key":"Leave","不再领取其他奖励","No other reward",finish(),false,"walk");
}

function mapBoardHtml(interactive, view = "full") {
  const reachable = new Set(reachableRooms(state.map, state.currentRoomId, state.visited));
  const cur = state.map.nodes.get(state.currentRoomId);
  const act = actOf(cur ? cur.floor : 0);
  const last = state.map.floors.length - 1;
  const focused = view === "focus";
  // Focus includes the next cabin entrance, so it cannot hide a legal exit.
  const reachableDepths = [...reachable].map(id=>state.map.nodes.get(id).floor);
  const lo = focused ? Math.min((act - 1) * 5, ...reachableDepths) : 0;
  const hi = focused ? Math.min(last, Math.max(act * 5, ...reachableDepths)) : last;
  const inView = n => n && n.floor >= lo && n.floor <= hi;
  const yOf = floor => 6 + 88 * (floor - lo) / Math.max(1, hi - lo);
  let lines = "", labels = "";
  for (let f = lo; f <= hi; f++) {
    labels += `<span class="classic-depth-tick${f === cur?.floor ? " here" : ""}" style="top:${yOf(f)}%">${String(f+1).padStart(2,"0")}</span>`;
    if (f > lo && f % 5 === 0) {
      const y = (yOf(f-1)+yOf(f))/2;
      lines += `<line class="act-line" x1="5%" x2="97%" y1="${y}%" y2="${y}%"></line>`;
    }
  }
  const drawn = new Set();
  const xOf = n => 4 + n.x*.92;
  for (const node of state.map.nodes.values()) {
    if (!inView(node)) continue;
    for (const id of node.next) {
      const next = state.map.nodes.get(id);
      if (!inView(next)) continue;
      const key = [node.id,id].sort().join("|");
      if (drawn.has(key)) continue;
      drawn.add(key);
      const live = (node.id === cur?.id && reachable.has(id)) ||
                   (id === cur?.id && reachable.has(node.id));
      const lateral = node.floor === next.floor ||
          (node.branch != null && next.branch != null && node.branch !== next.branch);
      lines += `<line class="${live ? "live" : lateral ? "cross" : ""}" x1="${xOf(node)}%" y1="${yOf(node.floor)}%" x2="${xOf(next)}%" y2="${yOf(next.floor)}%"></line>`;
    }
  }
  let nodes = "";
  for (const node of state.map.nodes.values()) {
    if (!inView(node)) continue;
    const canGo = interactive && reachable.has(node.id);
    const current = node.id === cur?.id;
    const label = expT("深度 ", "Depth ") + (node.floor+1) + " · " + roomLabel(node.type);
    const cls = ["map-node",node.type,node.type === "boss" ? "boss" : "",
      state.visited.has(node.id) ? "done" : "",current ? "current" : "",
      canGo ? "reachable" : ""].join(" ");
    const tag = canGo ? "button" : "div";
    nodes += `<${tag}${canGo ? ' type="button"' : ""} class="${cls}" data-room="${node.id}" data-depth="${node.floor+1}"${current ? ' aria-current="location"' : ""} aria-label="${label}" title="${label}: ${roomBlurb(node.type)}" style="left:${xOf(node)}%;top:${yOf(node.floor)}%">${iconSvg(ROOM_TYPES[node.type].icon,"icon node-icon")}<small>${roomLabel(node.type)}</small></${tag}>`;
  }
  return { lines,nodes:labels+nodes };
}

function paintClassicMap() {
  const full = classicMapView === "full";
  const board = $("map-board");
  board.classList.toggle("classic-overview",full);
  const fullButton = $("btn-classic-full"), focusButton = $("btn-classic-focus");
  fullButton.textContent = expT("全图","Full map");
  focusButton.textContent = expT("放大当前区域","Zoom current area");
  fullButton.setAttribute("aria-pressed",String(full));
  focusButton.setAttribute("aria-pressed",String(!full));
  const cur = state.map.nodes.get(state.currentRoomId);
  $("classic-depth").textContent = cur
    ? expT("当前位置 · 深度 ", "You are here · depth ") + (cur.floor+1) + " / " + state.map.floors.length
    : expT("入口在上方 · 最深处在下方","Entrances above · deepest room below");
  const {lines,nodes} = mapBoardHtml(true,classicMapView);
  $("map-lines").innerHTML = lines;
  $("map-nodes").innerHTML = nodes;
  for (const el of document.querySelectorAll("#map-nodes button.reachable"))
    el.addEventListener("click", () => {
      if (state.exp || !reachableRooms(state.map,state.currentRoomId,state.visited).includes(el.dataset.room))return;
      enterRoom(state.map.nodes.get(el.dataset.room));
    });
}

for (const [id,view] of [["btn-classic-full","full"],["btn-classic-focus","focus"]]) {
  $(id).addEventListener("click", () => {
    if (state.exp || state.screen !== "map" || classicMapView === view) return;
    classicMapView = view;
    paintClassicMap();
  });
}

function renderMap() {
  if(state.exp)return renderExpMap();
  $("exp-root").hidden=true;$("classic-map").hidden=false;
  paintClassicMap();
  showScreen("map");
  saveRun("map");
}

function enterRoom(node) {
  if(!node||state.screen!=="map")return;
  if(state.exp){
    const a=moveExp(state.map,state.exp,state.player,state.currentRoomId,node.id);
    if(!a.ok){toast(a.reason==="air"?expT("氧气不足，无法潜越。","Not enough oxygen to bypass."):expT("这条路现在不能走","Route unavailable"));return;}
    if(state.player.hp<=0){state.currentRoomId=node.id;showEnd(false);return;}
    if(state.exp.floodline&&node.id.endsWith("L2")&&!state.visited.has(node.id)){
      state.exp.air=Math.min(AIR_MAX,airReserve(state.exp)+3);
      toast(expT("补气站已用 · 补充至多 3 氧","Used the refill station · Up to +3 Oxygen"));
    }
    if(node.expKind==="hub"||node.expKind==="gate"){
       state.visited.add(node.id);state.currentRoomId=node.id;renderMap();return;
    }
  }
  if (state.visited.has(node.id)) { // loop back through a cleared room: no rewards again
    state.currentRoomId = node.id; sfx.select(); updateHud();
    toast(getLang() === "zh" ? "已清理的房间 · 仅通行" : "Cleared room · passage only");
    renderMap(); return;
  }
  state.roomData = null;
  state.currentRoomId = node.id;
  state.visited.add(node.id);
  state.stats.rooms++;
  sfx.select();
  updateHud();
  if(state.exp&&["repair","clinic","air","relic","meme","circuit","tune","lamp","forge"].includes(node.expKind)){renderExpRoom(node);return;}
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

function expEncounterIds(node,kind,rng=stream(state.seed,"battle:"+node?.id),floor=node?.floor){
 if(kind==="battle"&&((state.exp?.floodline&&node?.id==="e1C2")||
    (!state.exp?.floodline&&state.exp?.firstCombat&&/^e1[LCR]1$/.test(node?.id))))return ["crab","guppy"];
 return node?.eliteId?[node.eliteId]:pickEncounter(rng,floor,kind);
}
function startBattle(kind, floor) {
  state.battleKind = kind;
  state.harvested = null;
  // Daily: encounter, enemy rolls, shuffle and in-battle randomness all come
  // from a per-room stream, and the boss is fixed by the date hash.
  const rng = state.exp?expRng("battle"):state.daily
    ? dailyStream(`battle:${state.currentRoomId || `${kind}${floor}`}`) : state.rng;
  const expNode=state.exp?state.map.nodes.get(state.currentRoomId):null;
  const firstFloodBattle=kind==="battle"&&state.exp?.floodline&&state.exp.firstCombat;
  const firstContact=kind==="battle"&&!state.exp?.floodline&&state.exp?.firstCombat&&/^e1[LCR]1$/.test(expNode?.id);
  const ids=state.exp?expEncounterIds(expNode,kind,rng,floor):state.daily&&kind==="boss"?[state.daily.bossId]:pickEncounter(rng,floor,kind);
  const scale = kind === "boss" ? 0 : Math.floor(floor * 1.2); // 15 floors: gentler per-floor HP
  const enemies = ids.map((id) => spawnEnemy(id, rng, scale));
  codexSee("enemies", ids);
  for (const e of enemies) {
    e.strength += kind === "elite" ? 1 : floor >= 10 ? 1 : 0;
    // Deep dive scaling (cumulative): 1:+10% HP (boss excluded),
    // 2:+10% dmg (floor), 5:boss +18% HP.
    const hpMult = kind === "boss" ? (state.deep >= 5 ? 1.18 : 1)
      : (state.deep >= 1 ? 1.10 : 1);
    if (hpMult !== 1) { e.maxHp = Math.round(e.maxHp * hpMult); e.hp = e.maxHp; }
    if (state.deep >= 2) e.dmgMult = 1.10;
  }
  if(state.exp&&expNode?.cabin>=2&&kind!=="boss"){
    const factor=kind==="elite"||expNode.expKind==="exit"?1.12:1.08;
    for(const e of enemies)e.hp=e.maxHp=Math.ceil(e.maxHp*factor);
  }
  const mod = state.daily?.modifier;
  const pending=state.exp?.pollution?state.player.deck.find(c=>c.expId===state.exp.pollution):null;
  state.battle=newBattle(state.player,enemies,rng,{deep:state.deep,dailyModifier:mod||null,
    expOpening:state.exp?.firstCombat===true,echoUid:pending?.uid,keeper:state.exp?.keeper,
    companion:state.exp?.ally,crabCrew:state.exp?.floodline===true,companionStance:state.exp?.floodline?(state.exp.crewStance==="tide"?"tide":"lamp"):null,allowParley:!!state.exp&&kind==="battle"&&expNode?.expKind!=="exit"&&!firstFloodBattle,
    contractParley:!!state.exp?.floodline,knightReads:!!state.exp?.floodline&&enemies.some(e=>e.id==="hermit"),
    counter:state.exp&&kind==="battle"&&expNode?.expKind!=="exit"?tacticCounter(state.exp.tactics):null,
    startLight:kind==="boss"&&state.exp?.bossLight!=null?state.exp.bossLight:mod==="dimStart"?2:mod==="blazingStart"?8:undefined});
  if(firstContact)state.battle.guideUid=enemies[1].uid;
  if(expNode?.haulJob)state.battle.haul={cabin:expNode.cabin,pulls:0,lastTurn:0,escaped:false};
  if(state.exp){state.exp.firstCombat=false;state.exp.pollution=null;}
  state.selectedCard = null;
  state.burnMode = false;
  const events = [];
  startPlayerTurn(state.player, state.battle, events);
  if(state.exp&&kind==="boss")state.battle.block+=state.exp.bossBlock;
  state.battleFloor = floor;
  // First-battle tutorial (new players only; meta flag skips it forever):
  // preset hand vs a 22 HP Lantern Guppy telegraphing 5 damage.
  state.tutorial = !state.exp && !meta.tutorialDone && !state.daily && state.deep === 0 && kind === "battle"
    && floor === 0 && state.stats.battlesWon === 0 && !state.sceneMode;
  if (state.tutorial) {
    const guppy = state.battle.enemies[0];
    state.battle.enemies = [guppy];
    guppy.id = "guppy"; guppy.name = "Lantern Guppy"; guppy.art = "guppy";
    guppy.hp = guppy.maxHp = 22; guppy.block = 0; guppy.strength = 0;
    guppy.intent = { kind: "attack", value: 5, label: "Nibble" };
    guppy.lastMove = 0;
    state.battle.light = 5; // LIT: 3 lit / 2 dark
    state.battle.hand = ["tideGuard", "lampStrike", "tideGuard", "lampStrike", "lampStrike"]
      .map((id) => makeCard(id));
  }
  document.body.classList.toggle("tutorial-battle", state.tutorial);
  $("battle-banner").textContent = battleBannerText();
  if (!meta.burnHintSeen && state.stats.battlesWon === 1 && kind === "battle") {
    meta.burnHintSeen = true; saveMeta();
    setLog(t("tutBurnHint"));
  } else {
    setLog(state.tutorial ? "" : (state.stats.battlesWon === 0 && kind === "battle" ? t("battleHint") : ""));
  }
  showScreen("battle");
  renderBattle();
}

function tutorialStep() {
  const b = state.battle;
  if (!state.tutorial || !b || b.over) return -1;
  if (b.energy <= 0) return 3; // oil spent: guide End Turn, not "finish it"
  if (b.turn > 1 || b.cardsPlayed >= 3) return 2;
  return b.cardsPlayed === 0 ? 0 : 1;
}
function renderTutorial() {
  const step = tutorialStep();
  const banner = $("tutorial-banner");
  banner.classList.toggle("hidden", step < 0);
  if (step >= 0) {
    $("tutorial-text").innerHTML = t("tutStep" + (step + 1));
    $("btn-skip-tutorial").textContent = t("tutSkip");
    $("btn-endturn").classList.toggle("tut-arrow", step === 3);
  }
  if (step !== 3) $("btn-endturn")?.classList.remove("tut-arrow");
  document.body.classList.toggle("tutorial-battle", state.tutorial && step >= 0);
  return step;
}
function endTutorial() {
  state.tutorial = false;
  meta.tutorialDone = true;
  saveMeta();
  document.body.classList.remove("tutorial-battle");
  renderTutorial();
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
    ? (b.haul?.escaped?expT("吊索撤出","Winch cleared"):t(b.won ? "victory" : "defeat"))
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

  renderCompanionPresence(b);
  const zone = $("enemy-zone");
  zone.innerHTML = "";
  for (const enemy of b.enemies) {
    if(enemy.recruited)continue;
    // Preview must match settlement: light gutters at end of turn (so a
    // Fallen Keeper dimValue can trigger) and Glow-mark ticks down first.
    const decay = b.noonBeacon ? 0 : (b.relics.includes("nightStove") ? 1 : 2);
    // v1.1: selecting (or touch-previewing) a dark single-target attack
    // previews the interrupt downgrade on the enemy badge (14→9 / 6×3→6×2).
    const selCard = state.selectedCard || b.hand.find((c) => c.uid === state.touchPreviewUid) || null;
    const selDef = selCard ? cardDef(selCard) : null;
    const previewInterrupt = Boolean(selCard && selDef && selDef.type === "attack" && selDef.dmg && !selDef.all && isDarkCard(b, selCard));
    const badge = intentBadge(enemy, Math.max(0, b.light - decay), b.vulnerable > 1 ? 1 : 0, previewInterrupt);
    const el = document.createElement("div");
    el.className = "enemy" + (enemy.boss ? " boss-enemy" : "") + (enemy.hp <= 0 ? " dead" : "");
    el.dataset.uid = enemy.uid;
    if (state.selectedCard && needsTarget(state.selectedCard) && enemy.hp > 0) el.classList.add("targetable");
    if (state.aimedUid === enemy.uid && state.selectedCard && needsTarget(state.selectedCard)) el.classList.add("aimed");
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
        enemy.hp>0 && b.pactMarks.has(enemy.uid) && ["poison", expT("退潮契","Ebb Pact")],
        enemy.hp>0 && b.counter?.uid===enemy.uid&&!b.counter.used&&b.turn<=2&&["bad",counterLabel(b.counter.kind)],
      ])}</div>`;
    if(b.contractParley&&!b.recruited&&!b.over){
      const contract=parleyStatus(b,enemy);
      if(contract.available){
        const tag=document.createElement("div");
        tag.className="enemy-contract"+(contract.wounded?" ready":"");
        tag.textContent=expT("招安 ≤"+contract.limit+"% · 25 金＋"+contract.cost+" 油","Recruit ≤"+contract.limit+"% · 25 Gold + "+contract.cost+" Oil");
        const threshold=document.createElement("i");threshold.className="contract-threshold";
        threshold.style.left=contract.limit+"%";threshold.setAttribute("aria-hidden","true");
        el.querySelector(".hpbar").appendChild(threshold);
        el.insertBefore(tag,el.querySelector(".status-row"));
      }
    }
    el.addEventListener("click", () => {
      if (state.selectedCard && needsTarget(state.selectedCard) && enemy.hp > 0) playSelectedOn(enemy);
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
  const lit = litCount(b.light, n, b.relics);
  if (state._prevLit !== undefined && state._prevLit !== lit && !b.over) sfx.cross();
  state._prevLit = lit;
  $("zone-status").textContent = n === 0 ? ""
    : lit >= n ? `◆ ${t("zoneAllLit")} (${n})`
    : `◆ ${t("zoneLit")} ${lit} · ${t("zoneDark")} ${n - lit}`;
  const dialBtn = $("btn-dial");
  dialBtn.disabled = b.busy || b.over || b.dialCount >= dialLimit(b) || n < 2;
  dialBtn.title = b.dialCount >= dialLimit(b) ? t("dialUsed") : t("dialLampSub");
  const burnBtn = $("btn-burn");
  burnBtn.disabled = b.busy || b.over || b.burnUsed || p.deck.length <= 5;
  burnBtn.classList.toggle("burn-active", state.burnMode);
  burnBtn.title = b.burnUsed ? t("burnUsed")
    : p.deck.length <= 5 ? t("burnTooFew") : t("burnCardSub");
  let tutArrowUsed = false;
  b.hand.forEach((card, i) => {
    if (i === (b.lightFromRight?n-lit:lit) && lit > 0 && lit < n) {
      const boundary = document.createElement("div");
      boundary.className = "light-boundary";
      boundary.setAttribute("aria-hidden", "true"); // no floating zone labels (v3 seal)
      hand.appendChild(boundary);
    }
    const dark=isDarkCard(b,card);
    const el = cardElement(card, { keyIndex: i + 1, dark, battle: b });
    const detail=expeditionPreview(b,card);
    if(b.echo?.uid===card.uid){
      el.classList.add("exp-echo");
      const mark=document.createElement("span");mark.className="exp-flag";mark.textContent=expT("回声","ECHO");el.querySelector(".card-foot")?.appendChild(mark);
    }
    const hint=()=>expBattleInfo(detail);
    el.addEventListener("mouseenter",hint);el.addEventListener("touchstart",hint,{passive:true});
    el.dataset.uid = card.uid;
    el.classList.add(dark ? "dark-card" : "lit-card");
    const step = tutorialStep();
    // Single arrow only: step 1 points at the 4th card (first dark card).
    const tutTarget = (step === 0 && i === 3) || (step === 1 && i === 0)
      || (step === 2 && !dark && card.id === "lampStrike");
    if (tutTarget && !tutArrowUsed) { el.classList.add("tut-arrow"); tutArrowUsed = true; }
    if (state.burnMode) el.classList.add("burn-target");
    const tilt = (i - (n - 1) / 2) * 1.5;
    el.style.transform = `rotate(${tilt}deg) translateY(${Math.abs(i - (n - 1) / 2) * 1.4}px)`;
    el.style.zIndex = String(10 + i);
    if (!state.burnMode && effectiveCost(b, card) > b.energy) el.classList.add("unaffordable");
    if (state.selectedCard === card) el.classList.add("selected");
    if (state.touchPreviewUid === card.uid) el.classList.add("touch-preview");
    attachCardDrag(el, card);
    el.addEventListener("touchstart", () => { state.lastPointerType = "touch"; }, { passive: true });
    el.addEventListener("click", (ev) => clickHandCard(card, ev));
    // Cross-boundary preview: hover / touch highlights neighbours that
    // would cross the light boundary if this card were played.
    el.addEventListener("mouseenter", () => showCrossPreview(card));
    el.addEventListener("mouseleave", clearCrossPreview);
    el.addEventListener("touchstart", () => showCrossPreview(card), { passive: true });
    hand.appendChild(el);
  });
  renderCrewActions(b);
  renderWinch(b);
  expBattleInfo(expeditionPreview(b,state.selectedCard||b.hand.find(c=>c.uid===state.touchPreviewUid)||{}));
  renderTutorial();
  updateHud();
}
function expBattleInfo(detail=""){
 const b=state.battle,el=$("exp-battle-info");if(!el||!b)return;
 const base=[];
 const role=keeperSpec(b.keeper);
 if(role){
  const hint=role.id==="lamplighter"?(b.keeperLitPlays>=2?expT("本回合已添灯","Extra Light gained"):expT("亮牌 "+b.keeperLitPlays+"/2","Light cards "+b.keeperLitPlays+"/2")):
   role.id==="tidehunter"?(b.keeperGuardTurn===b.turn?expT("本回合已触发","Triggered this turn"):expT("首张暗攻 +3 格挡","First dark Attack +3 Block")):
   expT("回油拨灯 "+(b.counters.dials%2)+"/2","Dial refund "+(b.counters.dials%2)+"/2");
  base.push(role.name[getLang()]+" · "+hint);
 }
 if(b.echo)base.push(expT("回声 · 滞留手牌 −2 HP","Echo · held at end: −2 HP"));
 if(b.expWire)base.push(expT("接线 "+b.expChain.n+"/3 · 回充 "+b.expChain.hits+"/2","Circuit "+b.expChain.n+"/3 · refunds "+b.expChain.hits+"/2"));
 if(b.lightFromRight)base.push(expT("右侧入光","Light from the right"));
 if(b.counter&&!b.counter.used&&b.turn<=2)base.push(expT("敌人识破套路：","Enemies studied you: ")+counterLabel(b.counter.kind));
 if(detail)base.push(detail);
 el.textContent=base.join(" ｜ ");el.hidden=!base.length;
}

function counterLabel(kind){
 return kind==="bright"?expT("第 2 回合：遮灯 −2 光","Turn 2: Shade −2 Light"):
 kind==="dark"?expT("第 2 回合：滤盐，先清至多 3 层","Turn 2: Filter up to 3 Brine"):
 expT("第 2 回合：若攻击，先削 3 格挡","Turn 2: On attack, crack 3 Block");
}
function allyName(id){return enemyDisplayName({id,name:ENEMY_LIBRARY[id]?.name||id});}
function allyEffect(id){
 const kind=companionKind(id);
 if(id==="crab"&&state.exp?.floodline)return expT("独立生命 · 夹击或护卫","Own HP · pincer or cover");
 return kind==="guard"?expT("+7 格挡","+7 Block"):kind==="light"?expT("+2 灯火，抽 1","+2 Light, draw 1"):
 expT("首个存活敌人 +4 盐蚀","First living enemy: +4 Brine");
}
function renderWinch(b){
 const bar=$("exp-winch-actions");
 bar.innerHTML="";bar.hidden=!b.haul;
 if(!b.haul)return;
 const h=b.haul;
 const header=document.createElement("strong");
 header.textContent=expT("拉索 "+h.pulls+"/3","Winch "+h.pulls+"/3");
 bar.appendChild(header);
 const note=document.createElement("span");
 note.textContent=expT("每轮可花 1 油拉索，撑过敌方回合才能收缆。绕过守卫，不领精英掉落。",
                    "Pull once per turn for 1 Oil. Survive the enemy turn before leaving. No elite loot if you leave.");
 bar.appendChild(note);
 expButton(bar,expT("拉一次 · 1 油","Pull · 1 Oil"),()=>{
  if(state.screen==="battle"&&state.battle===b&&pullWinch(b))finishCrewAction([]);
 },b.over||b.busy||b.energy<1||h.lastTurn===b.turn||h.pulls>=3,"exp-crew-btn");
 expButton(bar,expT("收缆离场 · "+haulCargo(h.cabin,h.pulls)+" 打捞","Leave · "+haulCargo(h.cabin,h.pulls)+" salvage"),()=>{
  if(state.screen==="battle"&&state.battle===b&&leaveWinch(b))finishCrewAction([]);
 },!canLeaveWinch(b),"exp-crew-btn winch-leave");
}
function companionPortrait(id){
 const span=document.createElement("span");span.className="exp-companion-art";
 if(companionKind(id)){span.innerHTML=creatureSvg(ENEMY_LIBRARY[id].art,false);}
 else span.innerHTML=iconSvg("lantern","icon");
 span.setAttribute("aria-hidden","true");return span;
}
function renderCompanionPresence(b){
 const anchor=$("exp-companion-field");
 const id=state.exp?.ally||b.companion;
 anchor.hidden=!state.exp||!companionKind(id);
 anchor.innerHTML="";
 if(anchor.hidden)return;
 anchor.appendChild(companionPortrait(id));
 const desc=document.createElement("div");desc.className="exp-companion-copy";anchor.appendChild(desc);
 const name=document.createElement("strong");name.textContent=allyName(id);desc.appendChild(name);
 const note=document.createElement("small");
 if(b.crabCrew){
  const c=b.crabCrew;
  const hp=document.createElement("meter");hp.min=0;hp.max=c.maxHp;hp.value=c.hp;hp.setAttribute("aria-label",expT("锈铜蟹生命","Rust Crab HP"));desc.appendChild(hp);
  note.textContent=expT(c.hp+"/"+c.maxHp+" 生命 · "+(!c.hp?"本场退场":c.cover?"护卫 "+c.cover:c.actedTurn===b.turn?"本回合已行动":"可行动 · "+(c.crashUsed?"重撞已用":"重撞可用")),
      c.hp+"/"+c.maxHp+" HP · "+(!c.hp?"Retreated":c.cover?"Cover "+c.cover:c.actedTurn===b.turn?"Acted this turn":c.crashUsed?"Ready · Shellbreak spent":"Ready · Shellbreak available"));
 }else note.textContent=b.recruited?expT("已入队 · 下场可行动","Joined · Ready next battle"):
   b.companionUsed?expT("随从 · 本场已行动","Crew · Spent this battle"):
   b.companionStance==="lamp"?expT("灯侧 · 可呼援","Lamp side · Assist ready"):
   b.companionStance==="tide"?expT("潮侧 · 可撞击","Tide side · Ram ready"):expT("随从 · 可下令","Crew · Ready");
 desc.appendChild(note);
}
function renderCrewActions(b){
 const bar=$("exp-crew-actions");
 bar.innerHTML="";
 bar.hidden=!state.exp||(!b.allowParley&&!b.companion);
 if(bar.hidden)return;
 if(b.crabCrew){
  expButton(bar,expT("锈铜蟹 · 点名夹击","Rust Crab · Target pincer"),()=>openCompanionRam(b),!canCrabAct(b),"exp-crew-btn ram");
  expButton(bar,expT("锈铜蟹 · 护卫","Rust Crab · Cover"),()=>{
   const events=[];
   if(state.screen!=="battle"||state.battle!==b||!coverWithCrab(b,events))return;
   finishCrewAction(events);
  },!canCrabAct(b),"exp-crew-btn");
 }
 if(!b.crabCrew&&b.companion&&b.companionStance!=="tide")expButton(bar,expT("呼援：","Call ")+allyName(b.companion)+" · "+allyEffect(b.companion),()=>{
  const events=[];if(state.screen!=="battle"||b!==state.battle||!callCompanion(state.player,b,events))return;
  finishCrewAction(events);
 },b.companionUsed||b.over||b.busy,"exp-crew-btn");
 if(!b.crabCrew&&b.companion&&b.companionStance!=="lamp")expButton(bar,expT("随从撞击 · 选目标","Companion ram · Choose target"),()=>openCompanionRam(b),
   b.companionUsed||b.over||b.busy,"exp-crew-btn ram");
 if(!b.allowParley||b.recruited||b.over)return;
 const offers=b.enemies.map(enemy=>({enemy,info:parleyStatus(b,enemy)})).filter(x=>x.info.available);
 if(!offers.length)return;
 if(!offers.some(x=>x.info.wounded)){
  if(b.contractParley)return; // Exact cost and threshold are already on each enemy.
  const tip=document.createElement("span");tip.className="exp-crew-hint";
  tip.textContent=expT((b.contractParley?"契约 25 金 + 灯油 · ":"可交涉 · ")+offers.map(({enemy,info})=>enemyDisplayName(enemy)+" 剩 "+Math.ceil(enemy.hp*100/enemy.maxHp)+"% / "+info.limit+"%").join(" · "),
   "Parley at "+offers.map(({enemy,info})=>enemyDisplayName(enemy)+": "+info.limit+"% HP").join(" · "));
  bar.appendChild(tip);return;
 }
 for(const {enemy} of offers.filter(x=>x.info.wounded)){
  const guide=b.guideUid===enemy.uid;
  if(guide){
   const tag=document.createElement("strong");tag.textContent=expT("灯鱼用尾鳍指向一条密道","The guppy signals a hidden passage");bar.appendChild(tag);
  }
  const btn=expButton(bar,guide?expT("和灯鱼谈条件","Hear the guppy's terms"):expT("交谈：","Talk to ")+enemyDisplayName(enemy),()=>openParley(b,enemy),b.busy||b.over,"exp-crew-btn recruit"+(guide?" first-contact":""));
  btn.title=allyEffect(enemy.id)+expT(" · 下一战起可用"," · available from next battle");
 }
}
function openCompanionRam(b){
 if(state.screen!=="battle"||state.battle!==b||b.over||b.busy||b.companionUsed)return;
 if(b.crabCrew&&!canCrabAct(b))return;
 openOverlay(b.crabCrew?expT("锈铜蟹 · 选择目标","Rust Crab · Choose target"):expT("命令随从撞击","Command a companion ram"),'<div id="exp-ram"></div>',"exp-ram");
 const wrap=$("exp-ram"),intro=document.createElement("p");
 intro.textContent=b.crabCrew?expT("夹击打 2；每场一次，先用暗攻给重击目标挂盐，夹击升级为 5 伤害，消耗 1 盐蚀，把重击改成一次轻击。","Pincer deals 2. Once per fight, a dark attack can apply Brine to a charging target, upgrading Pincer to 5 damage and spending 1 Brine to turn the charge into a single light strike."):b.companionStance==="tide"?expT("点名造成 6 点伤害（先扣格挡）。同回合暗攻挂盐后，撞有重击预告的同一目标可耗 1 盐蚀减 4 伤害。","Deal 6 to one target (Block first). Dark-attack Brine applied to that target this turn can spend 1 Brine to trim a charged strike by 4."):expT("对选中的敌人造成 6 点伤害（先扣格挡）。撞击和呼援共用本场一次行动。",
  "Deal 6 damage to one target (Block first). Ram shares the one assist per battle.");
 wrap.appendChild(intro);
 for(const enemy of b.enemies.filter(e=>e.hp>0)){
  const p=ramPreview(enemy,b);
  const suffix=p?.kind==="crabCrash"?expT(" · 破势重撞：重击改轻击"," · Shellbreak: turns charge into a light strike"):p?.kind==="crewCut"?expT(" · 耗 1 盐蚀，重击 −4"," · Spend 1 Brine, charged strike −4"):p?.kind==="cancel"?expT(" · 取消蓄势"," · Cancel charge"):
   p?.kind==="weaken"?expT(" · 打断重击"," · Weaken charged attack"):"";
  expButton(wrap,enemyDisplayName(enemy)+suffix,()=>{
   const events=[];
   if(state.screen!=="battle"||state.battle!==b||!ramCompanion(state.player,b,enemy,events))return;
   closeOverlay();finishCrewAction(events);
  },false,"exp-crew-btn ram-target");
 }
 expButton(wrap,expT("取消，不消耗行动","Cancel without spending the action"),closeOverlay,false,"exp-crew-btn");
}
function openParley(b,enemy){
 if(state.screen!=="battle"||state.battle!==b)return;
 const choices=parleyOffers(state.player,b,enemy);
 if(!choices.length)return;
 openOverlay(expT("招安谈判 · ","Parley · ")+enemyDisplayName(enemy),'<div id="exp-parley"></div>',"exp-parley");
 const wrap=$("exp-parley"), line=document.createElement("p");
 const kind=companionKind(enemy.id),guide=b.guideUid===enemy.uid;
 line.textContent=guide?expT("「替我挡住那只蟹，我带你从漏水管直达吊索。」","‘Get me past the crab and I’ll show you a tunnel straight to the winch.’"):kind==="guard"?expT("「修好我的壳，我替你挡下一刀。」","‘Mend my shell and I will take a blow for you.’"):
  kind==="light"?expT("「分我一点灯火，我给你带路。」","‘Share some light and I will guide you.’"):
  expT("「先把盾放下，我才信你。」","‘Lower your guard, then I will trust you.’");
 wrap.appendChild(line);
 const details=document.createElement("p");details.textContent=expT("援助：","Assist: ")+allyEffect(enemy.id)+
  (b.companion?expT("。加入后替换 ",". Replaces ")+allyName(b.companion):"");
 wrap.appendChild(details);
 for(const offer of choices){
  const k=offer.cost;
  const label=offer.id==="contract"?expT("签下契约 · "+offer.gold+" 金 + "+k+" 油","Sign contract · "+offer.gold+" Gold + "+k+" Oil"):
   offer.id==="oil"&&guide?expT("把灯鱼带上 · "+k+" 油","Take the guppy with you · "+k+" Oil"):
   offer.id==="oil"?expT("给条活路 · "+k+" 油","Spare it · "+k+" Oil"):
   offer.id==="gold"?expT("出钱修壳 · "+k+" 金","Mend its shell · "+k+" Gold"):
   offer.id==="light"?expT("分出 "+k+" 灯火","Share "+k+" Light"):expT("卸下 "+k+" 格挡","Lower "+k+" Block");
  expButton(wrap,label,()=>{
   const events=[];
   if(state.screen!=="battle"||b!==state.battle||!recruitEnemy(state.player,b,enemy,events,offer.id))return;
   state.exp.ally=b.companion;
   const foundPassage=guide||(state.exp.floodline&&enemy.id==="guppy"&&state.currentRoomId==="e1C2");
   if(foundPassage)state.exp.guide=true;
   closeOverlay();finishCrewAction(events);
   toast(foundPassage?expT("灯鱼入队。打完这场，就能走密道。","Guppy joined. Win this fight to use its shortcut."):expT("招安成功：下一战可以呼援","Recruited: can assist starting next battle"));
  },!offer.ok,"exp-crew-btn recruit");
 }
 expButton(wrap,expT("不谈了，继续战斗","Leave and keep fighting"),closeOverlay,false,"exp-crew-btn");
}
function finishCrewAction(events){
 state.selectedCard=null;state.aimedUid=null;state.touchPreviewUid=null;
 presentEvents(events);renderBattle();afterBattleAction();
}

/** Which hand cards would cross the light boundary if `card` were played? */
function crossingUids(card) {
  const b = state.battle;
  const idx = b.hand.indexOf(card);
  if (idx < 0) return [];
  const d = cardDef(card);
  const dark=isDarkCard(b,card);
  let light = Math.min(b.maxLight || 10, b.light + cardLightGain(card));
  if (d.lightDelta) light = Math.max(0, Math.min(b.maxLight || 10, light + d.lightDelta));
  if (d.coronaPer || d.blackoutPer) light = 0;
  if (dark && d.type === "skill") light = Math.max(0, light - 1);
  if (dark && d.type === "power") light = Math.max(0, light - 2);
  if(d.trimValve)light=light<=5?Math.min(b.maxLight,light+d.trimValve):Math.max(0,light-d.trimValve);
  if(d.keeperMirror&&!dark)light=Math.min(b.maxLight,light+2);
  if(b.keeper==="lamplighter"&&!dark&&b.keeperLitPlays===1)light=Math.min(b.maxLight,light+1);
  const litAfter=litCount(light,Infinity,b.relics);
  const n=b.hand.length-1,right=Boolean(d.expRight||b.lightFromRight||(d.keeperMirror&&dark));
  const out = [];
  let newIdx = 0;
  b.hand.forEach((c, i) => {
    if (i === idx) return;
    const wasDark=isDarkCard(b,c);
    const willDark=(right?n-1-newIdx:newIdx)>=litAfter;
    if (wasDark !== willDark) out.push(c.uid);
    newIdx++;
  });
  return out;
}
function showCrossPreview(card) {
  clearCrossPreview();
  for (const uid of crossingUids(card)) {
    const el = document.querySelector(`#hand .card[data-uid="${uid}"]`);
    if (el) { el.classList.add("cross-preview"); el.title = t("crossPreview"); }
  }
}
function clearCrossPreview() {
  for (const el of document.querySelectorAll("#hand .card.cross-preview"))
    el.classList.remove("cross-preview");
}

/** Lantern Light bar + arena vignette: Dim closes the dark in, Blaze opens it. */
function renderLight(b) {
  setLightTier(lightTier(b.light));
  const fill = $("light-fill");
  if (!fill) return;
  fill.style.width = `${(100 * b.light) / (b.maxLight || 10)}%`;
  const tier = lightTier(b.light);
  $("light-bar").dataset.tier = tier.toLowerCase();
  $("light-tier").textContent = `${t("tier" + tier)} ${b.light}/${b.maxLight || 10}`;
  const bonus = lightBonus(b.light);
  $("light-bonus").textContent = bonus ? t("lightAttacks", { n: bonus }) : t("lightKindle");
  $("arena-vignette").style.opacity = String(Math.max(0.08, 0.92 - b.light * 0.095));
}

/** Dark-face card text: printed damage rewritten halved, INCLUDING the
 *  current light bonus (LIT +1 / BLAZING +2, after this card kindles) so the
 *  number matches previewDamage exactly. E.g. Lamp Strike 7 at LIT: 7+1 -> 4. */
function darkCardText(card, d, battle = null) {
  let text = d.displayText;
  if (d.type === "attack" && d.dmg && !d.coronaPer && !d.riposte && !(state.player && state.player.relics.includes("phosphorLamp"))) {
    const b = battle || state.battle;
    let bonus = 0;
    if (b) {
      const litLight = Math.min(b.maxLight || 10, b.light + cardLightGain(card));
      bonus = lightBonus(litLight) + (b.radiance || 0)
        + (state.player && state.player.relics.includes("sharkTooth") ? 1 : 0);
    }
    text = text.replace(/<b>(\d+)<\/b>/, (m, num) => {
      const total = Number(num) + bonus;
      const shown = bonus > 0 ? `${num}+${bonus}` : `${num}`;
      return `<s class="dark-orig">${shown}</s> <b class="dark-num">${Math.max(1, Math.floor(total / 2))}</b>`;
    });
  }
  return text;
}

function lightCardText(card, d, battle = null) {
  let text = d.displayText;
  const b = battle || state.battle;
  if (b && d.type === "attack" && d.dmg && !d.coronaPer && !d.riposte && !d.blazingDmg) {
    const litLight = Math.min(b.maxLight || 10, b.light + cardLightGain(card));
    const bonus = lightBonus(litLight) + (b.radiance || 0)
      + (state.player && state.player.relics.includes("sharkTooth") ? 1 : 0);
    if (bonus > 0) text = text.replace(/<b>(\d+)<\/b>/, (m, num) => `<b>${num}+${bonus}</b>`);
  }
  return text;
}
function cardElement(card, { keyIndex = null, dark = false, battle = null } = {}) {
  const d = cardDef(card);
  const el = document.createElement("div");
  el.className = `card ${d.type} card-${card.id} ${d.rarity === "rare" ? "rare" : ""} ${card.up ? "upgraded" : ""} ${battle && effectiveCost(battle, card) > battle.energy ? "unaffordable" : ""}`;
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
    <div class="card-text">${dark ? darkCardText(card, d, battle) : lightCardText(card, d, battle)}</div>
    <div class="card-foot">${darkTag}${cardLightGain(card) ? `<span class="light-tag">${t("lightTag", { n: cardLightGain(card) })}</span>` : ""}${d.exhaust ? `<span class="exhaust-tag">${t("exhaustTag")}</span>` : ""}</div>
    <div class="tap-again-hint">${t("tapAgainPlay")}</div>`;
  return el;
}

/** Dial the lamp: rotate the leftmost hand card to the right end (1/turn). */
function doDial() {
  const b = state.battle;
  if (!b || b.busy || b.over || state.screen !== "battle") return;
  if (b.hand.length < 2) { toast(t("dialNeedCards")); return; }
  if (b.dialCount >= dialLimit(b)) { toast(t("dialUsed")); return; }
  const events = [];
  if (rotateHand(state.player, b, events)) {
    harvestCounters();
    state.selectedCard = null;
    state.aimedUid = null;
    sfx.dial();
    presentEvents(events);
    renderBattle();
    afterBattleAction(); // Moon Eye crossing may have won the battle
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
  sfx.select();
  renderBattle();
}

function doBurn(card) {
  const b = state.battle;
  const events = [];
  state.burnMode = false;
  if (burnCard(state.player, b, card, events)) {
    state.stats.burns = (state.stats.burns || 0) + 1;
    harvestCounters();
    sfx.burn();
    presentEvents(events);
  }
  renderBattle();
  afterBattleAction();
}


/* Drag-to-play (mouse + touch): drag a hand card onto an enemy (targeted
   cards) or up into the arena (untargeted cards) and release to play.
   Click / two-tap flow is unchanged; a real drag suppresses the click. */
let suppressClickUntil = 0;
function attachCardDrag(el, card) {
  el.addEventListener("pointerdown", (ev) => {
    state.lastPointerType = ev.pointerType;
    const b = state.battle;
    if (!b || b.busy || b.over || state.burnMode) return;
    if (effectiveCost(b, card) > b.energy) return;
    if (ev.pointerType === "mouse" && ev.button !== 0) return;
    const start = gamePoint(document,ev.clientX,ev.clientY);
    const handRect=$("hand").getBoundingClientRect();
    const handTop=gamePoint(document,handRect.right,handRect.top).y;
    let dragging = false, hoverEnemy = null;
    const move = (e) => {
      const pos=gamePoint(document,e.clientX,e.clientY);
      const dx=pos.x-start.x, dy=pos.y-start.y;
      if (!dragging && Math.hypot(dx, dy) < 14) return;
      if (!dragging) {
        dragging = true;
        el.classList.add("dragging");
        document.body.classList.add("dragging-card");
        showCrossPreview(card);
        if (needsTarget(card)) for (const en of document.querySelectorAll("#enemy-zone .enemy:not(.dead)"))
          en.classList.add("drag-targetable");
        sfx.select();
      }
      el.style.transform = `translate(${dx}px, ${dy - 26}px) rotate(0deg) scale(1.12)`;
      const under = document.elementFromPoint(e.clientX, e.clientY);
      const enEl = needsTarget(card) && under && under.closest ? under.closest("#enemy-zone .enemy:not(.dead)") : null;
      if (enEl !== hoverEnemy) {
        hoverEnemy?.classList.remove("drag-hover");
        hoverEnemy = enEl;
        hoverEnemy?.classList.add("drag-hover");
      }
    };
    const cancel = () => { // pointercancel (scroll/gesture/OS): snap back, never play
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", cancel);
      if (!dragging) return;
      suppressClickUntil = Date.now() + 350;
      document.body.classList.remove("dragging-card");
      for (const en of document.querySelectorAll(".drag-targetable,.drag-hover"))
        en.classList.remove("drag-targetable", "drag-hover");
      clearCrossPreview(); renderBattle();
    };
    const up = (e) => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", cancel);
      if (!dragging) return;
      suppressClickUntil = Date.now() + 350;
      document.body.classList.remove("dragging-card");
      for (const en of document.querySelectorAll(".drag-targetable,.drag-hover"))
        en.classList.remove("drag-targetable", "drag-hover");
      clearCrossPreview();
      const b2 = state.battle;
      if (!b2 || b2.busy || b2.over || !b2.hand.includes(card)) { renderBattle(); return; }
      state.touchPreviewUid = null;
      if (needsTarget(card)) {
        const enemy = hoverEnemy && b2.enemies.find((x) => String(x.uid) === hoverEnemy.dataset.uid && x.hp > 0);
        if (enemy) { state.selectedCard = card; playSelectedOn(enemy); return; }
        renderBattle(); return; // dropped elsewhere: snap back
      }
      if (gamePoint(document,e.clientX,e.clientY).y < handTop - 24) { state.selectedCard = null; playSelectedOn(null, card); return; }
      renderBattle();
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", cancel);
  });
}

function clickHandCard(card, ev = null) {
  if (Date.now() < suppressClickUntil) return;
  const b = state.battle;
  if (!b || b.busy || b.over) return;
  if (state.burnMode) { state.touchPreviewUid = null; doBurn(card); return; }
  // Mobile two-step tap: first tap enlarges the card to read it (+ cross
  // preview), second tap on the same card plays / selects it. Desktop
  // (fine pointer / keyboard, ev null) keeps one-click play.
  if (effectiveCost(b, card) > b.energy) { state.touchPreviewUid = null; toast(t("notOil", { name: cardDisplayName(card), cost: effectiveCost(b, card) })); sfx.error(); renderBattle(); return; }
  const coarse = (window.matchMedia && window.matchMedia("(hover: none)").matches)
    || (ev && ev.pointerType === "touch") || state.lastPointerType === "touch"
    || window.innerWidth <= 900; // phone-size viewport (incl. landscape)
  if (coarse && ev && state.touchPreviewUid !== card.uid) {
    state.touchPreviewUid = card.uid;
    showCrossPreview(card);
    setLog(t("touchPreviewHint"));
    sfx.select();
    renderBattle();
    showCrossPreview(card);
    return;
  }
  state.touchPreviewUid = null;
  const d = cardDef(card);
  const cost = effectiveCost(b, card);
  if (cost > b.energy) { toast(t("notOil", { name: cardDisplayName(card), cost })); sfx.error(); return; }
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
  if (ok) harvestCounters();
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
  state.touchPreviewUid = null;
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
      if (b.turn === 2 && !meta.dialHintSeen) {
        meta.dialHintSeen = true; saveMeta();
        setLog(t("tutDialHint"));
        document.body.classList.remove("tutorial-battle"); // dial unlocks
      } else setLog("");
    }
    renderBattle();
    afterBattleAction();
  }, 650);
  renderBattle();
}

function afterBattleAction() {
  const b = state.battle;
  if (!b.over || b.settlementQueued) return;
  b.settlementQueued=true;
  if (!b.turnsCounted) { // total turns for the daily report, counted once
    b.turnsCounted = true;
    state.stats.turns = (state.stats.turns || 0) + b.turn;
  }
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
    if (event.kind === "damage") sfx.hit();
    if (event.kind === "hurt") sfx.hurt();
    if (event.kind === "damage" || event.kind === "hurt") {
      setTimeout(() => arenaImpact(event), i * 130);
    }
    if (event.kind === "block") sfx.block();
    if (event.kind === "heal") sfx.heal();
    if (event.kind === "light") sfx.light();
    if (event.kind === "death") sfx.death();
    if (event.kind === "status" && event.text) {
      if (/盐蚀|brine/i.test(event.text)) sfx.brine();
      else if (/光印|glow-mark/i.test(event.text)) sfx.mark();
    }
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
  const center=gamePoint(document,rect.left+rect.width/2,rect.top+rect.height/2);
  const el = document.createElement("div");
  el.className = "floater " + (event.bonus ? "bonus"
    : event.kind === "hurt" ? "hurt" : event.kind === "heal" ? "heal"
    : event.kind === "block" ? "block"
    : event.kind === "light" || event.kind === "burn" ? "light" : "");
  el.textContent = event.kind === "light" || event.kind === "burn" ? t("floaterLight", { n: event.amount })
    : (event.kind === "heal" || event.kind === "block" ? "+" : "-") + event.amount
      + (event.bonus ? ` (+${event.bonus})` : "");
  el.style.left = `${center.x + (Math.random() * 50 - 25)}px`;
  el.style.top = `${center.y}px`;
  $("floaters").appendChild(el);
  setTimeout(() => el.remove(), 1150);
}

/* ---------------------------------------------------------------- reward */
function randomUnownedRelic(rng = state.rng) {
  const owned = new Set(state.player.relics);
  // Daily drops ignore meta unlocks so the day's relics are the same for all.
  const pool = Object.keys(RELIC_LIBRARY).filter((id) => !owned.has(id)
    && (state.daily || !RELIC_LIBRARY[id].window || meta.unlockedRelics.includes(id)));
  return pool.length ? pool[Math.floor(rng() * pool.length)] : null;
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
  if(state.exp&&state.battle){
    if(state.battle.rewardGranted)return;
    state.battle.rewardGranted=true;
    const h=state.battle.haul;
    if(h){
      (state.exp.haulByCabin??=[])[h.cabin-1]=h.pulls;
      if(h.escaped){
        harvestCounters();
        renderMap(); // only the downstream terminal pays the crate, as usual
        toast(expT("已离开打捞点：去战利品仓取货。","Winch cleared. Collect your haul at the cache."));
        return;
      }
    }
    rememberTactics(state.exp,state.currentRoomId,state.battle.habits);
  }
  const p = state.player;
  harvestCounters();
  if (state.tutorial) endTutorial();
  state.stats.battlesWon++;
  meta.stats.battlesWon++;
  if (kind === "boss") meta.stats.bossKills++;
  refreshUnlocks();
  if (kind === "elite") { state.stats.elites++; meta.stats.elitesKilled = (meta.stats.elitesKilled || 0) + 1; refreshHonors(); }
  if (p.relics.includes("pearlHeart")) {
    const events = [];
    healKeeper(p, 4, events, t("srcPearlHeart"));
  }
  if (kind === "boss") { showEnd(true); return; }
  const rng = state.exp?expRng("reward"):state.daily
    ? dailyStream(`reward:${state.currentRoomId || kind}`) : state.rng;
  let gold = kind === "elite" ? 55 + Math.floor(rng() * 30)
    : 18 + Math.floor(rng() * 16);
  if (p.relics.includes("luckyShell")) gold = Math.floor(gold * 1.5);
  gold = gainGold(p, gold); // capped at 120; reward text shows actual gain
  state.stats.goldEarned += gold;
  const relicId = kind === "elite" ? randomUnownedRelic(rng) : null;
  if (relicId) grantRelic(relicId);
  state.reward = { choices: draftChoices(rng, 3, kind === "elite"), gold, relicId, kind };
  codexSee("cards", state.reward.choices.map((c) => c.id));
  renderReward();
  saveRun("reward");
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
    el.addEventListener("click", () => openCardZoom(card, {
      actionLabel: getLang() === "zh" ? "选这张牌" : "Take this card",
      onAction: () => {
        if(state.exp&&!card.expId)card.expId="exp-loot-"+(++state.exp.nextId);
        p.deck.push(card);
        state.stats.cardsDrafted++;
        sfx.coin();
        toast(t("cardAdded", { name: cardDisplayName(card), n: p.deck.length }));
        renderMap();
      },
    }));
    row.appendChild(el);
  }
  showScreen("reward");
  updateHud();
}

/* ------------------------------------------------------------------ rooms */
function roomShell(title, art, text) {
  document.querySelector(".room-panel")?.classList.remove("shop-panel");
  saveRun("room");
  $("room-title").textContent = title;
  $("room-art").innerHTML = iconSvg(art, "icon room-icon");
  $("room-text").innerHTML = text;
  $("room-options").innerHTML = "";
  showScreen("room");
}

function roomOption(icon, title, sub, onClick, disabled = false, target = null) {
  const btn = document.createElement("button");
  btn.className = "room-option";
  btn.disabled = disabled;
  btn.innerHTML = `<span class="opt-icon">${iconSvg(icon, "icon opt-svg")}</span><span><b>${title}</b><small>${sub}</small></span>`;
  btn.addEventListener("click", onClick);
  (target || $("room-options")).appendChild(btn);
  return btn;
}

function leaveRoomButton(label = t("climbOn"), target = null) {
  roomOption("ladder", label, t("returnMap"), () => renderMap(), false, target);
}

function renderRest() {
  state.roomRender = renderRest;
  const p = state.player;
  const heal = Math.floor(p.maxHp * (state.deep >= 4 ? 0.25 : 0.3));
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

const shopPrice = (base) => Math.round(base * (state.deep >= 4 ? 1.15 : 1));
function rollShopStock() {
  const rng = state.daily
    ? dailyStream(`shop:${state.currentRoomId || "shop"}`) : state.rng;
  const priceOf = (card) => Math.min(GOLD_CAP, shopPrice({ common: 45, uncommon: 70, rare: 115 }[CARD_LIBRARY[card.id].rarity] || 60));
  return {
    cards: draftChoices(rng, 3).map((card) => ({ card, price: priceOf(card), sold: false })),
    relicId: randomUnownedRelic(rng), relicPrice: Math.min(GOLD_CAP, shopPrice(100)), relicSold: false,
    removalUsed: false,
  };
}

function renderShop() {
  state.roomRender = renderShop;
  const p = state.player;
  const shop = state.shop;
  if (shop.relicPrice > GOLD_CAP) shop.relicPrice = Math.min(GOLD_CAP, shopPrice(100)); // old saves: 150 > cap
  roomShell(t("shopTitle"), "divingBell", t("shopText", { gold: p.gold }));
  document.querySelector(".room-panel")?.classList.add("shop-panel");
  const layout = document.createElement("div");
  layout.className = "shop-layout";
  const grid = document.createElement("div");
  grid.className = "shop-cards";
  const services = document.createElement("div");
  services.className = "shop-services";
  layout.append(grid, services);
  $("room-options").appendChild(layout);
  for (const item of shop.cards) {
    const wrap = document.createElement("div");
    wrap.className = "shop-item";
    const el = cardElement(item.card);
    if (item.sold) el.style.opacity = "0.3";
    el.addEventListener("click", () => openCardZoom(item.card, {
      actionLabel: item.sold ? t("sold")
        : (getLang() === "zh" ? `购买 · ◉ ${item.price}` : `Buy · ◉ ${item.price}`),
      disabled: item.sold || p.gold < item.price,
      onAction: () => {
        if (item.sold || p.gold < item.price) { toast(t("notGold")); return; }
        p.gold -= item.price;
        item.sold = true;
        p.deck.push(item.card);
        state.stats.cardsDrafted++;
        sfx.coin();
        toast(t("boughtToast", { name: cardDisplayName(item.card), n: p.deck.length }));
        renderShop();
      },
    }));
    wrap.appendChild(el);
    const tag = document.createElement("div");
    tag.className = "price-tag";
    tag.textContent = item.sold ? t("sold") : `◉ ${item.price}`;
    wrap.appendChild(tag);
    grid.appendChild(wrap);
  }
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
      }, p.gold < shop.relicPrice, services);
  }
  roomOption("scissors", t("removal").replace("75", String(shopPrice(75))), t("removalSub"),
    () => {
      if (p.gold < shopPrice(75)) { toast(t("notGold")); return; }
      if (p.deck.length <= 5) { toast(t("burnTooFew")); return; }
      openDeckOverlay(t("chooseRemove"), (card) => {
        if (p.deck.length <= 5) { closeOverlay(); return; } // deck must stay > 5
        p.gold -= shopPrice(75);
        p.deck.splice(p.deck.indexOf(card), 1);
        shop.removalUsed = true;
        toast(t("removedToast", { name: cardDisplayName(card), n: p.deck.length }));
        closeOverlay();
        renderShop();
      });
    }, shop.removalUsed || p.gold < shopPrice(75) || p.deck.length <= 5, services);
  roomOption("cup", t("tea").replace("40", String(shopPrice(40))), t("teaSub"),
    () => {
      if (p.gold < shopPrice(40)) { toast(t("notGold")); return; }
      p.gold -= shopPrice(40);
      const events = [];
      healKeeper(p, 14, events, t("srcTea"));
      renderShop();
    }, p.gold < shopPrice(40) || p.hp >= p.maxHp, services);
  leaveRoomButton(t("leaveMerchant"), services);
  updateHud();
}

function renderTreasure() {
  state.roomRender = renderTreasure;
  const p = state.player;
  if (!state.roomData) state.roomData = { relicId: randomUnownedRelic(state.daily
    ? dailyStream(`treasure:${state.currentRoomId || "treasure"}`) : state.rng) };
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
    state.stats.goldEarned += gainGold(p, 90);
    sfx.coin();
    renderMap();
  });
}

/** Six cost events (? rooms): every reward has a price. One is rolled per
 *  mystery room and stored in roomData so saves/language switches keep it. */
const eventRng = (key) => state.daily
  ? dailyStream(`event:${state.currentRoomId || "mystery"}:${key}`) : state.rng;
const COST_EVENTS = [
  { key: "Blood", icon: "heart",
    can: (p) => p.hp > 12, // locked when hp <= cost: never suicide
    apply: (p) => { p.hp -= 12; const id = randomUnownedRelic(eventRng("Blood"));
      if (id) grantRelic(id); else state.stats.goldEarned += gainGold(p, 90); } },
  { key: "Wick", icon: "lantern",
    can: (p) => p.deck.length > 5,
    apply: null }, // card picker handled in renderMystery
  { key: "Vault", icon: "chest",
    can: (p) => p.maxHp > 20 && p.hp > 6, // hp <= cost locks it too
    apply: (p) => { p.maxHp -= 6; p.hp = Math.min(p.hp, p.maxHp);
      state.stats.goldEarned += gainGold(p, 150); } },
  { key: "Mirror", icon: "orb",
    can: (p) => p.hp > 10 && p.deck.some((c) => !c.up), // hp <= cost locked
    apply: (p) => { p.hp -= 10;
      const rng = eventRng("Mirror");
      const pool = p.deck.filter((c) => !c.up);
      for (let i = 0; i < 2 && pool.length; i++)
        pool.splice(Math.floor(rng() * pool.length), 1)[0].up = true; } },
  { key: "Brine", icon: "wave",
    can: () => true,
    apply: (p) => { p.deck.push(makeCard("drownedJunk"));
      const rare = draftChoices(eventRng("Brine"), 1, true)[0];
      p.deck.push(rare); state.stats.cardsDrafted++;
      const events = []; healKeeper(p, 10, events, t("evBrineTitle")); } },
  { key: "Damp", icon: "wick",
    can: (p) => p.gold >= 30,
    apply: (p) => { p.gold -= 30; p.maxLightBonus = (p.maxLightBonus || 0) + 1;
      const events = []; healKeeper(p, 14, events, t("evDampTitle")); } },
  { key: "Supply", icon: "chest",
    can: (p) => p.hp > 6,
    apply: (p) => { p.hp -= 6; state.stats.goldEarned += gainGold(p, 70);
      const card = draftChoices(eventRng("Supply"), 1, true)[0];
      p.deck.push(card); state.stats.cardsDrafted++;
      codexSee("cards", [card.id]); } },
  { key: "Tithe", icon: "shell",
    can: (p) => p.gold >= 50,
    apply: (p) => { p.gold -= 50; p.maxHp += 8;
      const events = []; healKeeper(p, 8, events, t("evTitheTitle")); } },
];

function renderMystery() {
  state.roomRender = renderMystery;
  const p = state.player;
  if (!state.roomData || state.roomData.event === undefined)
    state.roomData = { ...(state.roomData || {}),
      event: Math.floor((state.daily ? dailyStream(`mystery:${state.currentRoomId || "mystery"}`) : state.rng)() * COST_EVENTS.length) };
  const ev = COST_EVENTS[state.roomData.event % COST_EVENTS.length];
  roomShell(t("ev" + ev.key + "Title"), ev.icon, t("ev" + ev.key + "Text"));
  roomOption(ev.icon, t("ev" + ev.key + "Opt"), t("ev" + ev.key + "Sub"), () => {
    if (ev.key === "Wick") {
      openDeckOverlay(t("chooseRemove"), (card) => {
        if (p.deck.length <= 5) { closeOverlay(); renderMap(); return; }
        p.deck.splice(p.deck.indexOf(card), 1);
        p.maxLightBonus = (p.maxLightBonus || 0) + 2;
        toast(t("evDoneToast"));
        closeOverlay();
        renderMap();
      });
      return;
    }
    ev.apply(p);
    sfx.coin();
    toast(t("evDoneToast"));
    updateHud();
    renderMap();
  }, !ev.can(p));
  roomOption("walk", t("walkAway"), t("walkSub"), () => renderMap());
}

/* -------------------------------------------------------------------- end */
/** Daily score. Win: 500 + remaining HP x10 + gold held + speed + no-burn.
 *  Speed: 300 points decaying 1 per 5 seconds of run time (floor 0).
 *  Defeat: Ascent reached x40. */
function computeDailyResult(won) {
  const p = state.player;
  const node = state.currentRoomId ? state.map.nodes.get(state.currentRoomId) : null;
  const floor = won ? 15 : (node ? node.floor + 1 : 1);
  const elapsedMs = currentElapsedMs();
  const speed = won ? Math.max(0, 300 - Math.floor(elapsedMs / 5000)) : 0;
  const noBurn = won && !(state.stats.burns > 0) ? 150 : 0;
  const score = won ? 500 + p.hp * 10 + p.gold + speed + noBurn : floor * 40;
  return { won, floor, score, speed, noBurn, elapsedMs,
    hp: p.hp, maxHp: p.maxHp, gold: p.gold,
    turns: state.stats.turns || 0, burns: state.stats.burns || 0 };
}
/** Record a finished daily run. Only the day's first (official) run updates
 *  dailyBest / streak; practice replays leave both untouched. */
function recordDailyResult(result) {
  const dailyMeta = loadDailyMeta();
  if (state.daily.official) {
    if (result.score > dailyMeta.dailyBest) {
      dailyMeta.dailyBest = result.score;
      dailyMeta.bestDate = state.daily.dateKey;
    }
    dailyMeta.streak = dailyMeta.lastCompletedDate === shiftDateKey(state.daily.dateKey, -1)
      ? dailyMeta.streak + 1
      : dailyMeta.lastCompletedDate === state.daily.dateKey ? dailyMeta.streak : 1;
    dailyMeta.lastCompletedDate = state.daily.dateKey;
    dailyMeta.officialCompletedDate = state.daily.dateKey;
    dailyMeta.lastScore = result.score;
    // Persist BEFORE the end screen renders (scene previews compute the
    // same updated best/streak but must not pollute the real save).
    if (!state.sceneMode) saveDailyMeta(dailyMeta);
  }
  state.dailyMetaSnapshot = dailyMeta;
  return dailyMeta;
}
function dailyReportText() {
  const r = state.dailyResult;
  if (!r || !state.daily) return "";
  const dailyMeta = state.dailyMetaSnapshot || loadDailyMeta();
  const mode = t(state.daily.official ? "dailyOfficial" : "dailyPractice");
  const lines = [
    t("reportTitle", { date: state.daily.dateKey, mode }),
    t("reportModifier", { modifier: modifierName(state.daily.modifier),
      desc: modifierDesc(state.daily.modifier) }),
    r.won ? t("reportWin", { score: r.score })
      : t("reportLose", { floor: r.floor, score: r.score }),
    r.won ? t("reportBreakWin", { hp: r.hp, gold: r.gold, speed: r.speed, noBurn: r.noBurn })
      : t("reportBreakLose", { floor: r.floor }),
    t("reportStats", { hp: r.hp, maxHp: r.maxHp, gold: r.gold,
      time: formatElapsed(r.elapsedMs), turns: r.turns, burns: r.burns }),
    t("reportMeta", { best: dailyMeta.dailyBest, streak: dailyMeta.streak }),
  ];
  return lines.join("\n");
}
async function copyDailyReport() {
  const text = dailyReportText();
  if (!text) return;
  try {
    await navigator.clipboard.writeText(text);
    toast(t("reportCopied"));
    return;
  } catch { /* clipboard API unavailable: fall back to a temp textarea */ }
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed"; ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    if (ok) { toast(t("reportCopied")); return; }
  } catch { /* fall through to manual copy */ }
  // Last resort: show the report selected, ready for manual copy.
  const escaped = text.replace(/&/g, "&amp;").replace(/</g, "&lt;");
  openOverlay(t("copyReport"), `<pre class="daily-report-text">${escaped}</pre>`, "dailyReport");
  const pre = document.querySelector(".daily-report-text");
  if (pre) {
    const range = document.createRange();
    range.selectNodeContents(pre);
    const sel = window.getSelection();
    sel.removeAllRanges(); sel.addRange(range);
  }
  toast(t("reportCopyFailed"));
}
function renderEnd(won) {
  const p = state.player;
  const s = state.stats;
  $("end-title").textContent = t(won ? "endWinTitle" : "endLoseTitle");
  $("end-art").innerHTML = iconSvg(won ? "lantern" : "grave", "icon room-icon");
  $("end-text").innerHTML = t(won ? "endWinText" : "endLoseText");
  $("btn-again").textContent = t(state.daily ? "dailyAgain" : "newRun");
  $("btn-back-menu").textContent = t("backToMenu");
  const outcome=state.exp?.extractionResult;
  if(outcome){
   const last=outcome.outcome;
   $("end-title").textContent=last==="lost"?expT("失联 · 打捞未带回","Expedition lost"):
    last==="cleared"?expT("塔心攻克 · 打捞入库","Heart cleared · Haul secured"):expT("安全撤离 · 打捞入库","Extracted safely");
   $("end-art").innerHTML=iconSvg(last==="lost"?"grave":"chest","icon room-icon");
   $("end-text").textContent=last==="lost"
    ?expT("本次未入库打捞全部丢失："+outcome.held+"。以往纪录不受影响。","Lost unsecured salvage: "+outcome.held+". Previous records are safe.")
    :expT("从第 "+outcome.cabin+" 舱带回 "+outcome.secured+" 点打捞。","Secured "+outcome.secured+" salvage from Cabin "+outcome.cabin+".");
   if(state.exp.floodline&&last!=="lost")$("end-text").innerHTML+=
    expT(" 情报库存 +"+(outcome.intelEarned||0)+"，下局中央井可换航路情报。",
      " Intel bank +"+(outcome.intelEarned||0)+"; buy route intelligence at the next Central Shaft.");
   $("btn-again").textContent=expT("再开一次远征","New expedition");
  }
  const dailyBox = $("daily-result");
  const copyBtn = $("btn-copy-report");
  if (state.daily && state.dailyResult) {
    const r = state.dailyResult;
    const dailyMeta = state.dailyMetaSnapshot || loadDailyMeta();
    const mode = t(state.daily.official ? "dailyOfficial" : "dailyPractice");
    dailyBox.innerHTML =
      `<div>${t("dailyResultTitle", { date: state.daily.dateKey, mode })} · ` +
      `${modifierName(state.daily.modifier)}</div>` +
      `<div class="daily-score">${t("dailyScore", { score: r.score })}</div>` +
      `<div class="daily-break">${r.won
        ? t("dailyBreakWin", { hp: r.hp, gold: r.gold, speed: r.speed, noBurn: r.noBurn })
        : t("dailyBreakLose", { floor: r.floor })}</div>` +
      `<div class="daily-meta">${t("dailyMetaLine",
        { best: dailyMeta.dailyBest, streak: dailyMeta.streak })}` +
      (state.daily.official ? "" : ` · ${t("dailyPracticeNote")}`) +
      (state.sceneMode ? ` · ${t("dailySampleNote")}` : "") + `</div>`;
    dailyBox.classList.remove("hidden");
    copyBtn.textContent = t("copyReport");
    copyBtn.classList.remove("hidden");
  } else {
    dailyBox.classList.add("hidden");
    copyBtn.classList.add("hidden");
  }
  $("end-stats").innerHTML = [
    t("statBattles", { n: s.battlesWon }), t("statElites", { n: s.elites }),
    t("statDeck", { n: p.deck.length }), t("statDrafted", { n: s.cardsDrafted }),
    t("statGold", { n: s.goldEarned }), t("statRelics", { n: p.relics.length }),
    `HP: ${p.hp}/${p.maxHp}`,
    state.daily ? t("dailyChip", { date: state.daily.dateKey,
      modifier: modifierName(state.daily.modifier) }) : t("seed", { seed: state.seed }),
  ].map((x) => `<span>${x}</span>`).join("");
  showScreen("end");
}
function showEnd(won, expeditionEnding = won ? "cleared" : "lost") {
  state.endWon = won;
  if (!state.endRecorded) { // record once; language switches only re-render
    state.endRecorded = true;
    harvestCounters();
    if (state.tutorial) endTutorial();
    if(state.exp&&!state.sceneMode){
      const result=expeditionOutcome(state.exp,expeditionEnding,state.map.nodes.get(state.currentRoomId),state.seed,state.player.hp);
      if(result)result.intelEarned=recordExtraction(result,!!state.exp.floodline);
    }
    if (won && !state.exp && !state.sceneMode) {
      meta.stats.wins++;
      meta.deepBest = Math.max(meta.deepBest, state.deep);
      if (state.deep >= meta.deepUnlocked && meta.deepUnlocked < 5)
        meta.deepUnlocked = state.deep + 1;
    }
    refreshUnlocks();
    refreshHonors();
    clearRunSave();
    if (state.daily) {
      state.dailyResult = computeDailyResult(won);
      recordDailyResult(state.dailyResult);
    }
  }
  renderEnd(won);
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
    } else if (!onPick) {
      el.style.cursor = "pointer";
      el.addEventListener("click", () => openCardZoom(card));
    }
    grid.appendChild(el);
  }
}

function openHelp() {
  openOverlay(t("helpTitle"), t("helpHtml"), "help");
}

function openMapOverlay() {
  if(state.exp){openOverlay(expT("三舱路线","Cabin Routes"),CABINS.map((x,i)=>`<p>${i+1} · ${x.name[getLang()]}</p>`).join(""),"map");return;}
  const { lines, nodes } = mapBoardHtml(false);
  openOverlay(t("mapTitle"),
    `<div class="classic-map-board classic-overview classic-map-preview"><svg class="classic-map-lines" aria-hidden="true" preserveAspectRatio="none">${lines}</svg>` +
    `<div class="classic-map-nodes">${nodes}</div></div>` +
    `<div class="classic-preview-legend">${Object.entries(ROOM_TYPES).map(([type, r]) =>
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
    if (document.getElementById("card-zoom")) closeCardZoom();
    else if (overlayOpen) closeOverlay();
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
    event.preventDefault(); if (loadRunSave()) continueRun(); else startFromTitle(); return; // Enter/Space must not wipe a saved run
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
  if(loadRunSave(RUN_KEY)){
    openOverlay(expT("替换经典／每日存档？","Replace Classic or Daily progress?"),'<div id="classic-restart"></div>',"classic-restart");
    expButton($("classic-restart"),expT("确认开始新经典局","Confirm a new Classic run"),()=>{
      closeOverlay();beginClassicRun();
    },false,"big-btn");
    return;
  }
  beginClassicRun();
}
function beginClassicRun() {
  meta.stats.runs++;
  saveMeta();
  clearRunSave(RUN_KEY);
  newRun(Math.floor(Math.random() * 900000) + 100000, state.deepPick);
  renderMap();
  toast(t("chooseRoom"));
}

/** Start today's Daily Challenge. The first run started each UTC day is the
 *  official score run (locked at start, so quitting cannot reroll it);
 *  later same-day runs are practice. An unfinished saved daily resumes. */
function startDaily() {
  const info = dailyInfoFor();
  const save = loadRunSave();
  if (save?.daily?.dateKey === info.dateKey && save.screen !== "end") {
    continueRun();
    return;
  }
  const dailyMeta = loadDailyMeta();
  const official = dailyMeta.officialDate !== info.dateKey;
  if (official) {
    dailyMeta.officialDate = info.dateKey;
    saveDailyMeta(dailyMeta);
  }
  meta.stats.runs++;
  saveMeta();
  clearRunSave(RUN_KEY);
  newRun(info.seed, 0, { daily: { ...info, official } });
  renderMap();
  toast(t("dailyToast", { date: info.dateKey,
    modifier: modifierName(info.modifier), desc: modifierDesc(info.modifier) }));
}

/** Title screen: Continue button + Deep Dive selector (0-5, meta-gated). */
function renderTitle() {
  const save = loadRunSave();
  const cont = $("btn-continue");
  cont.classList.toggle("hidden", !save);
  $("btn-abandon").classList.toggle("hidden", !save);
  $("btn-abandon").textContent = t("abandonRun");
  if (save) {
    const node = save.currentRoomId
      ? save.floors.flat().find((n) => n.id === save.currentRoomId) : null;
    cont.textContent = t("continueRun", { floor: node ? node.floor + 1 : 1,
      hp: save.player.hp, maxHp: save.player.maxHp })
      + (save.deep > 0 ? ` · ${t("deepChip", { n: save.deep })}` : "");
  }
  const info = dailyInfoFor();
  const dailyMeta = loadDailyMeta();
  const savedDaily = save?.daily?.dateKey === info.dateKey;
  const officialAvailable = dailyMeta.officialDate !== info.dateKey;
  $("btn-daily").textContent = t(savedDaily ? "dailyContinue"
    : officialAvailable ? "dailyStart" : "dailyPracticeStart");
  $("daily-info").textContent = t("dailyInfo", { date: info.dateKey,
    modifier: modifierName(info.modifier), desc: modifierDesc(info.modifier) });
  $("daily-status").textContent =
    t(officialAvailable || savedDaily ? "dailyStatusOfficial" : "dailyStatusPractice")
    + " " + (dailyMeta.dailyBest > 0
      ? t("dailyBestStreak", { best: dailyMeta.dailyBest, streak: dailyMeta.streak })
      : t("dailyNoBest", { streak: dailyMeta.streak }));
  $("deep-label").textContent = t("deepLabel");
  $("btn-codex").textContent = t("codexBtn");
  const wrap = $("deep-buttons");
  wrap.innerHTML = "";
  for (let d = 0; d <= 5; d++) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "deep-btn" + (state.deepPick === d ? " deep-active" : "");
    btn.textContent = d === 0 ? t("deepNone") : `${d}`;
    btn.disabled = d > meta.deepUnlocked;
    btn.title = d > meta.deepUnlocked ? t("deepLocked", { n: d - 1 }) : t("deepDesc" + d);
    btn.addEventListener("click", () => { state.deepPick = d; renderTitle(); });
    wrap.appendChild(btn);
  }
  $("deep-desc").textContent = t("deepDesc" + state.deepPick);
  expTitle();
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
  if(scene==="intel-demo"){
    state.sceneMode=false;
    if(!extractionRecord().last)recordExtraction({outcome:"extracted",cabin:1,seed:342444,held:4,secured:4},true);
    if(!loadRunSave(EXP_KEY)){
      newRun(342444,0,{exp:randomExpFlex(342444),keeper:"tidehunter",floodline:true});
      renderMap();
    }
    showScreen("title");renderTitle();return;
  }
  if(scene==="knight-read"){
    // Direct drills do not alter the real expedition's stored route or balance.
    state.sceneMode=true;
    const seed=342444;
    newRun(seed,0,{exp:randomExpFlex(seed),keeper:"tidehunter",floodline:true});
    state.exp.ally="crab";
    state.currentRoomId="e2R3";state.visited.add("e2R3");
    startBattle("elite",state.map.nodes.get("e2R3").floor);
    const b=state.battle,knight=b.enemies[0];
    knight.hp=knight.maxHp=84;knight.strength=0;knight.scriptIdx=2;
    knight.intent={...ENEMY_LIBRARY.hermit.moves[1]};
    b.light=4;
    const hand=()=>["lampStrike","lampStrike","tideGuard","tideGuard","lampStrike"].map(id=>makeCard(id));
    b.hand=hand();b.drawPile=[...hand(),...["trimValve","tideGuard","tideGuard","tideGuard","lampStrike"].map(id=>makeCard(id)),...hand()].reverse();
    renderBattle();
    toast(expT("读招演练：前两回合各打两张亮面挥击。第三回合可试着用暗攻拆遮灯。",
      "Read drill: play two bright strikes on each of the first two turns. Then try foiling Shade with a dark attack."));
    return;
  }
  if(scene==="evac-ui"){
    const seed=342444;
    newRun(seed,0,{exp:randomExpFlex(seed),keeper:"tidehunter",floodline:true});
    state.currentRoomId="e1U";
    ["e1H","e1L1","e1L2","e1G","e1U"].forEach(id=>state.visited.add(id));
    state.exp.seals[0]=true;
    state.exp.salvage=[4,0,0];
    recordExtraction({outcome:"extracted",cabin:1,seed,held:4,secured:4});
    renderMap();
    showScreen("title");renderTitle();
    return;
  }
  if(scene==="crab-alliance"){
    const seed=342444;
    newRun(seed,0,{exp:randomExpFlex(seed),keeper:"tidehunter",floodline:true});
    state.exp.ally="crab";
    state.currentRoomId="e2R3";
    state.visited.add("e2R3");
    startBattle("elite",state.map.nodes.get("e2R3").floor);
    const b=state.battle, knight=spawnEnemy("hermit",b.rng);
    knight.intent={...ENEMY_LIBRARY.hermit.moves.find(m=>m.interruptible)};
    knight.scriptIdx=3;
    b.enemies=[knight,spawnEnemy("guppy",b.rng)];
    b.light=2;
    b.hand=["tideGuard","lampStrike","tideGuard","lampStrike","tideGuard"].map(id=>makeCard(id));
    renderBattle();
    toast(expT("并肩演练：先用暗面提灯挥击打骑士，再下令螃蟹撞同一目标。","Co-op drill: use a dark Lantern Strike on the Knight, then order the crab to hit it."));
    return;
  }
  if(["flood","atlas","ram","crew","stance-light","stance-tide"].includes(scene)){
    if(["flood","atlas"].includes(scene)&&loadRunSave(EXP_KEY)){continueRun(EXP_KEY);return;}
    const seed=342444;
    newRun(seed,0,{exp:randomExpFlex(seed),keeper:"tidehunter",floodline:true});
    if(scene==="ram"||scene==="stance-light"||scene==="stance-tide"){
      state.exp.ally="guppy";
      state.exp.crewStance=scene==="stance-light"?"lamp":"tide";
      state.currentRoomId="e2R3";
      state.visited.add("e2R3");
      startBattle("elite",state.map.nodes.get("e2R3").floor);
      const b=state.battle,elite=b.enemies[0];
      if(scene==="stance-light"){
        b.enemies=[spawnEnemy("crab",expRng("sample")),spawnEnemy("guppy",expRng("sample"))];
        b.light=6;
        b.hand=["tideGuard","tideGuard","tideGuard","lampStrike","lampStrike"].map(id=>makeCard(id));
        toast(expT("灯侧演练：先呼援把灯火从 6 提到 8，再打亮面的挥击。","Lamp drill: assist from 6 to 8 Light, then play your bright strikes."));
      }else{
        elite.intent={...ENEMY_LIBRARY.hermit.moves.find(m=>m.interruptible)};
        elite.scriptIdx=3;
        b.enemies.push(spawnEnemy("crab",expRng("sample")));
        if(scene==="stance-tide"){
          b.light=2;
          b.hand=["tideGuard","lampStrike","tideGuard"].map(id=>makeCard(id));
          toast(expT("潮侧演练：先暗面挥击挂盐，再点名撞同一个骑士。","Tide drill: dark-strike the Knight to apply Brine, then ram the same target."));
        }
      }
      renderBattle();
    }else if(scene==="crew"){
      state.exp.firstCombat=false;
      state.currentRoomId="e1C2";
      ["e1C1","e1C2"].forEach(id=>state.visited.add(id));
      startBattle("battle",state.map.nodes.get("e1C2").floor);
      for(const enemy of state.battle.enemies)enemy.hp=Math.floor(enemy.maxHp*.25);
      renderBattle();
      toast(expT("签约练习：敌人已压到可交涉血线。","Contract practice: the enemies are already wounded."));
    }else renderMap();
    return;
  }
  if(scene==="guide"){
    if(loadRunSave(EXP_KEY)){continueRun(EXP_KEY);return;}
    const seed=342444;
    newRun(seed,0,{exp:randomExpFlex(seed),keeper:"tidehunter"});
    renderMap();
    return;
  }
  if(scene==="winch"){
    const seed=777;
    newRun(seed,0,{exp:randomExpFlex(seed),keeper:"lamplighter"});
    state.currentRoomId="e1R3";
    state.visited=new Set(["e1H","e1R1","e1R2","e1R3"]);
    state.exp.trail=["e1H>e1R1","e1R1>e1R2","e1R2>e1R3"];
    state.player.hp=34;
    startBattle("elite",state.map.nodes.get(state.currentRoomId).floor);
    toast(expT("吊索试打：练习进度与正式试玩分开。","Winch sample: practice uses a separate save."));
    return;
  }
  if (scene === "daily-end" || scene === "daily-lose") {
    const info = dailyInfoFor();
    newRun(info.seed, 0, { daily: { ...info, official: true } });
    const won = scene === "daily-end";
    state.currentRoomId = state.map.floors[won ? 14 : 5][0].id;
    state.visited.add(state.currentRoomId);
    state.player.hp = won ? 38 : 0;
    state.player.gold = 87;
    state.player.relics = ["charredWick", "crackedLens"];
    state.stats = { battlesWon: won ? 8 : 5, cardsDrafted: 6, goldEarned: 214,
      rooms: won ? 15 : 6, elites: 1, turns: 34, burns: 0 };
    state.elapsedBeforeMs = 8 * 60000 + 24000; // 8:24 -> speed 200
    state.runStartedAt = Date.now();
    showEnd(won);
    return;
  }
  if (scene === "tutorial") {
    meta.tutorialDone = false;
    newRun(20261213);
    state.currentRoomId = state.map.floors[0][0].id;
    state.visited.add(state.currentRoomId);
    startBattle("battle", 0);
    return;
  }
  if (scene === "shop") {
    newRun(20261213);
    state.player.gold = 120;
    state.currentRoomId = state.map.floors[3][0].id;
    state.visited.add(state.currentRoomId);
    state.shop = rollShopStock();
    renderShop();
    return;
  }
  if (scene === "event") {
    newRun(20261213);
    const evIdx = Number(new URLSearchParams(window.location.search).get("ev") || 0);
    state.currentRoomId = state.map.floors[2][0].id;
    state.visited.add(state.currentRoomId);
    state.roomData = { event: evIdx };
    renderMystery();
    return;
  }
  if (scene === "fallen") {
    newRun(20261213);
    const p2 = state.player;
    p2.hp = 52; p2.gold = 120;
    p2.relics = ["charredWick", "moonEye", "crackedLens"];
    p2.deck.push(makeCard("anchorDrop"), makeCard("prismLens"), makeCard("riptide"));
    state.currentRoomId = state.map.floors[14][0].id;
    state.visited.add(state.currentRoomId);
    // Force the Fallen Keeper regardless of the boss coin flip.
    startBattle("boss", 14);
    const b2 = state.battle;
    if (b2.enemies[0].id !== "fallenKeeper") {
      const fallen = spawnEnemy("fallenKeeper", state.rng, 0);
      b2.enemies = [fallen];
    }
    b2.enemies[0].hp = 121;
    b2.enemies[0].intent = { kind: "attack", value: 12, dimValue: 15, lightDrain: 2, label: "Light-crushing blow" };
    b2.hand = [makeCard("focusBeam"), makeCard("tideGuard", true), makeCard("lampStrike"),
      makeCard("shadowRiposte"), makeCard("coronaFall")];
    b2.block = 9; b2.energy = 3; b2.light = 6;
    setLog(t("logLightTheft", { light: 6 }));
    renderBattle();
    return;
  }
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
    state.currentRoomId = state.map.floors[14][0].id;
    state.visited.add(state.currentRoomId);
    startBattle("boss", 14);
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

/** 潮痕图鉴: honors + cards seen + creatures met (meta-persisted). */
function openCodex() {
  const cardIds = Object.keys(CARD_LIBRARY).filter((id) => CARD_LIBRARY[id].rarity !== "junk");
  const enemyIds = Object.keys(ENEMY_LIBRARY);
  const honorHtml = HONORS.map((h) => {
    const got = meta.honors.includes(h.id);
    const key = "honor" + h.id[0].toUpperCase() + h.id.slice(1);
    return `<div class="codex-honor${got ? " got" : ""}">${iconSvg(h.icon, "icon")}
      <div><b>${got ? t(key) : t("codexLocked")}</b><small>${t(key + "Desc")}</small></div></div>`;
  }).join("");
  const cardHtml = cardIds.map((id) => meta.codex.cards.includes(id)
    ? `<span class="codex-chip">${cardDisplayName(makeCard(id))}</span>`
    : `<span class="codex-chip locked">${t("codexLocked")}</span>`).join("");
  const enemyHtml = enemyIds.map((id) => meta.codex.enemies.includes(id)
    ? `<span class="codex-chip">${enemyDisplayName({ id, name: ENEMY_LIBRARY[id].name })}</span>`
    : `<span class="codex-chip locked">${t("codexLocked")}</span>`).join("");
  openOverlay(t("codexTitle"),
    `<h3>${t("codexHonors")} ${meta.honors.length}/${HONORS.length}</h3><div class="codex-honors">${honorHtml}</div>` +
    `<h3>${t("codexCards", { n: meta.codex.cards.filter((id) => cardIds.includes(id)).length, total: cardIds.length })}</h3><div class="codex-chips">${cardHtml}</div>` +
    `<h3>${t("codexEnemies", { n: meta.codex.enemies.length, total: enemyIds.length })}</h3><div class="codex-chips">${enemyHtml}</div>`,
    "codex");
}

/* ------------------------------------------------------------------- boot */
$("btn-start").addEventListener("click", startFromTitle);
$("btn-codex").addEventListener("click", openCodex);
$("btn-daily").addEventListener("click", startDaily);
$("btn-copy-report").addEventListener("click", copyDailyReport);
$("btn-continue").addEventListener("click", () => continueRun(RUN_KEY));
$("btn-abandon").addEventListener("click", () => { clearRunSave(RUN_KEY); renderTitle(); });
$("btn-skip-tutorial").addEventListener("click", () => { endTutorial(); renderBattle(); });
$("btn-again").addEventListener("click", () => {
  if(state.exp)openExpStart();else if (state.daily) startDaily(); else startFromTitle();
});
$("btn-run-home").addEventListener("click",returnRunHome);
$("btn-back-menu").addEventListener("click", () => {
  state.daily = null; state.dailyResult = null; state.dailyMetaSnapshot = null;
  showScreen("title"); renderTitle();
});
document.addEventListener("pointerdown", (e) => { if (state.touchPreviewUid && !e.target.closest("#hand .card")) { state.touchPreviewUid = null; renderBattle(); } });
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
  setSoundEnabled(state.soundOn);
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
  $("mode-exp-title").textContent=expT("三舱远征","Three Cabins Expedition");
  $("mode-exp-copy").textContent=expT("拉索还是清场 · 战利品要活着带回","Winch or fight · bring the haul back alive");
  $("mode-classic-title").textContent=expT("经典下潜","Classic Descent");
  $("mode-classic-copy").textContent=expT("15 层全图 · 固定起手 · 自选深潜难度","15-depth tower · standard starting deck · optional Deep Dive tiers");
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
  updateRotateHint();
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
    else if(state.overlayKind==="exp-start")closeOverlay();
    // "pick" overlays keep their callbacks; their cards re-render next open.
  }
  if (state.screen === "title") renderTitle();
  else if (state.screen === "map") renderMap();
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

const updateRotateHint=installOrientation(window,document,(kind)=>{
 const zh=getLang()==="zh";
 const copy={
  button:zh?"横屏模式":"Landscape mode",
  exit:zh?"退出全屏":"Exit fullscreen",
  restore:zh?"退出横屏":"Exit landscape",
  hint:zh?"锁不了横屏时，游戏会在网页内转 90°，不需要打开自动旋转。":"When the browser cannot lock landscape, the game rotates inside the page instead."
 };
 return copy[kind];
});
if(document.documentElement.dataset.lightMode!=="1")makeBubbles();
loadMeta();
state.deepPick = Math.min(meta.deepUnlocked, 5);
applyStaticI18n();
updateRotateHint();
newRun(20261213);
const scene = testScene;
if (scene) { state.sceneMode = scene !== "tutorial"; setupScene(scene); }
else { showScreen("title"); renderTitle(); }
document.documentElement.dataset.booted="1";

/* First gesture unlocks Web Audio + starts the deep-sea ambience. */
if(document.documentElement.dataset.lightMode!=="1")for (const ev of ["pointerdown", "keydown", "touchstart"])
  document.addEventListener(ev, () => unlockAudio(), { once: true, passive: true });
