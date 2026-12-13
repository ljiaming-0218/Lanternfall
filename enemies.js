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
  hermit: { name: "Hermit Knight", hp: [52, 60], art: "hermit", tier: 3, elite: true,
    moves: [
      { kind: "attack", value: 14, label: "Lance charge" },
      { kind: "guard", value: 16, label: "Raises shield-shell" },
      { kind: "buff", strength: 3, label: "War hymn" },
      { kind: "attack", value: 7, hits: 3, label: "Spear flurry" },
    ] },
  siren: { name: "Drowned Siren", hp: [56, 64], art: "siren", tier: 3, elite: true,
    moves: [
      { kind: "attack", value: 11, label: "Shattering note" },
      { kind: "debuff", weak: 2, vulnerable: 1, label: "Siren song" },
      { kind: "attack", value: 6, hits: 3, label: "Choir of teeth" },
      { kind: "heal", value: 10, label: "Drinks the tide" },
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
      ? [pick(["eel", "angler", "squid"])]
      : [pick(["crab", "jelly", "eel"]), pick(["guppy", "jelly", "crab"])];
  }
  return rng() < 0.55
    ? [pick(["angler", "squid", "eel"])]
    : [pick(["crab", "jelly"]), pick(["guppy", "jelly"])];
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
    intent: null, lastMove: -1, charging: false,
  };
  rollIntent(enemy, rng);
  return enemy;
}

/** Choose the enemy's next move. Big charged attacks always follow a warning turn. */
export function rollIntent(enemy, rng) {
  const moves = ENEMY_LIBRARY[enemy.id].moves;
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
export function intentHitDamage(enemy, light = null) {
  const m = enemy.intent;
  if (!m || m.kind !== "attack") return 0;
  const base = (m.dimValue && light !== null && light <= 3) ? m.dimValue : m.value;
  // Deep-2 +10% damage rounds DOWN (floor), per balance pass.
  let dmg = Math.floor((base + enemy.strength) * (enemy.dmgMult || 1));
  if (enemy.weak > 0) dmg = Math.floor(dmg * 0.75);
  return Math.max(0, dmg);
}

/** Short badge text + icon shown above the enemy's head. */
export function intentBadge(enemy, light = null) {
  const m = enemy.intent;
  if (!m) return { icon: "…", text: "", cls: "" };
  switch (m.kind) {
    case "attack": {
      const hits = m.hits || 1;
      return { icon: "swords", text: (hits > 1 ? `${intentHitDamage(enemy, light)}×${hits}` : `${intentHitDamage(enemy, light)}`)
          + (m.lightDrain ? ` ◆-${m.lightDrain}` : ""),
        label: moveDisplayLabel(m.label), cls: "" };
    }
    case "guard": return { icon: "shield", text: `${m.value}` + (m.junk ? " +🂠".replace("🂠","") + t("intentJunk") : ""), label: moveDisplayLabel(m.label), cls: "guard" };
    case "buff": return { icon: "up", text: m.strength ? t("intentStr", { n: m.strength }) : "", label: moveDisplayLabel(m.label), cls: "buff" };
    case "debuff": return { icon: "spiral", text: t("intentDebuff"), label: moveDisplayLabel(m.label), cls: "buff" };
    case "heal": return { icon: "heart", text: `+${m.value}`, label: moveDisplayLabel(m.label), cls: "guard" };
    case "charge": return { icon: "warn", text: t("intentCharging"), label: moveDisplayLabel(m.label), cls: "" };
    default: return { icon: "question", text: "", label: moveDisplayLabel(m.label) || "", cls: "" };
  }
}
