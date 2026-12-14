// The things that nest in the drowned tower, and the intents they telegraph.
// Every enemy always shows its next move: reading intents is the heart of the game.

import { enemyNameZh, getLang, moveLabelZh, t } from "./i18n.js";

/** Localized enemy name for display/logs (enemy.name stays English). */
export function enemyDisplayName(enemy) {
  return getLang() === "zh" ? (enemyNameZh(enemy.id) || enemy.name) : enemy.name;
}

/** Localized move label for display/logs. */
export function moveDisplayLabel(label) {
  return getLang() === "zh" ? (moveLabelZh(label) || label) : label;
}

export const ENEMY_LIBRARY = {
  guppy: { name: "Lantern Guppy", hp: [16, 20], art: "guppy", tier: 1,
    moves: [
      { kind: "attack", value: 6, label: "Nibble" },
      { kind: "attack", value: 4, hits: 2, label: "Double nibble" },
      { kind: "guard", value: 6, label: "Puffs up" },
    ] },
  crab: { name: "Copper Crab", hp: [24, 30], art: "crab", tier: 1,
    moves: [
      { kind: "attack", value: 8, label: "Snap claw" },
      { kind: "guard", value: 9, label: "Shell up" },
      { kind: "attack", value: 11, label: "Crusher claw" },
    ] },
  jelly: { name: "Moon Jelly", hp: [18, 24], art: "jelly", tier: 1,
    moves: [
      { kind: "debuff", weak: 1, label: "Numbing sting" },
      { kind: "attack", value: 7, label: "Tentacle lash" },
      { kind: "attack", value: 5, brine: 2, label: "Venom drift" },
    ] },
  eel: { name: "Static Eel", hp: [22, 28], art: "eel", tier: 2,
    moves: [
      { kind: "attack", value: 5, hits: 3, label: "Arc discharge" },
      { kind: "buff", strength: 2, label: "Charges up" },
      { kind: "attack", value: 12, label: "High voltage" },
    ] },
  angler: { name: "False Lantern", hp: [34, 42], art: "angler", tier: 2,
    moves: [
      { kind: "attack", value: 13, label: "Ambush bite" },
      { kind: "debuff", vulnerable: 1, label: "Hypnotic lure" },
      { kind: "attack", value: 8, hits: 2, label: "Snap snap" },
    ] },
  squid: { name: "Ink Squid", hp: [28, 36], art: "squid", tier: 2,
    moves: [
      { kind: "attack", value: 9, label: "Beak strike" },
      { kind: "guard", value: 12, label: "Ink cloud" },
      { kind: "debuff", weak: 2, label: "Blinding ink" },
    ] },
  // v1.1 scripted cycle: action 2 winds up (telegraphs the heavy),
  // action 3 is the interruptible heavy. A dark-face single-target
  // direct attack during the heavy's telegraph turn downgrades it.
  hermit: { name: "Hermit Knight", hp: [52, 60], art: "hermit", tier: 3, elite: true, scripted: true,
    moves: [
      { kind: "attack", value: 7, hits: 3, label: "Spear flurry" },
      { kind: "guard", value: 16, label: "Raises shield-shell", windupNext: "Lance charge" },
      { kind: "attack", value: 14, hits: 1, label: "Lance charge", interruptible: { value: 9, hits: 1 } },
      { kind: "buff", strength: 3, label: "War hymn" },
    ] },
  siren: { name: "Drowned Siren", hp: [56, 64], art: "siren", tier: 3, elite: true, scripted: true,
    moves: [
      { kind: "debuff", weak: 2, vulnerable: 1, label: "Siren song" },
      { kind: "heal", value: 10, label: "Drinks the tide", windupNext: "Choir of teeth" },
      { kind: "attack", value: 6, hits: 3, label: "Choir of teeth", interruptible: { value: 6, hits: 2 } },
      { kind: "attack", value: 11, label: "Shattering note" },
    ] },
  glassPuffer: { name: "Glass Puffer", hp: [26, 32], art: "glassPuffer", tier: 2,
    moves: [
      { kind: "guard", value: 14, label: "Glass shell" },
      { kind: "attack", value: 9, label: "Shard burst" },
      { kind: "debuff", weak: 1, vulnerable: 1, label: "Refracted glare" },
    ] },
  lampThief: { name: "Lamp-Thief Fish", hp: [24, 30], art: "lampThief", tier: 2,
    moves: [
      { kind: "attack", value: 7, lightDrain: 2, label: "Snatches the light" },
      { kind: "attack", value: 5, hits: 2, label: "Quick nibble" },
      { kind: "buff", strength: 2, label: "Swallows a spark" },
    ] },
  maw: { name: "The Maw That Swallowed the Moon", hp: [165, 165], art: "maw", tier: 4, boss: true,
    moves: [
      { kind: "attack", value: 15, label: "Moonbite" },
      { kind: "attack", value: 7, hits: 3, label: "Thousand teeth" },
      { kind: "buff", strength: 2, guard: 12, label: "The tide rises" },
      { kind: "debuff", weak: 2, vulnerable: 1, label: "Eclipse gaze" },
      { kind: "attack", value: 22, label: "SWALLOW THE LIGHT", charge: true },
    ] },
  fallenKeeper: { name: "The Fallen Keeper", hp: [165, 165], art: "fallenKeeper", tier: 4, boss: true,
    moves: [
      { kind: "attack", value: 12, dimValue: 15, lightDrain: 2, label: "Light-crushing blow" },
      { kind: "guard", value: 10, junk: 1, label: "Dark-fog seal" },
      { kind: "attack", value: 6, hits: 3, label: "Lamp-shattering flurry" },
      { kind: "attack", value: 12, label: "Drowned lantern swing" },
    ] },
};

/** Encounter tables by depth: early rooms are gentle, deep rooms bite. */
export function pickEncounter(rng, depth, kind) {
  const pick = (ids) => ids[Math.floor(rng() * ids.length)];
  if (kind === "boss") return [rng() < 0.5 ? "maw" : "fallenKeeper"];
  if (kind === "elite") return [pick(["hermit", "siren"])];
  if (depth <= 1) return [pick(["guppy", "crab"]), pick(["guppy", "jelly"])];
  if (depth <= 3) {
    return rng() < 0.5
      ? [pick(["eel", "angler", "squid", "glassPuffer", "lampThief"])]
      : [pick(["crab", "jelly", "eel", "lampThief"]), pick(["guppy", "jelly", "crab", "glassPuffer"])];
  }
  return rng() < 0.55
    ? [pick(["angler", "squid", "eel", "glassPuffer", "lampThief"])]
    : [pick(["crab", "jelly", "lampThief"]), pick(["guppy", "jelly", "glassPuffer"])];
}

let enemySerial = 1;
/** A live enemy instance with rolled HP and its first telegraphed intent. */
export function spawnEnemy(id, rng, depthScale = 0) {
  const def = ENEMY_LIBRARY[id];
  const hp = def.hp[0] + Math.floor(rng() * (def.hp[1] - def.hp[0] + 1)) + depthScale;
  const enemy = {
    uid: enemySerial++, id, name: def.name, art: def.art,
    hp, maxHp: hp, block: 0, strength: 0,
    brine: 0, vulnerable: 0, weak: 0,
    boss: Boolean(def.boss), elite: Boolean(def.elite),
    intent: null, lastMove: -1, charging: false, scriptIdx: 0,
  };
  rollIntent(enemy, rng);
  return enemy;
}

/** Choose the enemy's next move. Big charged attacks always follow a warning turn. */
export function rollIntent(enemy, rng) {
  const def = ENEMY_LIBRARY[enemy.id];
  const moves = def.moves;
  if (def.scripted) {
    // Fixed cycle (clone: interrupt mutates the live intent, never the library).
    const idx = (enemy.scriptIdx || 0) % moves.length;
    enemy.scriptIdx = idx + 1;
    enemy.lastMove = idx;
    enemy.intent = { ...moves[idx] };
    return enemy.intent;
  }
  if (enemy.charging) {
    enemy.charging = false;
    enemy.intent = moves.find((m) => m.charge) || moves[0];
    return enemy.intent;
  }
  let idx = Math.floor(rng() * moves.length);
  if (idx === enemy.lastMove && moves.length > 1) idx = (idx + 1) % moves.length;
  let move = moves[idx];
  if (move.charge) {
    // Telegraph first: this turn it only winds up, next turn it lands.
    enemy.charging = true;
    move = { kind: "charge", label: "Inhales the sea…", chargeNext: move.label };
  }
  enemy.lastMove = idx;
  enemy.intent = move;
  return move;
}

/** The damage one hit of an intent will deal right now (strength/weak applied). */
export function intentHitDamage(enemy, light = null, keeperVulnerable = 0) {
  const m = enemy.intent;
  if (!m || m.kind !== "attack") return 0;
  const base = (m.dimValue && light !== null && light <= 3) ? m.dimValue : m.value;
  // Deep-2 +10% damage rounds DOWN (floor), per balance pass.
  let dmg = Math.floor((base + enemy.strength) * (enemy.dmgMult || 1));
  if (enemy.weak > 0) dmg = Math.floor(dmg * 0.75);
  if (keeperVulnerable > 0) dmg = Math.floor(dmg * 1.5); // matches damageKeeper
  return Math.max(0, dmg);
}

/** Flat reduction is shared across hits, after modifiers but before Block. */
export function crewHitCut(intent, hitIndex, damage) {
  return Math.min(damage, Math.max(0, (intent?.crewCut || 0) - hitIndex * damage));
}

/** Short badge text + icon shown above the enemy's head. */
export function intentBadge(enemy, light = null, keeperVulnerable = 0, previewInterrupt = false) {
  const m = enemy.intent;
  if (!m) return { icon: "…", text: "", cls: "" };
  // v1.1 windup telegraph / interruptible heavy annotation.
  const windupSuffix = m.windupNext
    ? " · " + t("intentWindup", { label: moveDisplayLabel(m.windupNext) }) : "";
  const interruptSuffix = m.interruptible
    ? " · " + t(m.interrupted ? "intentInterrupted" : "intentInterruptible") : "";
  const label = moveDisplayLabel(m.label) + windupSuffix + interruptSuffix;
  switch (m.kind) {
    case "attack": {
      const hits = m.hits || 1;
      const fmt = (v, h) => (h > 1 ? `${v}×${h}` : `${v}`);
      const per = intentHitDamage(enemy, light, keeperVulnerable);
      const amounts = Array.from({length:hits}, (_, i) => per - crewHitCut(m, i, per));
      let text = amounts.every(n=>n===amounts[0]) ? fmt(amounts[0], hits) : amounts.join("+");
      // Selected dark strike preview: show the downgrade before committing,
      // e.g. 14→9 / 6×3→6×2, with the same modifiers as settlement.
      if (previewInterrupt && m.interruptible && !m.interrupted) {
        const down = intentHitDamage({ ...enemy, intent: { ...m, value: m.interruptible.value } }, light, keeperVulnerable);
        text += `→${fmt(down, m.interruptible.hits || 1)}`;
      }
      return { icon: "swords", text: text
          + (m.lightDrain ? ` ◆-${m.lightDrain}` : "") + (m.interruptible && !m.interrupted ? " ⚠" : ""),
        label, cls: "" };
    }
    case "guard": return { icon: "shield", text: `${m.value}` + (m.junk ? " +🂠".replace("🂠","") + t("intentJunk") : "") + (m.windupNext ? " ⚠" : ""), label, cls: "guard" };
    case "buff": return { icon: "up", text: m.strength ? t("intentStr", { n: m.strength }) : "", label, cls: "buff" };
    case "debuff": return { icon: "spiral", text: t("intentDebuff"), label, cls: "buff" };
    case "heal": return { icon: "heart", text: `+${m.value}` + (m.windupNext ? " ⚠" : ""), label, cls: "guard" };
    case "charge": return { icon: "warn", text: t("intentCharging"), label, cls: "" };
    case "knightShade": return {icon:"warn",text:m.foiled?"—":"◆ −"+m.value,label:label+" · "+
      (getLang()==="zh"?(m.foiled?"已拆招":"暗攻可拆"):(m.foiled?"Foiled":"Dark attack counters")),cls:""};
    case "stagger": return { icon: "warn", text: "—", label, cls: "" };
    default: return { icon: "question", text: "", label: label || "", cls: "" };
  }
}
