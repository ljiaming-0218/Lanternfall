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

export const MAP_FLOORS = 15; // 3 acts x 5 floors (0-4 / 5-9 / 10-14), floor 14 boss
export const actOf = (floor) => Math.min(3, Math.floor(floor / 5) + 1);

/**
 * Generate one run's map. Each floor holds 2-3 rooms; edges connect every room
 * to 1-2 rooms above so routes always exist and choices always matter.
 * Guarantees: floor 0 is a battle, a rest sits just before the boss,
 * at least one shop and one treasure appear, elites never open the run.
 */
export function generateMap(rng) {
  const floors = [];
  for (let f = 0; f < MAP_FLOORS; f++) {
    if (f === MAP_FLOORS - 1) {
      floors.push([{ id: `f${f}n0`, floor: f, slot: 0, type: "boss", next: [], x: 50 }]);
      continue;
    }
    const count = f < 5 ? 3 : 2 + (rng() < 0.55 ? 1 : 0); // Act 1: three branches
    const row = [];
    for (let s = 0; s < count; s++) {
      row.push({
        id: `f${f}n${s}`, floor: f, slot: s, type: rollRoomType(rng, f),
        next: [], branch: f < 5 ? s : null, x: f < 5 ? [16,50,84][s] + (rng()*4-2)
          : count === 1 ? 50 : (count === 2 ? 30 + 40 * s : 18 + 32 * s) + (rng() * 5 - 2.5),
      });
    }
    floors.push(row);
  }
  // Fixed beats so every run has a shape: learn, shop, breathe, boss.
  floors[0].forEach((n) => { n.type = "battle"; });
  // Act 1 graph (三舱叠塔·第一舱): three themed branches, crossable
  // diagonally going up and loopable back through visited rooms.
  // Each depth is entered once, so crossing never farms extra rewards.
  const shuffle=(a)=>{for(let i=a.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;};
  shuffle(["battle","mystery","battle"]).forEach((t,i)=>floors[1][i].type=t);
  shuffle(["elite","battle","rest"]).forEach((t,i)=>floors[2][i].type=t);
  shuffle(["shop","battle","mystery"]).forEach((t,i)=>floors[3][i].type=t);
  shuffle(["treasure","elite","rest"]).forEach((t,i)=>floors[4][i].type=t);
  // Act beats: shop mid-act, treasure + rest at each act gate, boss rest.
  floors[8][0].type = "shop";
  floors[9][0].type = "rest";
  floors[12][0].type = "shop";
  floors[MAP_FLOORS - 2].forEach((n) => { n.type = n.slot === 0 ? "rest" : (rng() < 0.5 ? "rest" : "shop"); });
  for (const f of [6, 11]) if (!floors[f].some((n) => n.type === "elite")) floors[f][0].type = "elite";

  // Act 1 edges: up same/adjacent branch (横穿), sideways + down for loops.
  // reachableRooms gates unvisited rooms to the next depth, so loop edges
  // only traverse visited rooms and cannot farm rewards.
  for (let f = 0; f < 5; f++) for (const node of floors[f]) {
    const add=(n)=>{ if(n && n.id!==node.id && !node.next.includes(n.id)) node.next.push(n.id); };
    if (f < 4) for (const d of [-1,0,1]) add(floors[f+1][node.slot+d]);
    else for (const up of floors[5]) add(up);
    for (const d of [-1,1]) add(floors[f][node.slot+d]);
    if (f > 0) for (const d of [-1,0,1]) add(floors[f-1][node.slot+d]);
  }
  // Wire edges upward: nearest neighbours, every upper room reachable.
  for (let f = 5; f < MAP_FLOORS - 1; f++) {
    const lower = floors[f];
    const upper = floors[f + 1];
    for (const node of lower) {
      const sorted = [...upper].sort((a, b) => Math.abs(a.x - node.x) - Math.abs(b.x - node.x));
      node.next.push(sorted[0].id);
      if (sorted[1] && rng() < 0.55) node.next.push(sorted[1].id);
    }
    for (const up of upper) {
      if (!lower.some((n) => n.next.includes(up.id))) {
        const nearest = [...lower].sort((a, b) => Math.abs(a.x - up.x) - Math.abs(b.x - up.x))[0];
        nearest.next.push(up.id);
      }
    }
    for (const node of lower) node.next = [...new Set(node.next)];
  }
  return { floors, nodes: new Map(floors.flat().map((n) => [n.id, n])) };
}

function rollRoomType(rng, floor) {
  const r = rng();
  if (floor <= 1) return r < 0.72 ? "battle" : r < 0.86 ? "mystery" : "treasure";
  if (floor === 5 || floor === 10) return r < 0.6 ? "battle" : r < 0.8 ? "mystery" : "treasure"; // act openers: no elite
  if (r < 0.44) return "battle";
  if (r < 0.58) return "elite";
  if (r < 0.70) return "rest";
  if (r < 0.80) return "shop";
  if (r < 0.89) return "treasure";
  return "mystery";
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
