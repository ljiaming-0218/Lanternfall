// Battle rules: lamp oil, Lantern Light, drawing, playing cards, enemy
// turns, statuses. (Internal field names keep "energy"; the UI calls it Oil.)
// Functions mutate the battle state and return "events" the UI turns into
// floating numbers, shakes and log lines. No DOM in here.

import { cardDef, cardDisplayName, makeCard, shuffleInPlace } from "./cards.js";
import { ENEMY_LIBRARY, enemyDisplayName, crewHitCut, intentHitDamage, moveDisplayLabel, rollIntent } from "./enemies.js";
import { t, getLang } from "./i18n.js";
import { echoSuccessor, expOpening, keeperSpec } from "./expedition.js";
const tx=(zh,en)=>getLang()==="zh"?zh:en;
const note=(events,zh,en)=>events.push({kind:"status",text:tx(zh,en)});
function echoMove(b,to){b.echo.uid=to;b.echo.wait=to===null;}
export function expeditionPreview(b,c){
 if(!c?.id)return "";
 const dark=isDarkCard(b,c),d=cardDef(c);
 const out=[];
 if(b.keeper==="tidehunter"&&b.keeperGuardTurn!==b.turn&&dark&&d.type==="attack")out.push(tx("逐潮 · 打出获 3 格挡","Tidehunter · gain 3 Block"));
 if(b.echo?.uid===c.uid){
   if(!dark)out.push(tx("亮面净化回声","Light purifies the echo"));
   else {
    const next=b.hand.find(x=>x.uid===echoSuccessor(b.hand,c.uid));
    out.push(b.echo.movedTurn===b.turn?tx("本回合已传递：印记留在此牌","Already moved this turn; mark stays")
      :next?tx("回声转给 "+cardDisplayName(next),"Echo moves to "+cardDisplayName(next)):tx("回声转给下一张抽到的牌","Echo moves to the next draw"));
    if(!b.echo.reward)out.push(tx("首次暗放：+1 油、抽 1","+1 Oil and draw 1 on first dark release"));
   }
 }
 if(b.expWire && !d.expWire && b.expChain.hits<2){
   const q=b.expChain;const connected=q.last&&(q.last.dark===dark||q.last.type===d.type);
   out.push(connected&&q.n===2?tx("本牌接通：+2 油、抽 1","Completes circuit: +2 Oil, draw 1"):
     tx("接线 "+(connected?q.n+1:1)+"/3","Circuit "+(connected?q.n+1:1)+"/3"));
 }
 return out.join(" · ");
}


export function newBattle(player, enemies, rng, opts = {}) {
  const battle = {
    enemies, rng, turn: 1, busy: false, over: false, won: false,
    drawPile: shuffleInPlace([...player.deck], rng),
    hand: [], discardPile: [], exhaustPile: [],
    energy: 0, maxEnergy: player.baseEnergy,
    block: player.relics.includes("coralArmor") ? 8 : 0,
    radiance: player.relics.includes("stormGlass") ? 1 : 0,
    ward: 0, storm: 0, weak: 0, vulnerable: 0,
    // Start light: 5 normally, Deep-3 starts at 3, Phosphor Lamp at 2.
    // A daily modifier may pin it (Dim Start 2 / Blazing Start 8).
    light: opts.startLight ?? (player.relics.includes("phosphorLamp") ? 2 : (opts.deep >= 3 ? 3 : 5)),
    dailyModifier: opts.dailyModifier || null,
    maxLight: 10 + (player.maxLightBonus || 0),
    dimSkillUsed: false, // Lantern Light 0..10 — see lightTier/lightBonus below
    cardsPlayed: 0, deep: opts.deep || 0, relics: [...player.relics],
    // v3 core: Light Window + Burn. dialCount resets each turn, burnUsed per battle.
    dialUsed: false, dialCount: 0, burnUsed: false,
    watchUsed: false, crossedUids: new Set(),
    counters: { dials: 0, burns: 0, crossings: 0, darkPlays: 0, blazing: 0 },
    // expansion state
    nextOil: 0, thorns: 0, searingHood: 0, hoodUsed: false, noonBeacon: false,
    trenchEcho: 0, salineMist: 0, retainBlock: 0, refractNext: false,
    keeper:keeperSpec(opts.keeper)?.id||null, keeperGuardTurn:0, keeperLitPlays:0, keeperExtraDial:0,
    allowParley:opts.allowParley===true, contractParley:opts.contractParley===true, companion:companionKind(opts.companion)?opts.companion:null,
    companionStance: ["lamp","tide"].includes(opts.companionStance)?opts.companionStance:null,
    crabCrew: opts.crabCrew && opts.companion==="crab" ? {hp:10,maxHp:10,actedTurn:0,cover:0,crashUsed:false} : null,
    knightReads: opts.knightReads ? {bright:0,dark:0,guard:0,streak:0,pending:false,used:false} : null,
    darkBrineTurn:new Map(), companionUsed:false, recruited:false, pactMarks:new Set(),
    habits:{bright:0,dark:0,guard:0}, counter:opts.counter&&enemies.length?{kind:opts.counter,uid:enemies[0].uid,used:false}:null,
    lightFromRight:false, expWire:false, expChain:{last:null,n:0,hits:0},
    echo: opts.echoUid == null ? null : {uid:opts.echoUid,wait:false,movedTurn:0,reward:false},
  };
  if(battle.keeper==="lamplighter")battle.light=Math.min(battle.maxLight,battle.light+2);
  if(opts.expOpening)expOpening(battle.drawPile,rng);
  return battle;
}

/** Lantern Light tiers: DIM (0-3) / LIT (4-7) / BLAZING (8-10). */
export function lightTier(light) {
  return light >= 8 ? "BLAZING" : light >= 4 ? "LIT" : "DIM";
}
/** Flat attack bonus: LIT +1, BLAZING +2. */
export function lightBonus(light) {
  return light >= 8 ? 2 : light >= 4 ? 1 : 0;
}
/**
 * Light Window (v3 core): the lantern lights the hand from the left.
 * DIM lights 1 card, LIT lights 3, BLAZING lights the whole hand.
 * Cards past the window sit in the Dark and mutate when played:
 *  - Attack: direct damage halved (floor, min 1), applies 2 Brine once per card.
 *  - Skill: +3 Block, Lantern Light -1.
 *  - Power: costs 1 less Oil (min 0), Lantern Light -2.
 * Playing a card shifts the rest left; new draws enter at the far right.
 */
export function litCount(light, handSize = Infinity, relics = []) {
  let n = light >= 8 ? Infinity : light >= 4 ? 3 : 1;
  if (light < 4 && relics.includes("crackedLens")) n += 1; // Cracked Lens: DIM lights 2
  return Math.min(n, handSize);
}
const litOf = (battle) => litCount(battle.light, Infinity, battle.relics || []);
/** Is this hand card currently outside the Light Window? */
export function isDarkCard(battle, card) {
  const idx = battle.hand.indexOf(card);
  return idx >= 0 && (battle.lightFromRight ? battle.hand.length-1-idx : idx) >= litOf(battle);
}
/** Oil cost right now (dark Powers are 1 cheaper). */
export function effectiveCost(battle, card) {
  const d = cardDef(card);
  return isDarkCard(battle, card) && d.type === "power"
    ? Math.max(0, d.cost - 1) : d.cost;
}

/** Snapshot which hand cards sit in the Dark (by uid) before an action. */
function darkSnapshot(battle) {
  return new Map(battle.hand.map(c => [c.uid, isDarkCard(battle,c)]));
}
/** Relic triggers for cards that crossed Dark -> Light during an action. */
function resolveCrossings(player, battle, before, events) {
  battle.hand.forEach((card) => {
    if (before.get(card.uid) !== true || isDarkCard(battle,card)) return;
    if (battle.crossedUids.has(card.uid)) return;
    battle.crossedUids.add(card.uid);
    battle.counters.crossings++;
    if (battle.relics.includes("charredWick")) {
      battle.block += 3;
      events.push({ kind: "block", who: "keeper", amount: 3, text: t("logCrossBlock") });
    }
    if (battle.relics.includes("moonEye")) {
      const alive = battle.enemies.filter((e) => e.hp > 0);
      if (alive.length) {
        const tgt = alive.reduce((a, b) => (a.hp < b.hp ? a : b));
        damageEnemy(player, battle, tgt, 5, events, t("logCrossEye"), 0);
      }
    }
  });
  // Crossings can kill the last enemy (Moon Eye on Shift/Burn): settle now.
  checkBattleEnd(player, battle, events);
}
/** Keeper's Watch: first entry into BLAZING each battle draws 2. */
function checkWatch(battle, prevLight, events) {
  if (prevLight < 8 && battle.light >= 8) {
    battle.counters.blazing++;
    if (battle.relics.includes("keeperWatch") && !battle.watchUsed) {
      battle.watchUsed = true;
      drawCards(battle, 2, events);
      events.push({ kind: "info", text: t("logWatch") });
    }
  }
}
export function dialLimit(battle) {
  let n = battle.relics && battle.relics.includes("brassDial") ? 2 : 1;
  if (battle.dailyModifier === "doubleShift") n += 1; // daily: Shift twice
  if (battle.deep >= 3 && battle.turn === 1) n += 1; // Deep-3: free extra dial on turn 1
  return n+(battle.keeperExtraDial||0);
}

/** Dial the lamp (free, 1/turn; Brass Dial 2): leftmost hand card -> right end. */
export function rotateHand(player, battle, events) {
  // Back-compat: old callers passed (battle, events).
  if (events === undefined) { events = battle; battle = player; player = null; }
  if (battle.over || battle.dialCount >= dialLimit(battle) || battle.hand.length < 2) return false;
  const before = darkSnapshot(battle);
  battle.hand.push(battle.hand.shift());
  battle.dialCount++;
  battle.dialUsed = battle.dialCount >= dialLimit(battle);
  battle.counters.dials++;
  if (battle.relics.includes("reverseCompass") && battle.hand[0]) {
    const left = battle.hand[0];
    left.tempCost = Math.max(0, cardDef(left).cost - 1);
    events.push({ kind: "info", text: t("logCompass", { name: cardDisplayName(left) }) });
  }
  events.push({ kind: "info", text: t("logDial") });
  if(battle.keeper==="bellwright"&&battle.counters.dials%2===0){
    battle.energy++;
    note(events,"修钟匠 · 两次拨灯返还 1 油","Bellwright · two dials return 1 Oil");
  }
  if (player) resolveCrossings(player, battle, before, events);
  return true;
}

/**
 * Burn a hand card (once per battle): permanently remove it from the run's
 * deck, gain 1 Oil, +2 Lantern Light, draw 1. Forbidden at 5 or fewer cards.
 * Sunken Oil Flask: heal 5.
 */
export function burnCard(player, battle, card, events) {
  const idx = battle.hand.indexOf(card);
  if (battle.over || battle.burnUsed || idx < 0 || player.deck.length <= 5) return false;
  const before = darkSnapshot(battle);
  const prevLight = battle.light;
  battle.hand.splice(idx, 1);
  const deckIdx = player.deck.indexOf(card);
  if (deckIdx >= 0) player.deck.splice(deckIdx, 1);
  if(battle.echo?.uid===card.uid){battle.echo=null;note(events,"烧掉标记牌：回声净化","Burned the marked card: echo cleared");}
  battle.burnUsed = true;
  battle.counters.burns++;
  battle.energy += 1;
  battle.light = Math.min(battle.maxLight || 10, battle.light + 2);
  events.push({ kind: "burn", who: "keeper", amount: 2,
    text: t("logBurn", { name: cardDisplayName(card), n: player.deck.length }) });
  if (battle.relics.includes("sunkenOil")) healKeeper(player, 5, events, t("logSunkenOil"));
  drawCards(battle, 1, events);
  checkWatch(battle, prevLight, events);
  resolveCrossings(player, battle, before, events);
  return true;
}

const LIGHT_NAME = /light|lantern|ember|flare|beacon|lamp|flame|wick|prism|nova/i;
/** How much Lantern Light playing this card kindles (0 = not a light card). */
export function cardLightGain(card) {
  const d = cardDef(card);
  if (d.light !== undefined) return d.light;
  return LIGHT_NAME.test(d.name) ? 2 : 0;
}

export function startPlayerTurn(player, battle, events) {
  if(battle.crabCrew)battle.crabCrew.cover=0;
  battle.expChain={last:null,n:0,hits:0};
  battle.keeperLitPlays=0;battle.keeperExtraDial=0;
  battle.lightFromRight=false;
  battle.block = Math.min(battle.retainBlock || 0, battle.block);
  battle.dimSkillUsed = false; battle.hoodUsed = false;
  battle.dialUsed = false; battle.dialCount = 0; battle.crossedUids = new Set();
  for (const c of [...battle.hand, ...battle.discardPile]) delete c.tempCost;
  // Fallen Keeper passive — Light Theft: steals 2 Lantern Light each turn,
  // converting each stolen point into 4 Block (max +8).
  const fallen = battle.enemies.find((e) => e.id === "fallenKeeper" && e.hp > 0);
  if (fallen && battle.turn > 1 && battle.light > 0) {
    const stolen = Math.min(2, battle.light);
    battle.light -= stolen;
    fallen.block += stolen * 4;
    events.push({ kind: "status", who: "keeper", text: t("logLightTheft", { light: battle.light }) });
  }
  battle.energy = battle.maxEnergy + (player.relics.includes("brassKey") ? 1 : 0) + (battle.nextOil || 0);
  battle.nextOil = 0;
  if (battle.salineMist > 0) {
    for (const e of battle.enemies) if (e.hp > 0) e.brine += battle.salineMist;
    events.push({ kind: "status", text: t("logBrineAll", { n: battle.salineMist }) });
  }
  if (battle.ward > 0) {
    battle.block += battle.ward;
    events.push({ kind: "block", who: "keeper", amount: battle.ward, text: t("logWard", { n: battle.ward }) });
  }
  if (battle.storm > 0) {
    const alive = battle.enemies.filter((e) => e.hp > 0);
    if (alive.length) {
      const target = alive[Math.floor(battle.rng() * alive.length)];
      damageEnemy(player, battle, target, battle.storm + lightBonus(battle.light), events, t("logStormZap"), lightBonus(battle.light));
    }
  }
  const drawCount = 5 + (player.relics.includes("tideClock") ? 1 : 0);
  drawCards(battle, drawCount, events);
  checkBattleEnd(player, battle, events); // storm zap may end it
}

export function drawCards(battle, count, events) {
  for (let i = 0; i < count; i++) {
    if (battle.hand.length >= 10) break;
    if (battle.drawPile.length === 0) {
      if (battle.discardPile.length === 0) break;
      battle.drawPile = shuffleInPlace([...battle.discardPile], battle.rng);
      battle.discardPile = [];
      events.push({ kind: "info", text: t("logShuffle") });
    }
    const drawn=battle.drawPile.pop();
    battle.hand.push(drawn);
    if(battle.echo?.wait)echoMove(battle,drawn.uid);
  }
}

/** Damage after Radiance / relics / Glow-mark / Dim are applied. */
export function previewDamage(player, battle, card, enemy, alreadyLit = false, dark = false) {
  const d = cardDef(card);
  // Before playing, preview the brightness after this card kindles; during
  // resolution the light has already risen, so don't count the gain twice.
  const litLight = alreadyLit ? battle.light
    : Math.min(battle.maxLight || 10, battle.light + cardLightGain(card));
  let base = d.dmg || 0;
  if (d.blazingDmg && litLight >= 8) base = d.blazingDmg;
  if (d.coronaPer) base = battle.light * d.coronaPer;
  if (d.riposte) base = Math.floor(battle.block * (battle.light <= 3 ? d.riposteDim : d.riposte));
  let dmg = base + battle.radiance + lightBonus(litLight)
    + (player.relics.includes("sharkTooth") ? 1 : 0);
  if (d.brineBonus && enemy && enemy.brine > 0) dmg += d.brineBonus;
  if (d.needleBonus && enemy?.intent
      && (enemy.intent.interruptible || enemy.intent.windupNext || enemy.intent.kind === "charge"))
    dmg += d.needleBonus;
  if (battle.refractNext && d.type === "attack") dmg *= 2;
  if (d.execute && enemy && enemy.hp * 2 <= enemy.maxHp) dmg *= 2;
  if (battle.weak > 0) dmg = Math.floor(dmg * 0.75);
  if (enemy && enemy.vulnerable > 0) dmg = Math.floor(dmg * 1.5);
  // Dark-face Attack: direct damage halved (floor, minimum 1).
  if (dark && d.type === "attack" && d.dmg && !player.relics.includes("phosphorLamp"))
    dmg = Math.max(1, Math.floor(dmg / 2));
  return Math.max(0, dmg);
}

function damageEnemy(player, battle, enemy, rawAmount, events, source, bonus = 0) {
  if (enemy.hp <= 0) return 0;
  const blocked = Math.min(enemy.block, rawAmount);
  enemy.block -= blocked;
  const dealt = rawAmount - blocked;
  enemy.hp = Math.max(0, enemy.hp - dealt);
  events.push({ kind: "damage", who: enemy.uid, amount: dealt, blocked, bonus,
    text: t("logHitEnemy", { source, name: enemyDisplayName(enemy), dealt,
      blocked: blocked ? t("logBlocked", { n: blocked }) : "" }) });
  if (enemy.hp <= 0) events.push({ kind: "death", who: enemy.uid, text: t("logDeathSink", { name: enemyDisplayName(enemy) }) });
  else if (enemy.boss && !enemy.phase2 && enemy.hp * 2 <= enemy.maxHp) {
    enemy.phase2 = true; enemy.strength += 1;
    enemy.brine = Math.floor(enemy.brine / 2);
    enemy.vulnerable = Math.floor(enemy.vulnerable / 2);
    enemy.weak = Math.floor(enemy.weak / 2);
    if (battle.deep >= 5) enemy.block += 12;
    if (enemy.id === "fallenKeeper") {
      // Half-health: light -4 (not snuffed out) and he is Glow-marked +2,
      // opening a dark-face counter window.
      battle.light = Math.max(0, battle.light - 4);
      enemy.vulnerable += 2;
      events.push({ kind: "status", who: enemy.uid, text: t("logFallenPhase") });
    } else {
      battle.light = Math.max(0, battle.light - 4);
      events.push({ kind: "status", who: enemy.uid, text: t("logBossPhase") });
    }
  }
  return dealt;
}

export function damageKeeper(player, battle, rawAmount, events, source, crewHit=null) {
  let amount = rawAmount;
  if (battle.vulnerable > 0) amount = Math.floor(amount * 1.5);
  if(crewHit)amount-=crewHitCut(crewHit.intent,crewHit.index,amount);
  const blocked = Math.min(battle.block, amount);
  battle.block -= blocked;
  let dealt = amount - blocked;
  const crab=battle.crabCrew;
  if(crab?.hp>0 && crab.cover>0 && dealt>0){
    const intercepted=Math.min(crab.hp,crab.cover,dealt);
    crab.hp-=intercepted;crab.cover-=intercepted;dealt-=intercepted;
    note(events,"锈铜蟹替你承受 "+intercepted+" 点伤害"+(crab.hp===0?"，本场退场。":"。"),
      "Rust Crab takes "+intercepted+" damage for you"+(crab.hp===0?" and retreats.":"."));
  }
  player.hp = Math.max(0, player.hp - dealt);
  events.push({ kind: "hurt", who: "keeper", amount: dealt, blocked,
    text: t("logHitKeeper", { source, dealt,
      blocked: blocked ? t("logBlocked", { n: blocked }) : "" }) });
  return dealt;
}

export function healKeeper(player, amount, events, source) {
  const healed = Math.min(amount, player.maxHp - player.hp);
  player.hp += healed;
  if (healed > 0) events.push({ kind: "heal", who: "keeper", amount: healed, text: t("logHeal", { source, n: healed }) });
  return healed;
}

/**
 * Play a hand card. `target` is an enemy instance for targeted cards.
 * Returns false (and changes nothing) when the card cannot be played.
 */
export function playCard(player, battle, card, target, events) {
  const d = cardDef(card);
  const idx = battle.hand.indexOf(card);
  // Light Window: zone is judged at the moment of play, before this card
  // kindles the lantern. Playing shifts the remaining hand left.
  const dark = isDarkCard(battle,card);
  const cost = dark && d.type === "power" ? Math.max(0, d.cost - 1) : d.cost;
  if (idx < 0 || battle.over || cost > battle.energy) return false;
  const beforeDark = darkSnapshot(battle);
  const prevLight = battle.light;
  const echoPlayed=battle.echo?.uid===card.uid;
  const echoNext=echoPlayed?echoSuccessor(battle.hand,card.uid):null;
  if (dark) battle.counters.darkPlays++;
  battle.hand.splice(idx, 1);
  battle.energy -= cost;
  battle.cardsPlayed++;
  if(d.type==="attack"&&d.dmg)battle.habits[dark?"dark":"bright"]++;
  else if(d.type==="skill"&&d.block>=3)battle.habits.guard++;
  const read=battle.knightReads;
  if(read&&!read.used){
   if(d.type==="attack"&&d.dmg)read[dark?"dark":"bright"]++;
   else if(d.type==="skill"&&d.block>=3)read.guard++;
  }
  const name = cardDisplayName(card);
  events.push({ kind: "play", text: t("logPlay", { name }) });

  if(battle.keeper==="tidehunter"&&dark&&d.type==="attack"&&battle.keeperGuardTurn!==battle.turn){
    battle.keeperGuardTurn=battle.turn;battle.block+=3;
    events.push({kind:"block",who:"keeper",amount:3,text:tx("逐潮者 · 暗攻获得 3 格挡","Tidehunter · dark attack grants 3 Block")});
  }

  const gain = cardLightGain(card);
  if (gain > 0 && battle.light < (battle.maxLight || 10)) {
    battle.light = Math.min(battle.maxLight || 10, battle.light + gain);
    events.push({ kind: "light", who: "keeper", amount: gain,
      text: t("logLightRise", { light: battle.light, tier: t("tier" + lightTier(battle.light)),
        attacks: lightBonus(battle.light) ? t("logLightAttacks", { n: lightBonus(battle.light) }) : "" }) });
  }
  if (d.lightDelta) battle.light = Math.max(0, Math.min(battle.maxLight || 10, battle.light + d.lightDelta));
  if (d.trimValve) {
    if (battle.light <= 5) battle.light = Math.min(battle.maxLight || 10, battle.light + d.trimValve);
    else { battle.light = Math.max(0, battle.light - d.trimValve); drawCards(battle, 2, events); }
  }
  if (battle.searingHood > 0 && !battle.hoodUsed && battle.light >= 8) {
    battle.hoodUsed = true;
    for (const e of battle.enemies.filter((x) => x.hp > 0))
      damageEnemy(player, battle, e, battle.searingHood, events, name, 0);
  }
  if (d.loseHp) {
    player.hp = Math.max(1, player.hp - d.loseHp);
    events.push({ kind: "hurt", who: "keeper", amount: d.loseHp, blocked: 0,
      text: t("logHitKeeper", { source: name, dealt: d.loseHp, blocked: "" }) });
  }
  const bonus = lightBonus(battle.light);
  const wasDim = battle.light <= 3;
  if (battle.light <= 3 && d.type === "skill" && !battle.dimSkillUsed) {
    battle.dimSkillUsed = true; battle.block += 3;
    events.push({ kind: "block", who: "keeper", amount: 3, text: t("logDimShelter") });
  }
  // Dark-face mutations (Skill / Power; Attack mutates its damage below).
  if (dark && d.type === "skill") {
    battle.block += 3;
    battle.light = Math.max(0, battle.light - 1);
    events.push({ kind: "block", who: "keeper", amount: 3, text: t("logDarkSkill", { name }) });
  }
  if (dark && d.type === "power") {
    battle.light = Math.max(0, battle.light - 2);
    events.push({ kind: "status", who: "keeper", text: t("logDarkPower", { name, light: battle.light }) });
  }
  if (dark && d.type === "attack")
    events.push({ kind: "status", who: "keeper", text: t("logDarkAttack", { name }) });

  const alive = () => battle.enemies.filter((e) => e.hp > 0);
  let lifestealPool = 0;

  if (d.mirror) {
    const gained = battle.block + (d.mirrorBonus || 0);
    battle.block += gained;
    events.push({ kind: "block", who: "keeper", amount: gained, text: t("logMirror", { n: gained }) });
    if (target && gained > 0) damageEnemy(player, battle, target, gained, events, t("logReflected"), 0); // exactly "that much": no light bonus on reflected block
  }
  if (d.dmg) {
    const targets = d.all ? alive() : (target ? [target] : []);
    for (const enemy of targets) {
      const hits = d.hits || 1;
      for (let h = 0; h < hits && enemy.hp > 0; h++) {
        const dealt = damageEnemy(player, battle, enemy,
          previewDamage(player, battle, card, enemy, true, dark), events, name, bonus);
        if (d.lifesteal) lifestealPool += dealt;
      }
      // Dark-face Attack: +2 Brine (+1 Abyss Prism), once per card per enemy.
      if (dark && d.type === "attack" && enemy.hp > 0) {
        enemy.brine += 2 + (battle.relics.includes("abyssPrism") ? 1 : 0);
        if(battle.companionStance==="tide"||battle.crabCrew)battle.darkBrineTurn.set(enemy.uid,battle.turn);
        events.push({ kind: "status", who: enemy.uid,
          text: t("logDarkBrine", { name: enemyDisplayName(enemy) }) });
      }
    }
  }
  // v1.1 Dark-face interrupt: the first dark single-target direct attack
  // that connects with a winding-up elite downgrades its telegraphed heavy
  // (once only). Fully blocked still counts; AoE and Brine do not.
  if (dark && d.type === "attack" && d.dmg && !d.all && target && target.hp > 0
      && target.intent?.interruptible && !target.intent.interrupted) {
    const m = target.intent;
    const fmt = (v, h) => (h > 1 ? `${v}×${h}` : `${v}`);
    const before = fmt(m.value, m.hits || 1);
    m.value = m.interruptible.value;
    m.hits = m.interruptible.hits;
    m.interrupted = true;
    events.push({ kind: "status", who: target.uid,
      text: t("logInterrupt", { name: enemyDisplayName(target),
        label: moveDisplayLabel(m.label), before, after: fmt(m.value, m.hits) }) });
  }
  if(dark&&d.type==="attack"&&d.dmg&&!d.all&&target?.hp>0&&target.intent?.kind==="knightShade"&&!target.intent.foiled){
    target.intent={...target.intent,foiled:true};
    note(events,"暗攻掀开黑幕：骑士这回合无法遮灯。","Your dark attack tears the veil. The Knight cannot shade the lamp this turn.");
  }
  if (d.dmg && d.type === "attack" && battle.refractNext) battle.refractNext = false;
  if (d.coronaPer) battle.light = 0;
  if (d.blazingMarkAll && battle.light >= 8) for (const e of alive()) e.vulnerable += d.blazingMarkAll;
  if (lifestealPool > 0) healKeeper(player, Math.floor(lifestealPool / 2), events, t("logLifesteal"));
  if (target && target.hp > 0) {
    if (d.brine) { target.brine += d.brine; events.push({ kind: "status", who: target.uid, text: t("logBrineGain", { name: enemyDisplayName(target), n: d.brine }) }); }
    if (d.vulnerable) { target.vulnerable += d.vulnerable; events.push({ kind: "status", who: target.uid, text: t("logGlowmarked", { name: enemyDisplayName(target) }) }); }
    if (d.weak) { const w = d.weak + (d.dimWeakBonus && wasDim ? d.dimWeakBonus : 0); target.weak += w; events.push({ kind: "status", who: target.uid, text: t("logDimmed", { name: enemyDisplayName(target) }) }); }
    if (d.needleWeak && (target.intent?.interruptible || target.intent?.windupNext || target.intent?.kind === "charge")) {
      target.weak += d.needleWeak;
      events.push({ kind: "status", who: target.uid, text: t("logNeedle", { name: enemyDisplayName(target) }) });
    }
  }
  if (d.brineAll) for (const e of alive()) { e.brine += d.brineAll; }
  if (d.brineAll) events.push({ kind: "status", text: t("logBrineAll", { n: d.brineAll }) });
  if (d.weakAll) for (const e of alive()) { e.weak += d.weakAll; }
  let blockGained = 0;
  if (d.block) {
    blockGained = d.block + (d.dimBonusBlock && wasDim ? d.dimBonusBlock : 0);
    if (d.saltCrust) {
      const totalBrine = alive().reduce((sum, e) => sum + e.brine, 0);
      blockGained += Math.min(d.saltCrust, Math.floor(totalBrine / 2));
    }
    battle.block += blockGained;
    events.push({ kind: "block", who: "keeper", amount: blockGained, text: t("logBlockGain", { n: blockGained }) });
  }
  if (d.blackoutPer) {
    blockGained = battle.light * d.blackoutPer;
    battle.light = 0; battle.block += blockGained;
    events.push({ kind: "block", who: "keeper", amount: blockGained, text: t("logBlockGain", { n: blockGained }) });
  }
  if (battle.trenchEcho > 0 && wasDim && blockGained > 0) {
    const targets = alive();
    if (targets.length) {
      const tgt = targets[Math.floor(battle.rng() * targets.length)];
      damageEnemy(player, battle, tgt, battle.trenchEcho, events, name, 0);
    }
  }
  if (d.heal) healKeeper(player, d.heal, events, name);
  if (d.energy) {
    battle.energy += d.energy;
    events.push({ kind: "info", who: "keeper", amount: d.energy, text: t("logOilGain", { n: d.energy }) });
  }
  if (d.radiance) { battle.radiance += d.radiance; events.push({ kind: "info", text: t("logRadiance", { n: d.radiance }) }); }
  if (d.ward) { battle.ward += d.ward; events.push({ kind: "info", text: t("logWardGain", { n: d.ward }) }); }
  if (d.storm) { battle.storm += d.storm; events.push({ kind: "info", text: t("logStormGain", { n: d.storm }) }); }
  if (d.maxEnergy) {
    battle.maxEnergy += d.maxEnergy; battle.energy += d.maxEnergy;
    events.push({ kind: "info", text: t("logEternal") });
  }
  if (d.nextOil) battle.nextOil += d.nextOil;
  if (d.thorns) battle.thorns += d.thorns;
  if (d.retainBlock) battle.retainBlock = Math.max(battle.retainBlock, d.retainBlock);
  if (d.refract) battle.refractNext = true;
  if (d.searingHood) battle.searingHood += d.searingHood;
  if (d.noonBeacon) battle.noonBeacon = true;
  if (d.trenchEcho) battle.trenchEcho += d.trenchEcho;
  if (d.salineMist) battle.salineMist += d.salineMist;
  if (d.searingHood || d.noonBeacon || d.trenchEcho || d.salineMist)
    events.push({ kind: "info", text: t("logPowerGain", { name }) });
  if (target && target.hp > 0) {
    if (d.igniteMark && target.vulnerable > 0) {
      const stacks = target.vulnerable; target.vulnerable = 0;
      damageEnemy(player, battle, target, stacks * d.igniteMark, events, name, 0);
    }
    if (d.boilBrine && target.brine > 0) {
      const tick = target.brine;
      if (!d.boilKeep) target.brine = Math.ceil(target.brine / 2);
      damageEnemy(player, battle, target, tick, events, name, 0);
    }
    if (d.rotSpread && target.brine > 0)
      for (const e of alive()) if (e !== target) e.brine += target.brine;
    if (d.saltCrystal && target.brine > 0)
      target.brine += Math.min(d.saltCrystal, target.brine);
  }
  if (d.seaDirge) {
    for (const e of alive()) if (e.brine > 0) {
      const tick = e.brine; e.brine = 0;
      damageEnemy(player, battle, e, tick, events, name, 0);
    }
  }
  if (d.tideBalance && target) {
    if (lightTier(battle.light) === "LIT") {
      battle.block += d.tideBalance;
      events.push({ kind: "block", who: "keeper", amount: d.tideBalance, text: t("logBlockGain", { n: d.tideBalance }) });
      if (target.hp > 0) damageEnemy(player, battle, target, d.tideBalance + bonus, events, name, bonus);
    } else drawCards(battle, 1, events);
  }
  if(d.expRight){battle.lightFromRight=true;note(events,"本回合右侧入光","Right-hand light for this turn");}
  if (d.draw) drawCards(battle, d.draw, events);
  if (d.reverseHand && battle.hand.length > 1) {
    battle.hand.reverse(); // UNO reverse: dark end swaps into the light
    events.push({ kind: "info", text: t("logReverseHand") });
  }
  if (d.discardRandom && battle.hand.length) {
    const i = Math.floor(battle.rng() * battle.hand.length);
    const [gone] = battle.hand.splice(i, 1);
    battle.discardPile.push(gone);
    events.push({ kind: "info", text: t("logDiscardRandom", { name: cardDisplayName(gone) }) });
  }
  if (d.salvage && battle.discardPile.length) {
    let best = 0;
    for (let i = 1; i < battle.discardPile.length; i++)
      if (cardDef(battle.discardPile[i]).cost > cardDef(battle.discardPile[best]).cost) best = i;
    const [back] = battle.discardPile.splice(best, 1);
    back.tempCost = Math.max(0, cardDef(back).cost - 1);
    battle.hand.push(back);
    events.push({ kind: "info", text: t("logSalvage", { name: cardDisplayName(back) }) });
  }
  if (d.hookBack && battle.discardPile.length) {
    const back = battle.discardPile.pop();
    battle.hand.push(back);
    events.push({ kind: "info", text: t("logHookBack", { name: cardDisplayName(back) }) });
  }
  delete card.tempCost;

  if (d.exhaust || d.type === "power") battle.exhaustPile.push(card);
  else battle.discardPile.push(card);

  if(echoPlayed){
    if(!dark){battle.echo=null;note(events,"亮面净化了回声","Light purified the echo");}
    else {
      if(battle.echo.movedTurn!==battle.turn){
        const receiving=echoNext??battle.hand[0]?.uid??null;
        echoMove(battle,receiving);battle.echo.movedTurn=battle.turn;
        note(events,"回声留下新的标记","The echo moved");
      } else if(d.exhaust||d.type==="power"){echoMove(battle,null);}
      if(!battle.echo.reward){battle.echo.reward=true;battle.energy++;
        drawCards(battle,1,events);note(events,"采录回声：+1 油，抽 1","Echo recorded: +1 Oil, draw 1");
      }
    }
  }
  if(d.expWire)battle.expWire=true;
  else if(battle.expWire&&battle.expChain.hits<2){
    const q=battle.expChain;
    q.n=q.last&&(q.last.dark===dark||q.last.type===d.type)?q.n+1:1;
    q.last={dark,type:d.type};
    if(q.n===3){q.hits++;q.n=0;q.last=null;battle.energy+=2;drawCards(battle,1,events);
      note(events,"电表倒转：+2 油，抽 1","Meter reversed: +2 Oil, draw 1");}
  }
  if(d.keeperMirror){
    if(dark){battle.lightFromRight=true;note(events,"双芯镜 · 改从右侧入光","Twin-Wick Mirror · light from the right");}
    else{battle.light=Math.min(battle.maxLight,battle.light+2);note(events,"双芯镜 · 灯火 +2","Twin-Wick Mirror · +2 Light");}
  }
  if(d.keeperPact&&dark&&target?.hp>0){
    if(battle.allowParley&&companionKind(target.id)&&!target.elite&&!target.boss){
      battle.pactMarks.add(target.uid);note(events,"退潮契 · 残血招安变得更容易","Ebb Pact · makes this target easier to recruit");
    }else{
      target.brine+=2;note(events,"退潮契 · 额外盐蚀 +2","Ebb Pact · 2 extra Brine");
    }
  }
  if(d.keeperSwing){
    if(dark){battle.keeperExtraDial=1;battle.dialUsed=battle.dialCount>=dialLimit(battle);note(events,"逆摆 · 本回合额外拨灯一次","Counterweight · one extra dial this turn");}
    else if(battle.dialCount>0){battle.energy++;note(events,"逆摆 · 已拨灯，返 1 油","Counterweight · dialed already: +1 Oil");}
  }
  if(battle.keeper==="lamplighter"&&!dark&&++battle.keeperLitPlays===2){
    battle.light=Math.min(battle.maxLight,battle.light+1);note(events,"提灯人 · 两张亮牌，灯火 +1","Lamplighter · two light cards: +1 Light");
  }
  checkWatch(battle, prevLight, events);
  resolveCrossings(player, battle, beforeDark, events);
  checkBattleEnd(player, battle, events);
  return true;
}

export function companionKind(id){
 if(!id||!Object.prototype.hasOwnProperty.call(ENEMY_LIBRARY,id)||ENEMY_LIBRARY[id].boss||ENEMY_LIBRARY[id].elite)return null;
 if(["crab","glassPuffer","squid"].includes(id))return "guard";
 if(["guppy","angler","lampThief"].includes(id))return "light";
 return "brine";
}
export function parleyStatus(b,enemy){
 if(!b.allowParley||!b.enemies.includes(enemy)||enemy?.hp<=0||enemy.boss||enemy.elite||!companionKind(enemy.id))
  return {ok:false,available:false};
 const guide=enemy.uid===b.guideUid;
 const pact=b.pactMarks.has(enemy.uid),limit=guide?100:pact?40:25,cost=pact&&!guide?1:2;
 const wounded=enemy.hp*100<=enemy.maxHp*limit;
 return {available:true,limit,cost,wounded,ok:wounded&&!b.recruited&&!b.busy&&!b.over&&b.energy>=cost};
}
export function parleyOffers(player,b,enemy){
 const status=parleyStatus(b,enemy);
 if(!status.available||!status.wounded||b.recruited||b.busy||b.over)return [];
 if(b.contractParley)return [{id:"contract",cost:status.cost,gold:25,ok:player.gold>=25&&b.energy>=status.cost}];
 const offers=[{id:"oil",cost:status.cost,ok:b.energy>=status.cost}];
 const kind=companionKind(enemy.id);
 if(enemy.uid===b.guideUid)return offers;
 if(kind==="guard")offers.push({id:"gold",cost:15,ok:player.gold>=15});
 // Temporary resources have no real price if the fight is about to end.
 if(b.enemies.some(e=>e!==enemy&&e.hp>0)){
  if(kind==="light")offers.push({id:"light",cost:4,ok:b.light>=4});
  if(kind==="brine")offers.push({id:"block",cost:7,ok:b.block>=7});
 }
 return offers;
}
export function recruitEnemy(player,b,enemy,events,pay="oil"){
 const offer=parleyOffers(player,b,enemy).find(x=>x.id===pay&&x.ok);
 if(!offer)return false;
 if(pay==="contract"){b.energy-=offer.cost;player.gold-=offer.gold;}
 else if(pay==="oil")b.energy-=offer.cost;
 else if(pay==="gold")player.gold-=offer.cost;
 else if(pay==="light")b.light-=offer.cost;
 else b.block-=offer.cost;
 b.recruited=true;b.companion=enemy.id;b.companionUsed=true;b.crabCrew=null;
 enemy.recruited=true;enemy.hp=0;
 note(events,"招安 "+enemyDisplayName(enemy)+"：下一战起可以呼援","Recruited "+enemyDisplayName(enemy)+"; can assist starting next battle");
 checkBattleEnd(player,b,events);
 return true;
}
export function callCompanion(player,b,events){
 const kind=companionKind(b.companion);
 if(!kind||b.crabCrew||b.companionStance==="tide"||b.companionUsed||b.busy||b.over)return false;
 const first=b.enemies.find(e=>e.hp>0);if(!first)return false;
 b.companionUsed=true;
 if(kind==="guard"){
  b.block+=7;events.push({kind:"block",who:"keeper",amount:7,text:tx("呼援 · 获得 7 格挡","Assist · gain 7 Block")});
 }else if(kind==="light"){
  const prev=b.light,before=darkSnapshot(b);
  b.light=Math.min(b.maxLight,b.light+2);drawCards(b,1,events);
  note(events,"呼援 · 灯火 +2，抽 1","Assist · +2 Light and draw 1");
  checkWatch(b,prev,events);resolveCrossings(player,b,before,events);checkBattleEnd(player,b,events);
 }else{
  first.brine+=4;note(events,"呼援 · 首个存活敌人盐蚀 +4","Assist · apply 4 Brine to the first living enemy");
 }
 return true;
}

export function canCrabAct(b){
 return !!(b.crabCrew?.hp>0 && b.crabCrew.actedTurn!==b.turn && !b.over && !b.busy
   && b.enemies.some(e=>e.hp>0));
}
export function coverWithCrab(b,events){
 if(!canCrabAct(b))return false;
 const crab=b.crabCrew;
 crab.actedTurn=b.turn;
 crab.cover=Math.min(4,crab.hp);
 note(events,"锈铜蟹护卫：本回合最多为你承受 "+crab.cover+" 点伤害。","Rust Crab covers up to "+crab.cover+" damage this turn.");
 return true;
}
export function ramPreview(enemy,b=null){
 const m=enemy?.intent;
 if(b?.crabCrew){
  if(!canCrabAct(b)||b.crabCrew.crashUsed||!b.enemies.includes(enemy)||enemy.hp<=0||
     m?.kind!=="attack"||!(m.interruptible||m.charge)||b.darkBrineTurn.get(enemy.uid)!==b.turn||enemy.brine<1)return null;
  return {kind:"crabCrash",value:Math.min(4,m.value)};
 }
 if(b?.companionStance==="tide"){
  // The base dark-card interrupt still works. The combo can trim its
  // remaining heavy strike, but never a guard, windup, or routine attack.
  if(m?.kind!=="attack"||!(m.interruptible||m.charge)||m.crewCut||
     b.darkBrineTurn.get(enemy.uid)!==b.turn||enemy.brine<1)return null;
  return {kind:"crewCut",amount:4};
 }
 if(!m||m.interrupted)return null;
 if(m.interruptible)return {kind:"weaken",value:m.interruptible.value,hits:m.interruptible.hits||1};
 if(m.kind==="charge")return {kind:"cancel"};
 if(m.charge&&m.kind==="attack")return {kind:"weaken",value:Math.max(1,Math.floor(m.value*.75)),hits:m.hits||1};
 return null;
}
export function ramCompanion(player,b,enemy,events){
 if(b.crabCrew){
  if(!canCrabAct(b)||!b.enemies.includes(enemy)||enemy.hp<=0)return false;
  const result=ramPreview(enemy,b);
  b.crabCrew.actedTurn=b.turn;
  damageEnemy(player,b,enemy,result?5:2,events,result?tx("破势重撞","Shellbreak"):tx("锈铜蟹夹击","Rust Crab pincer"));
  if(result){b.crabCrew.crashUsed=true;enemy.brine--;}
  if(result&&enemy.hp>0){
   // Replace this predicted action, not the template or next turn's intent.
   const light={kind:"attack",label:tx("破势 · 轻击","Shattered stance · Light strike"),value:result.value,hits:1};
   enemy.intent=light;
   note(events,"破势重撞 · 消耗 1 盐蚀，敌人的重击变为一次轻击。","Shellbreak spends 1 Brine and turns the charge into a single light strike.");
  }
  checkBattleEnd(player,b,events);
  return true;
 }
 if(!companionKind(b.companion)||b.companionStance==="lamp"||b.companionUsed||b.busy||b.over||!b.enemies.includes(enemy)||enemy.hp<=0)return false;
 b.companionUsed=true;
 damageEnemy(player,b,enemy,6,events,tx("随从撞击","Companion ram"));
 const result=enemy.hp>0?ramPreview(enemy,b):null;
 if(result?.kind==="crewCut"){
  enemy.brine--;
  enemy.intent={...enemy.intent,crewCut:result.amount};
  note(events,"潮侧连击 · 消耗 1 盐蚀，重击伤害 −4","Tide combo · spend 1 Brine; charged strike −4 damage");
 }else if(result?.kind==="cancel"){
  enemy.charging=false;
  enemy.intent={kind:"stagger",label:tx("蓄势已打断","Charge interrupted")};
  note(events,"随从撞散了蓄势","The ram broke the charge");
 }else if(result?.kind==="weaken"){
  enemy.intent={...enemy.intent,value:result.value,hits:result.hits,interrupted:true};
  note(events,"随从打断蓄势，重击减弱","The ram weakened the charged strike");
 }
 checkBattleEnd(player,b,events);
 return true;
}

export function checkBattleEnd(player, battle, events) {
  if (battle.over) return true;
  if (battle.enemies.every((e) => e.hp <= 0)) {
    battle.over = true; battle.won = true;
    events.push({ kind: "victory", text: t("logVictory") });
    return true;
  }
  if (player.hp <= 0) {
    battle.over = true; battle.won = false;
    events.push({ kind: "defeat", text: t("logDefeat") });
    return true;
  }
  return false;
}

/** End the player turn: discard hand, tick Brine, enemies act on their intents. */
export function runEnemyTurn(player, battle, events) {
  // The lamp gutters: Lantern Light decays by 2 at the end of your turn.
  if (battle.light > 0 && !battle.noonBeacon) {
    const decay = battle.relics.includes("nightStove") ? 1 : 2;
    battle.light = Math.max(0, battle.light - decay);
    events.push({ kind: "light", text: t("logLightGutter", { light: battle.light, tier: t("tier" + lightTier(battle.light)) }) });
  }
  if(battle.echo&&battle.hand.some(c=>c.uid===battle.echo.uid)){
    player.hp=Math.max(0,player.hp-2);
    events.push({kind:"hurt",who:"keeper",amount:2,text:tx("未净化的回声：失去 2 生命","Uncleared echo: lose 2 HP")});
    if(checkBattleEnd(player,battle,events))return;
  }
  battle.discardPile.push(...battle.hand);
  battle.hand = [];
  if (battle.weak > 0) battle.weak--;
  if (battle.vulnerable > 0) battle.vulnerable--;

  const read=battle.knightReads;
  if(read&&!read.used){
    const litHeavy=read.bright>=2&&read.bright>read.dark+read.guard;
    read.streak=litHeavy?read.streak+1:0;
    if(read.streak>=2)read.pending=true;
    read.bright=read.dark=read.guard=0;
  }
  for (const enemy of battle.enemies) {
    if (enemy.hp <= 0) continue;
    const counter=battle.counter;
    const fires=counter&&!counter.used&&battle.turn===2&&counter.uid===enemy.uid;
    if(fires){
      counter.used=true;
      if(counter.kind==="bright"){
        battle.light=Math.max(0,battle.light-2);
        note(events,"遮灯 · 灯火 −2","Shade · lose 2 Light");
      }
      if(counter.kind==="dark"){
        enemy.brine=Math.max(0,enemy.brine-3);
        note(events,"滤盐 · 先清至多 3 盐蚀","Filter · remove up to 3 Brine");
      }
    }
    if (enemy.brine > 0) {
      const tick = enemy.brine;
      enemy.hp = Math.max(0, enemy.hp - tick);
      enemy.brine = Math.max(0, enemy.brine - 1);
      events.push({ kind: "damage", who: enemy.uid, amount: tick,
        text: t("logBrineTick", { name: enemyDisplayName(enemy), n: tick }) });
      if (enemy.hp <= 0) {
        events.push({ kind: "death", who: enemy.uid, text: t("logDissolve", { name: enemyDisplayName(enemy) }) });
        continue;
      }
    }
    enemy.block = 0;
    const move = enemy.intent;
    if (move) {
      if (move.kind === "attack") {
        if(fires&&counter.kind==="guard"){
          const n=Math.min(3,battle.block);battle.block-=n;
          note(events,"破壳 · 先削 "+n+" 格挡","Crack · remove "+n+" Block first");
        }
        const hits = move.hits || 1;
        for (let h = 0; h < hits && player.hp > 0; h++) {
          damageKeeper(player, battle, intentHitDamage(enemy, battle.light), events, `${enemyDisplayName(enemy)} (${moveDisplayLabel(move.label)})`, move.crewCut?{intent:move,index:h}:null);
          if (battle.thorns > 0 && enemy.hp > 0)
            damageEnemy(player, battle, enemy, battle.thorns, events, t("logThorns"), 0);
        }
        if (move.lightDrain) {
          battle.light = Math.max(0, battle.light - move.lightDrain);
          events.push({ kind: "status", who: "keeper", text: t("logLightDrain", { n: move.lightDrain, light: battle.light }) });
        }
        if (move.brine && player.hp > 0) {
          events.push({ kind: "status", who: "keeper", text: t("logVenom") });
          player.hp = Math.max(0, player.hp - move.brine);
        }
      } else if (move.kind === "guard") {
        enemy.block += move.value;
        if (move.junk) {
          for (let j = 0; j < move.junk; j++) battle.discardPile.push(makeCard("drownedJunk"));
          events.push({ kind: "status", who: "keeper", text: t("logJunk") });
        }
        events.push({ kind: "block", who: enemy.uid, amount: move.value, text: t("logEnemyBlock", { name: enemyDisplayName(enemy), n: move.value }) });
        if (move.windupNext) events.push({ kind: "status", who: enemy.uid, text: t("logWindup", { name: enemyDisplayName(enemy), label: moveDisplayLabel(move.windupNext) }) });
      } else if (move.kind === "buff") {
        enemy.strength += move.strength || 0;
        enemy.block += move.guard || 0;
        events.push({ kind: "status", who: enemy.uid, text: t("logEnemyBuff", { name: enemyDisplayName(enemy), label: moveDisplayLabel(move.label), n: move.strength || 0 }) });
      } else if (move.kind === "debuff") {
        if (move.weak) battle.weak += move.weak;
        if (move.vulnerable) battle.vulnerable += move.vulnerable;
        events.push({ kind: "status", who: "keeper", text: t("logEnemyDebuff", { name: enemyDisplayName(enemy), label: moveDisplayLabel(move.label), status: t(move.weak ? "wordDimmed" : "wordGlowmarked") }) });
      } else if (move.kind === "heal") {
        enemy.hp = Math.min(enemy.maxHp, enemy.hp + move.value);
        events.push({ kind: "heal", who: enemy.uid, amount: move.value, text: t("logEnemyHeal", { name: enemyDisplayName(enemy), n: move.value }) });
        if (move.windupNext) events.push({ kind: "status", who: enemy.uid, text: t("logWindup", { name: enemyDisplayName(enemy), label: moveDisplayLabel(move.windupNext) }) });
      } else if (move.kind === "knightShade"&&!move.foiled) {
        const lost=Math.min(battle.light,move.value);battle.light-=lost;
        note(events,"骑士遮灯：灯火 −"+lost,"Knight's Shade: −"+lost+" Light");
      } else if (move.kind === "charge") {
        events.push({ kind: "status", who: enemy.uid, text: t("logEnemyCharge", { name: enemyDisplayName(enemy), label: moveDisplayLabel(move.label) }) });
      }
    }
    if (enemy.vulnerable > 0) enemy.vulnerable--;
    if (enemy.weak > 0) enemy.weak--;
    if (checkBattleEnd(player, battle, events)) return;
    rollIntent(enemy, battle.rng);
    // Keep the shield → heavy cadence intact; replace one routine action only.
    if(enemy.id==="hermit"&&read?.pending&&!read.used&&!enemy.intent?.interruptible&&!enemy.intent?.windupNext){
      enemy.intent={kind:"knightShade",value:3,label:"Read the Lamp"};
      read.pending=false;read.used=true;
      note(events,"骑士看出你连续两回合偏亮攻，预告遮灯。暗攻可拆招。",
        "The Knight read two bright-heavy turns and telegraphs Shade. A dark attack can foil it.");
    }
  }
  battle.turn++;
  checkBattleEnd(player, battle, events);
}
