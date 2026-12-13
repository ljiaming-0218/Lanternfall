// The drowned tower: a branching map of rooms that always ends at the boss.
// Floors run bottom (the flooded door) to top (the lamp room and the Maw).

import { getLang, roomZh } from "./i18n.js";

export const ROOM_TYPES = {
  battle:   { icon: "swords", label: "Battle",   blurb: "Something nests here." },
  elite:    { icon: "skull", label: "Elite",    blurb: "A champion of the deep. Rich rewards." },
  rest:     { icon: "lantern", label: "Rest",     blurb: "An air pocket. Heal or upgrade a card." },
  shop:     { icon: "divingBell", label: "Shop",     blurb: "The tide-merchant trades in gold." },
  treasure: { icon: "chest", label: "Treasure", blurb: "A drowned strongbox, unguarded." },
  mystery:  { icon: "question", label: "Mystery",  blurb: "A strange glow. Risk and reward." },
  boss:     { icon: "bossEye", label: "BOSS",     blurb: "The Maw That Swallowed the Moon." },
};

/** Localized room label / blurb for display (ROOM_TYPES stays English). */
export function roomLabel(type) {
  return getLang() === "zh" ? (roomZh(type)?.label || ROOM_TYPES[type].label) : ROOM_TYPES[type].label;
}
export function roomBlurb(type) {
  return getLang() === "zh" ? (roomZh(type)?.blurb || ROOM_TYPES[type].blurb) : ROOM_TYPES[type].blurb;
}

export const MAP_FLOORS = 15; // 3 cabins x 5 depths, floor 14 boss
export const MAP_NODES = 27; // 3 cabins x 9 nodes, whatever the skeleton
export const actOf = (floor) => Math.min(3, Math.floor(floor / 5) + 1);

/** Three cabin skeletons (node counts + x-centre per depth). Each cabin
 * picks one by seed. All three are deliberately asymmetric — no mirrored
 * diamond: rows drift sideways as you climb, entries and gates sit off
 * centre, and the wide/narrow rows land at different depths:
 *  - leftClimb: wide low-left entry, narrows while drifting right
 *  - rightFork: entry high-right, splits open, pinches, reopens off-centre
 *  - zigzag:    single off-centre door, fans wide, folds back across
 * Every skeleton is 9 nodes ending in a single gate, keeping saves/scaling. */
export const MAP_SKELETONS = [
  { name: "leftClimb", counts: [3, 2, 2, 1, 1], centres: [36, 44, 57, 66, 58] },
  { name: "rightFork", counts: [2, 3, 1, 2, 1], centres: [63, 54, 40, 49, 57] },
  { name: "zigzag",    counts: [1, 3, 2, 2, 1], centres: [29, 57, 37, 63, 52] },
];
export const CABIN_COUNTS = MAP_SKELETONS[0].counts; // legacy export

// Per-cabin room multiset (9 rooms). The gate room is fixed; the rest are
// dealt into the skeleton by seed. Every cabin keeps an elite that can be
// walked around, a shop, and a rest; cabin 3 rests right before the boss.
const CABIN_POOLS = [
  { gate: "rest",     pool: ["battle", "battle", "battle", "mystery", "elite", "rest", "shop", "treasure"] },
  { gate: "treasure", pool: ["battle", "battle", "battle", "mystery", "mystery", "elite", "rest", "shop"] },
  { gate: "boss",     pool: ["battle", "battle", "battle", "mystery", "elite", "treasure", "shop", "rest"] },
];
const ENTRY_OK = new Set(["battle", "mystery", "treasure"]); // no elite/shop/rest at the door

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/** Irregular x positions for a row: slots spread around the skeleton's
 * drifting centre + seeded jitter, repaired so neighbours keep a readable
 * gap and nothing leaves the board. Single rooms sit at the drift centre,
 * never dead-centre. */
function rowXs(count, rng, centre) {
  if (count === 1) return [clamp(centre + rng() * 12 - 6, 16, 84)];
  const spread = count === 2 ? 36 : 64;
  const xs = [];
  for (let s = 0; s < count; s++)
    xs.push(clamp(centre - spread / 2 + (spread * s) / (count - 1) + rng() * 14 - 7, 9, 91));
  xs.sort((a, b) => a - b);
  for (let s = 1; s < count; s++) xs[s] = Math.max(xs[s], xs[s - 1] + 21);
  if (xs[count - 1] > 91) { xs[count - 1] = 91;
    for (let s = count - 2; s >= 0; s--) xs[s] = Math.min(xs[s], xs[s + 1] - 21); }
  return xs;
}

function buildCandidate(rng) {
  const shuffle = (a) => { const r = [...a];
    for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; }
    return r; };
  const floors = [], skeletons = [];
  for (let cabin = 0; cabin < 3; cabin++) {
    const skel = MAP_SKELETONS[Math.floor(rng() * MAP_SKELETONS.length)];
    skeletons.push(skel.name);
    // Deal room types: gate fixed, cabin-3 merge is the pre-boss rest,
    // entry row only gets door-appropriate rooms.
    const { gate, pool } = CABIN_POOLS[cabin];
    let rest = [...pool];
    const mergeType = cabin === 2 ? "rest" : null;
    if (mergeType) rest.splice(rest.indexOf(mergeType), 1);
    const entryCount = skel.counts[0];
    const entryTypes = shuffle(rest.filter((t) => ENTRY_OK.has(t))).slice(0, entryCount);
    for (const t of entryTypes) rest.splice(rest.indexOf(t), 1);
    // Deal mid-cabin types slot by slot; the elite never lands on a
    // single-node row (choke/merge), where it would be unavoidable.
    const midSlots = [];
    for (let d = 1; d <= 3; d++)
      for (let s2 = 0; s2 < skel.counts[d]; s2++) {
        if (d === 3 && mergeType && s2 === 0) continue; // pre-boss rest slot
        midSlots.push({ d, s: s2, type: null });
      }
    const eliteSlots = midSlots.filter((sl) => skel.counts[sl.d] > 1);
    if (rest.includes("elite") && eliteSlots.length) {
      eliteSlots[Math.floor(rng() * eliteSlots.length)].type = "elite";
      rest.splice(rest.indexOf("elite"), 1);
    }
    const dealt = shuffle(rest);
    for (const sl of midSlots) if (!sl.type) sl.type = dealt.pop();
    const midTypeOf = (d, s2) => midSlots.find((sl) => sl.d === d && sl.s === s2).type;
    for (let d = 0; d < 5; d++) {
      const f = cabin * 5 + d, count = skel.counts[d], xs = rowXs(count, rng, skel.centres[d]);
      floors.push(xs.map((x, s) => ({
        id: `f${f}n${s}`, floor: f, slot: s,
        type: d === 0 ? entryTypes[s] : d === 4 ? gate : d === 3 && mergeType && s === 0 ? mergeType : midTypeOf(d, s),
        next: [], cabin: cabin + 1, skeleton: skel.name,
        branch: d <= 2 ? (x < 38 ? 0 : x > 62 ? 2 : 1) : null,
        x, yOff: rng() * 5 - 2.5,
      })));
    }
  }
  const link = (a, b) => { // undirected: forward, cross and loop-back alike
    if (!a || !b || a.id === b.id) return;
    if (!a.next.includes(b.id)) a.next.push(b.id);
    if (!b.next.includes(a.id)) b.next.push(a.id);
  };
  // Seeded edges between consecutive depths: each room picks 1-2 parents
  // biased to nearby x (never a rigid complete bipartite), then a repair
  // pass guarantees every room a way up and every room a way in.
  const linkRows = (A, B) => {
    for (const b of B) {
      const near = [...A].sort((p, q) => Math.abs(p.x - b.x) - Math.abs(q.x - b.x));
      link(near.length > 1 && rng() < 0.3 ? near[1] : near[0], b);
      if (near.length > 1 && rng() < 0.38) link(near.find((a) => !b.next.includes(a.id)) || near[1], b);
    }
    for (const a of A) if (!B.some((b) => a.next.includes(b.id)))
      link(a, [...B].sort((p, q) => Math.abs(p.x - a.x) - Math.abs(q.x - a.x))[0]);
    // Break a full mesh back into a choice.
    if (A.length > 1 && B.length > 1 && A.every((a) => B.every((b) => a.next.includes(b.id)))) {
      const a = A[Math.floor(rng() * A.length)], b = B[Math.floor(rng() * B.length)];
      if (B.some((o) => o !== b && a.next.includes(o.id)) && A.some((o) => o !== a && b.next.includes(o.id))) {
        a.next = a.next.filter((id) => id !== b.id);
        b.next = b.next.filter((id) => id !== a.id);
      }
    }
  };
  for (let cabin = 0; cabin < 3; cabin++) {
    const base = cabin * 5;
    for (let d = 0; d < 4; d++) linkRows(floors[base + d], floors[base + d + 1]);
    // Sideways loop edges inside a row, only sometimes.
    for (let d = 0; d < 3; d++) { const row = floors[base + d];
      for (let s = 0; s + 1 < row.length; s++) if (rng() < 0.45) link(row[s], row[s + 1]); }
    // Gate opens every entry of the next cabin.
    if (cabin < 2) for (const e of floors[base + 5]) link(floors[base + 4][0], e);
  }
  return { floors, skeletons, nodes: new Map(floors.flat().map((n) => [n.id, n])) };
}

/** Reachability / sanity check for a generated tower. Forward edges go
 * floor -> floor+1 (the only way into an unvisited room). A valid map:
 * 15 floors / 27 nodes, unique boss at 14, every room reachable from an
 * entry and able to reach the boss, an elite-free route to the boss,
 * elite+shop+rest in every cabin, readable same-row spacing. */
export function validateMap(map) {
  const errors = [];
  const nodes = [...map.nodes.values()];
  if (!Array.isArray(map.floors) || map.floors.length !== MAP_FLOORS) errors.push("floors!=15");
  if (nodes.length !== MAP_NODES) errors.push("nodes!=27");
  const bosses = nodes.filter((n) => n.type === "boss");
  if (bosses.length !== 1 || bosses[0].floor !== 14) errors.push("boss");
  for (let cabin = 0; cabin < 3; cabin++) {
    const counts = map.floors.slice(cabin * 5, cabin * 5 + 5).map((r) => r.length);
    if (!MAP_SKELETONS.some((s) => s.counts.every((c, i) => c === counts[i])))
      errors.push(`cabin${cabin + 1}-skeleton`);
    const types = new Set(map.floors.slice(cabin * 5, cabin * 5 + 5).flat().map((n) => n.type));
    for (const t of ["elite", "shop", "rest"]) if (!types.has(t)) errors.push(`cabin${cabin + 1}-no-${t}`);
  }
  const fwd = (n) => n.next.map((id) => map.nodes.get(id)).filter((m) => m && m.floor === n.floor + 1);
  const bfs = (starts, step) => { const seen = new Set(starts.map((n) => n.id)), q = [...starts];
    while (q.length) for (const m of step(q.shift())) if (!seen.has(m.id)) { seen.add(m.id); q.push(m); }
    return seen; };
  const fromEntry = bfs(map.floors[0], fwd);
  if (fromEntry.size !== nodes.length) errors.push("unreachable-room");
  const rev = (n) => nodes.filter((m) => m.floor === n.floor - 1 && m.next.includes(n.id));
  if (bosses.length === 1 && bfs(bosses, rev).size !== nodes.length) errors.push("no-route-to-boss");
  const noElite = bfs(map.floors[0].filter((n) => n.type !== "elite"),
    (n) => fwd(n).filter((m) => m.type !== "elite"));
  if (bosses.length === 1 && !noElite.has(bosses[0].id)) errors.push("elite-unavoidable");
  for (const row of map.floors) {
    const xs = row.map((n) => n.x).sort((a, b) => a - b);
    if (xs.some((x) => x < 8 || x > 92)) errors.push("x-off-board");
    for (let i = 1; i < xs.length; i++) if (xs[i] - xs[i - 1] < 18) errors.push("x-too-close");
  }
  return { ok: errors.length === 0, errors: [...new Set(errors)] };
}

/**
 * 三舱叠塔 graph map, randomized per seed: each cabin independently picks
 * one of three skeletons, room types are dealt into it, node positions
 * jitter, and cross edges are sampled rather than fully meshed. Edges are
 * traversable both ways (loops back through cleared rooms), but
 * reachableRooms only opens unvisited rooms at the next depth, so crossing
 * or looping can never farm extra rewards. Candidates that fail
 * validateMap are re-rolled (seeded, so a seed always builds its tower).
 */
export function generateMap(rng) {
  let map = null;
  for (let attempt = 0; attempt < 60; attempt++) {
    map = buildCandidate(rng);
    if (validateMap(map).ok) return map;
  }
  return map; // unreachable in practice; last candidate beats crashing
}

/** Vertical position (percent from top) of a floor on the map board. */
export function floorY(floor) {
  return 90.5 - (85 * floor) / (MAP_FLOORS - 1); // label sits below node, clear of the floor beneath
}

/** Rooms the player may enter next. Unvisited: only the next depth
 * (max visited floor + 1), preventing same-depth branch farming.
 * Visited neighbours stay reachable for loop traversal, reward-free. */
export function reachableRooms(map, currentId, visited = new Set()) {
  if (!currentId) return map.floors[0].map((n) => n.id);
  const current = map.nodes.get(currentId);
  if (!current) return [];
  const seen = visited instanceof Set ? visited : new Set(visited || []);
  const maxVisited = Math.max(current.floor, ...[...seen].map((id) => map.nodes.get(id)?.floor ?? -1));
  const neighbours = new Set(current.next);
  for (const n of map.nodes.values()) if (n.next.includes(currentId)) neighbours.add(n.id);
  return [...neighbours].filter((id) => {
    const n = map.nodes.get(id);
    return n && id !== currentId && (seen.has(id) || n.floor === maxVisited + 1);
  });
}
