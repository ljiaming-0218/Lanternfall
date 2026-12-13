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
export const MAP_NODES = 27; // 3 cabins x 9 nodes (3-2-2-1-1 per cabin)
export const CABIN_COUNTS = [3, 2, 2, 1, 1];
export const actOf = (floor) => Math.min(3, Math.floor(floor / 5) + 1);

// Per-cabin room tables (rows shuffled by seed). Every cabin offers an
// elite that can be walked around, a shop, and a rest; cabin 3 guarantees
// a rest merge right before the boss.
const CABIN_TYPES = [
  [["battle", "battle", "mystery"], ["elite", "rest"], ["shop", "treasure"], ["battle"], ["rest"]],
  [["battle", "mystery", "battle"], ["battle", "elite"], ["mystery", "shop"], ["rest"], ["treasure"]],
  [["battle", "battle", "mystery"], ["elite", "battle"], ["treasure", "shop"], ["rest"], ["boss"]],
];
const ROW_X = [[16, 50, 84], [30, 70], [30, 70], [50], [50]];

/**
 * 三舱叠塔 graph map: 27 nodes, 9 per cabin in a 3-2-2-1-1 diamond.
 * Three branch entries converge through crossable pairs to a merge and a
 * cabin gate; the gate opens all three entries of the next cabin.
 * Edges are traversable both ways (loops back through cleared rooms), but
 * reachableRooms only opens unvisited rooms at the next depth, so crossing
 * or looping can never farm extra rewards. Depth (floor) still runs 0-14
 * for scaling/saves; exactly one new room is entered per depth.
 */
export function generateMap(rng) {
  const shuffle = (a) => { const r = [...a];
    for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; }
    return r; };
  const floors = [];
  for (let cabin = 0; cabin < 3; cabin++) {
    for (let d = 0; d < 5; d++) {
      const f = cabin * 5 + d;
      const types = CABIN_TYPES[cabin][d].length > 1 ? shuffle(CABIN_TYPES[cabin][d]) : CABIN_TYPES[cabin][d];
      floors.push(types.map((type, s) => ({
        id: `f${f}n${s}`, floor: f, slot: s, type, next: [],
        cabin: cabin + 1, branch: d === 0 ? s : d <= 2 ? s : null,
        x: ROW_X[d][s] + (types.length > 1 ? rng() * 3 - 1.5 : 0),
      })));
    }
  }
  const link = (a, b) => { // undirected: forward, cross and loop-back alike
    if (!a || !b || a.id === b.id) return;
    if (!a.next.includes(b.id)) a.next.push(b.id);
    if (!b.next.includes(a.id)) b.next.push(a.id);
  };
  for (let cabin = 0; cabin < 3; cabin++) {
    const base = cabin * 5;
    const [entry, pair1, pair2, merge, gate] =
      [floors[base], floors[base + 1], floors[base + 2], floors[base + 3], floors[base + 4]];
    // Branch entries funnel into the first pair (mid entry crosses both).
    link(entry[0], pair1[0]); link(entry[1], pair1[0]); link(entry[1], pair1[1]); link(entry[2], pair1[1]);
    // Pairs cross freely (横穿), then converge to merge -> gate.
    for (const a of pair1) for (const b of pair2) link(a, b);
    for (const a of pair2) link(a, merge[0]);
    link(merge[0], gate[0]);
    // Sideways loop edges inside each row.
    for (const row of [entry, pair1, pair2])
      for (let s = 0; s + 1 < row.length; s++) link(row[s], row[s + 1]);
    // Gate opens every entry of the next cabin.
    if (cabin < 2) for (const e of floors[base + 5]) link(gate[0], e);
  }
  return { floors, nodes: new Map(floors.flat().map((n) => [n.id, n])) };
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
