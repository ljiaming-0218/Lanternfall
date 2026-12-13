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
    const count = f === 0 ? 2 : 2 + (rng() < 0.55 ? 1 : 0);
    const row = [];
    for (let s = 0; s < count; s++) {
      row.push({
        id: `f${f}n${s}`, floor: f, slot: s, type: rollRoomType(rng, f),
        next: [], x: count === 1 ? 50
          : (count === 2 ? 30 + 40 * s : 18 + 32 * s) + (rng() * 5 - 2.5),
      });
    }
    floors.push(row);
  }
  // Fixed beats so every run has a shape: learn, shop, breathe, boss.
  floors[0].forEach((n) => { n.type = "battle"; });
  // Act beats: shop mid-act, treasure + rest at each act gate, boss rest.
  floors[3][0].type = "shop";
  floors[4][floors[4].length - 1].type = "treasure";
  floors[8][0].type = "shop";
  floors[9][0].type = "rest";
  floors[12][0].type = "shop";
  floors[MAP_FLOORS - 2].forEach((n) => { n.type = n.slot === 0 ? "rest" : (rng() < 0.5 ? "rest" : "shop"); });
  for (const f of [6, 11]) if (!floors[f].some((n) => n.type === "elite")) floors[f][0].type = "elite";

  // Wire edges upward: nearest neighbours, every upper room reachable.
  for (let f = 0; f < MAP_FLOORS - 1; f++) {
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

/** Rooms the player may enter next: floor 0 at the start, else edges from here. */
export function reachableRooms(map, currentId) {
  if (!currentId) return map.floors[0].map((n) => n.id);
  const current = map.nodes.get(currentId);
  return current ? [...current.next] : [];
}
