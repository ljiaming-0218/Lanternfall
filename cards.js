// Card catalogue for Lanternfall: every card the Keeper can draft, plus deck helpers.
// A card definition is data; battle.js interprets the effect fields when a card is played.
// Upgraded copies carry `up: true` and use the `plus` overrides.
// English name/text stay canonical for logic; displayName/displayText and
// cardDisplayName resolve through i18n.js (Chinese names live there).

import { cardNameZh, cardTextZh, getLang, relicNameZh, relicTextZh } from "./i18n.js";

export const CARD_LIBRARY = {
  expCircuit: { name: "Circuit Wick", cost: 1, type: "power", rarity: "uncommon", icon: "wick", light: 0,
    text: "Wire this battle. Match face or type across three cards: +2 Oil, draw 1. Twice per turn.", expeditionOnly: true, expWire: true },
  expFilm: { name: "Wick Film", cost: 0, type: "skill", rarity: "uncommon", icon: "wick", light: 1,
    text: "Gain <b>1</b> Light. Exhaust.", expeditionOnly: true, exhaust: true },
  expLever: { name: "Reverse Lever", cost: 0, type: "skill", rarity: "uncommon", icon: "spiral", light: 0,
    text: "Light comes from the right until end of turn. Exhaust.", expeditionOnly: true, expRight: true, exhaust: true },

  keeperMirror: { name:"Twin-Wick Mirror",cost:1,type:"skill",rarity:"rare",icon:"wick",light:0,block:3,
    text:"Gain <b>3</b> Block. Light face: +2 Light. Dark face: light from the right this turn.",
    expeditionOnly:true,keeperMirror:true,plus:{block:5,text:"Gain <b>5</b> Block. Light face: +2 Light. Dark face: light from the right this turn."} },
  keeperPact: { name:"Ebb Pact",cost:1,type:"attack",rarity:"rare",icon:"wave",light:0,dmg:5,
    text:"Deal <b>5</b>. Dark face: mark a survivor. Recruit it at ≤40% HP for 1 Oil. Unrecruitable: +2 Brine.",
    expeditionOnly:true,keeperPact:true,plus:{dmg:7,text:"Deal <b>7</b>. Dark face: mark a survivor. Recruit it at ≤40% HP for 1 Oil. Unrecruitable: +2 Brine."} },
  keeperSwing: { name:"Counterweight",cost:0,type:"skill",rarity:"rare",icon:"spiral",light:0,block:2,
    text:"Gain <b>2</b> Block. Light face: +1 Oil if you dialed this turn. Dark face: one extra dial this turn.",
    expeditionOnly:true,keeperSwing:true,plus:{block:4,text:"Gain <b>4</b> Block. Light face: +1 Oil if you dialed this turn. Dark face: one extra dial this turn."} },

  // ---- starter deck ----
  lampStrike: { name: "Lamp Strike", cost: 1, type: "attack", rarity: "starter", icon: "flame", light: 2,
    text: "Deal <b>7</b> damage.", dmg: 7, plus: { dmg: 9, text: "Deal <b>9</b> damage." } },
  tideGuard: { name: "Tide Guard", cost: 1, type: "skill", rarity: "starter", icon: "wave",
    text: "Gain <b>6</b> Block.", block: 6, plus: { block: 8, text: "Gain <b>8</b> Block." } },
  flare: { name: "Signal Flare", cost: 1, type: "attack", rarity: "starter", icon: "flare", light: 2,
    text: "Deal <b>4</b>. Apply <b>1</b> Glow-mark (+50% taken).",
    dmg: 4, vulnerable: 1, plus: { dmg: 6, vulnerable: 2,
      text: "Deal <b>6</b> damage. Apply <b>2</b> Glow-mark." } },

  // ---- common drafts ----
  harpoon: { name: "Rusty Harpoon", cost: 1, type: "attack", rarity: "common", icon: "harpoon",
    text: "Deal <b>8</b> damage.", dmg: 8, plus: { dmg: 11, text: "Deal <b>11</b> damage." } },
  doubleTap: { name: "Twin Wick", cost: 1, type: "attack", rarity: "common", icon: "wick", light: 1,
    text: "Deal <b>4</b> damage twice.", dmg: 4, hits: 2,
    plus: { dmg: 5, text: "Deal <b>5</b> damage twice." } },
  brineSplash: { name: "Brine Splash", cost: 1, type: "attack", rarity: "common", icon: "salt",
    text: "Deal <b>3</b> damage. Apply <b>3</b> Brine (poison).", dmg: 3, brine: 3,
    plus: { brine: 5, text: "Deal <b>3</b> damage. Apply <b>5</b> Brine." } },
  barnacleShell: { name: "Barnacle Shell", cost: 1, type: "skill", rarity: "common", icon: "shell",
    text: "Gain <b>8</b> Block.", block: 8, plus: { block: 11, text: "Gain <b>11</b> Block." } },
  oilSlick: { name: "Oil Slick", cost: 1, type: "skill", rarity: "common", icon: "barrel",
    text: "Apply <b>2</b> Dim (−25% dealt). Gain <b>4</b> Block.",
    weak: 2, block: 4, target: "enemy",
    plus: { weak: 3, block: 6, text: "Apply <b>3</b> Dim. Gain <b>6</b> Block." } },
  deepBreath: { name: "Deep Breath", cost: 0, type: "skill", rarity: "common", icon: "bubble",
    text: "Draw <b>2</b> cards. Exhaust.", draw: 2, exhaust: true,
    plus: { draw: 3, text: "Draw <b>3</b> cards. Exhaust." } },
  emberToss: { name: "Ember Toss", cost: 0, type: "attack", rarity: "common", icon: "ember", light: 2,
    text: "Deal <b>4</b> damage.", dmg: 4, plus: { dmg: 6, text: "Deal <b>6</b> damage." } },
  anchorDrop: { name: "Anchor Drop", cost: 2, type: "attack", rarity: "common", icon: "anchor",
    text: "Deal <b>14</b> damage.", dmg: 14, plus: { dmg: 18, text: "Deal <b>18</b> damage." } },
  kelpWrap: { name: "Kelp Wrap", cost: 1, type: "skill", rarity: "common", icon: "kelp",
    text: "Gain <b>6</b> Block. Heal <b>2</b>.", block: 6, heal: 2,
    plus: { block: 8, heal: 4, text: "Gain <b>8</b> Block. Heal <b>4</b>." } },

  // ---- uncommon drafts: the combo pieces ----
  prismLens: { name: "Prism Lens", cost: 1, type: "power", rarity: "uncommon", icon: "prism", light: 2,
    text: "<b>Power:</b> attacks deal <b>+1</b> damage.", radiance: 1,
    plus: { radiance: 2, text: "<b>Power:</b> your attacks deal <b>+2</b> damage." } },
  saltWard: { name: "Salt Ward", cost: 1, type: "power", rarity: "uncommon", icon: "eye",
    text: "<b>Power:</b> gain <b>3</b> Block at the start of each turn.", ward: 3,
    plus: { ward: 5, text: "<b>Power:</b> gain <b>5</b> Block each turn." } },
  riptide: { name: "Riptide", cost: 1, type: "attack", rarity: "uncommon", icon: "spiral",
    text: "Deal <b>5</b> damage to <b>ALL</b> enemies.", dmg: 5, all: true,
    plus: { dmg: 8, text: "Deal <b>8</b> damage to <b>ALL</b> enemies." } },
  pressureWave: { name: "Pressure Wave", cost: 2, type: "attack", rarity: "uncommon", icon: "burst",
    text: "Deal <b>9</b> damage to <b>ALL</b> enemies. Apply <b>1</b> Dim to all.",
    dmg: 9, all: true, weakAll: 1,
    plus: { dmg: 12, text: "Deal <b>12</b> to <b>ALL</b>. Apply <b>1</b> Dim to all." } },
  brineNeedle: { name: "Brine Needle", cost: 1, type: "attack", rarity: "uncommon", icon: "needle",
    text: "Deal <b>5</b>. If Brined, deal <b>5</b> more.",
    dmg: 5, brineBonus: 5,
    plus: { dmg: 7, brineBonus: 7, text: "Deal <b>7</b>. If Brined, deal <b>7</b> more." } },
  mirrorShield: { name: "Mirror Shield", cost: 1, type: "skill", rarity: "uncommon", icon: "mirror", light: 1,
    text: "Double your Block, then deal that much damage.",
    mirror: true, plus: { mirrorBonus: 4,
      text: "Gain <b>4</b> + Block equal to your Block, then deal that much damage." } },
  secondWind: { name: "Second Wind", cost: 1, type: "skill", rarity: "uncommon", icon: "wind",
    text: "Gain <b>1</b> Oil. Draw <b>1</b> card.", energy: 1, draw: 1,
    plus: { draw: 2, text: "Gain <b>1</b> Oil. Draw <b>2</b> cards." } },
  lampOil: { name: "Lamp Oil", cost: 0, type: "skill", rarity: "uncommon", icon: "flask", light: 2,
    text: "Gain <b>1</b> Oil. Exhaust.", energy: 1, exhaust: true,
    plus: { energy: 2, text: "Gain <b>2</b> Oil. Exhaust." } },
  gaffHook: { name: "Gaff Hook", cost: 1, type: "attack", rarity: "uncommon", icon: "hook",
    text: "Deal <b>7</b> damage. Draw <b>1</b> card.", dmg: 7, draw: 1,
    plus: { dmg: 10, text: "Deal <b>10</b> damage. Draw <b>1</b> card." } },
  fogBank: { name: "Fog Bank", cost: 2, type: "skill", rarity: "uncommon", icon: "fog",
    text: "Gain <b>13</b> Block. Draw <b>1</b> card.", block: 13, draw: 1,
    plus: { block: 17, text: "Gain <b>17</b> Block. Draw <b>1</b> card." } },
  venomTide: { name: "Venom Tide", cost: 2, type: "skill", rarity: "uncommon", icon: "skull",
    text: "Apply <b>6</b> Brine to <b>ALL</b> enemies.", brineAll: 6,
    plus: { brineAll: 9, text: "Apply <b>9</b> Brine to <b>ALL</b> enemies." } },

  // ---- rare drafts: run-defining ----
  supernova: { name: "Supernova", cost: 3, type: "attack", rarity: "rare", icon: "nova", light: 3,
    text: "Deal <b>22</b> damage to <b>ALL</b> enemies. Exhaust.",
    dmg: 22, all: true, exhaust: true,
    plus: { dmg: 30, text: "Deal <b>30</b> damage to <b>ALL</b> enemies. Exhaust." } },
  leviathanBite: { name: "Leviathan Bite", cost: 2, type: "attack", rarity: "rare", icon: "jaw",
    text: "Deal <b>16</b>. Heal half the damage dealt.",
    dmg: 16, lifesteal: true,
    plus: { dmg: 21, text: "Deal <b>21</b> damage. Heal half the unblocked damage." } },
  eternalFlame: { name: "Eternal Flame", cost: 2, type: "power", rarity: "rare", icon: "infinity", light: 3,
    text: "<b>Power:</b> gain <b>1</b> extra Oil every turn.", maxEnergy: 1,
    plus: { cost: 1, text: "<b>Power:</b> gain <b>1</b> extra Oil every turn." } },
  stormLantern: { name: "Storm Lantern", cost: 1, type: "power", rarity: "rare", icon: "storm", light: 2,
    text: "<b>Power:</b> at turn start, deal <b>4</b> damage to a random enemy.",
    storm: 4, plus: { storm: 7, text: "<b>Power:</b> at turn start, zap a random enemy for <b>7</b>." } },
  tidecaller: { name: "Tidecaller", cost: 1, type: "skill", rarity: "rare", icon: "tentacle",
    text: "Draw <b>3</b> cards. Gain <b>5</b> Block.", draw: 3, block: 5,
    plus: { draw: 4, block: 7, text: "Draw <b>4</b> cards. Gain <b>7</b> Block." } },
  executioner: { name: "Drowning Bell", cost: 2, type: "attack", rarity: "rare", icon: "bell",
    text: "Deal <b>12</b> damage. <b>Double</b> against enemies below half health.",
    dmg: 12, execute: true,
    plus: { dmg: 16, text: "Deal <b>16</b>. <b>Double</b> below half health." } },
  // ---- expansion: BLAZING archetype ----
  focusBeam: { name: "Focus Beam", cost: 1, type: "attack", rarity: "common", icon: "flare", light: 2,
    text: "Deal <b>7</b> damage. If <b>BLAZING</b>, deal <b>11</b> instead.", dmg: 7, blazingDmg: 11,
    plus: { dmg: 9, blazingDmg: 14, text: "Deal <b>9</b> damage. If <b>BLAZING</b>, deal <b>14</b> instead." } },
  flareRush: { name: "Flare Rush", cost: 0, type: "attack", rarity: "common", icon: "ember", light: 1,
    text: "Deal <b>3</b> damage. Apply <b>1</b> Glow-mark.", dmg: 3, vulnerable: 1,
    plus: { dmg: 5, vulnerable: 2, text: "Deal <b>5</b> damage. Apply <b>2</b> Glow-mark." } },
  overburn: { name: "Overburn", cost: 1, type: "skill", rarity: "uncommon", icon: "flame", light: 4,
    text: "Lose <b>3</b> HP. Gain <b>1</b> Radiance.", loseHp: 3, radiance: 1,
    plus: { loseHp: 2, light: 5, text: "Lose <b>2</b> HP. Gain <b>1</b> Radiance." } },
  solarCleave: { name: "Solar Cleave", cost: 2, type: "attack", rarity: "uncommon", icon: "burst", light: 2,
    text: "Deal <b>10</b> damage to <b>ALL</b> enemies. If <b>BLAZING</b>, apply <b>1</b> Glow-mark to all.",
    dmg: 10, all: true, blazingMarkAll: 1,
    plus: { dmg: 13, text: "Deal <b>13</b> damage to <b>ALL</b> enemies. If <b>BLAZING</b>, apply <b>1</b> Glow-mark to all." } },
  igniteMark: { name: "Ignite Mark", cost: 1, type: "skill", rarity: "uncommon", icon: "nova", light: 0,
    text: "Detonate Glow-mark: deal <b>6</b> damage per stack, then remove it. Lantern Light <b>-2</b>.",
    igniteMark: 6, lightDelta: -2, target: "enemy",
    plus: { igniteMark: 8, text: "Detonate Glow-mark: deal <b>8</b> damage per stack, then remove it. Lantern Light <b>-2</b>." } },
  refract: { name: "Refract", cost: 1, type: "skill", rarity: "uncommon", icon: "prism", light: 1,
    text: "Apply <b>2</b> Glow-mark. Your next attack deals <b>double</b> damage. Exhaust.",
    vulnerable: 2, refract: true, exhaust: true,
    plus: { vulnerable: 3, draw: 1, text: "Apply <b>3</b> Glow-mark. Draw <b>1</b>. Your next attack deals <b>double</b> damage. Exhaust." } },
  searingHood: { name: "Searing Hood", cost: 1, type: "power", rarity: "rare", icon: "sunrise", light: 1,
    text: "<b>Power:</b> the first time each turn you enter <b>BLAZING</b>, deal <b>6</b> damage to <b>ALL</b> enemies.",
    searingHood: 6,
    plus: { searingHood: 9, text: "<b>Power:</b> the first time each turn you enter <b>BLAZING</b>, deal <b>9</b> damage to <b>ALL</b> enemies." } },
  coronaFall: { name: "Corona Fall", cost: 3, type: "attack", rarity: "rare", icon: "nova", light: 0,
    text: "Spend all Lantern Light. Deal <b>4</b> damage per point spent. Apply <b>1</b> Glow-mark.",
    dmg: 1, coronaPer: 4, vulnerable: 1, exhaust: true,
    plus: { coronaPer: 5, text: "Spend all Lantern Light. Deal <b>5</b> damage per point spent. Apply <b>1</b> Glow-mark." } },
  noonBeacon: { name: "Noon Beacon", cost: 2, type: "power", rarity: "rare", icon: "lantern", light: 2,
    text: "<b>Power:</b> Lantern Light no longer decays. Gain <b>1</b> Radiance.", noonBeacon: true, radiance: 1,
    plus: { cost: 1, text: "<b>Power:</b> Lantern Light no longer decays. Gain <b>1</b> Radiance." } },

  // ---- expansion: DIM archetype ----
  snuffWick: { name: "Snuff Wick", cost: 0, type: "skill", rarity: "common", icon: "wick", light: 0,
    text: "Lantern Light <b>-3</b>. Gain <b>4</b> Block.", block: 4, lightDelta: -3,
    plus: { block: 7, text: "Lantern Light <b>-3</b>. Gain <b>7</b> Block." } },
  reefBulwark: { name: "Reef Bulwark", cost: 1, type: "skill", rarity: "common", icon: "coral", light: 0,
    text: "Gain <b>6</b> Block. If <b>DIM</b>, gain <b>4</b> more.", block: 6, dimBonusBlock: 4,
    plus: { block: 8, dimBonusBlock: 6, text: "Gain <b>8</b> Block. If <b>DIM</b>, gain <b>6</b> more." } },
  abyssWait: { name: "Abyss Wait", cost: 1, type: "skill", rarity: "uncommon", icon: "moon", light: 0,
    text: "Gain <b>5</b> Block. Next turn gain <b>1</b> Oil. Lantern Light <b>-2</b>.",
    block: 5, nextOil: 1, lightDelta: -2,
    plus: { block: 8, text: "Gain <b>8</b> Block. Next turn gain <b>1</b> Oil. Lantern Light <b>-2</b>." } },
  shadowRiposte: { name: "Shadow Riposte", cost: 1, type: "attack", rarity: "uncommon", icon: "mirror", light: 0,
    text: "Deal damage equal to <b>70%</b> of your Block (<b>100%</b> if <b>DIM</b>).",
    dmg: 1, riposte: 0.7, riposteDim: 1.0,
    plus: { riposte: 0.9, riposteDim: 1.2, text: "Deal damage equal to <b>90%</b> of your Block (<b>120%</b> if <b>DIM</b>)." } },
  darkThorns: { name: "Dark Thorns", cost: 1, type: "skill", rarity: "common", icon: "kelp", light: 0,
    text: "Gain <b>4</b> Block and <b>3</b> Thorns this battle. Lantern Light <b>-2</b>.",
    block: 4, thorns: 3, lightDelta: -2,
    plus: { block: 6, thorns: 4, text: "Gain <b>6</b> Block and <b>4</b> Thorns this battle. Lantern Light <b>-2</b>." } },
  blackout: { name: "Blackout", cost: 2, type: "skill", rarity: "uncommon", icon: "eye", light: 0,
    text: "Set Lantern Light to <b>0</b>. Gain <b>3</b> Block per point spent. Draw <b>1</b>.",
    blackoutPer: 3, draw: 1,
    plus: { blackoutPer: 4, draw: 2, text: "Set Lantern Light to <b>0</b>. Gain <b>4</b> Block per point spent. Draw <b>2</b>." } },
  gloomGaze: { name: "Gloom Gaze", cost: 1, type: "attack", rarity: "common", icon: "eye", light: 0,
    text: "Deal <b>5</b> damage. Apply <b>2</b> Dim (<b>3</b> if <b>DIM</b>).", dmg: 5, weak: 2, dimWeakBonus: 1,
    plus: { dmg: 7, weak: 3, text: "Deal <b>7</b> damage. Apply <b>3</b> Dim (<b>4</b> if <b>DIM</b>)." } },
  trenchEcho: { name: "Trench Echo", cost: 2, type: "power", rarity: "rare", icon: "spiral", light: 0,
    text: "<b>Power:</b> when you gain Block while <b>DIM</b>, deal <b>3</b> damage to a random enemy.",
    trenchEcho: 3,
    plus: { trenchEcho: 5, text: "<b>Power:</b> when you gain Block while <b>DIM</b>, deal <b>5</b> damage to a random enemy." } },
  silentDeep: { name: "Silent Deep", cost: 1, type: "skill", rarity: "uncommon", icon: "bubble", light: 0,
    text: "Retain up to <b>12</b> Block between turns. Lantern Light <b>-3</b>. Exhaust.",
    retainBlock: 12, lightDelta: -3, exhaust: true,
    plus: { cost: 0, retainBlock: 18, text: "Retain up to <b>18</b> Block between turns. Lantern Light <b>-3</b>. Exhaust." } },

  // ---- expansion: Brine archetype ----
  saltDart: { name: "Salt Dart", cost: 0, type: "attack", rarity: "common", icon: "needle", light: 0,
    text: "Deal <b>2</b> damage. Apply <b>2</b> Brine.", dmg: 2, brine: 2,
    plus: { dmg: 3, brine: 3, text: "Deal <b>3</b> damage. Apply <b>3</b> Brine." } },
  undertow: { name: "Undertow", cost: 1, type: "skill", rarity: "common", icon: "wave", light: 0,
    text: "Apply <b>3</b> Brine to <b>ALL</b> enemies. Gain <b>3</b> Block.", brineAll: 3, block: 3,
    plus: { brineAll: 4, block: 5, text: "Apply <b>4</b> Brine to <b>ALL</b> enemies. Gain <b>5</b> Block." } },
  brinePike: { name: "Brine Pike", cost: 2, type: "attack", rarity: "uncommon", icon: "harpoon", light: 0,
    text: "Deal <b>10</b> damage. Apply <b>4</b> Brine. If already Brined, deal <b>2</b> more.",
    dmg: 10, brine: 4, brineBonus: 2,
    plus: { dmg: 13, brine: 5, brineBonus: 4, text: "Deal <b>13</b> damage. Apply <b>5</b> Brine. If already Brined, deal <b>4</b> more." } },
  saltCrust: { name: "Salt Crust", cost: 1, type: "skill", rarity: "uncommon", icon: "shell", light: 0,
    text: "Gain <b>4</b> Block, plus <b>1</b> per <b>2</b> Brine on all enemies (max <b>+12</b>).",
    block: 4, saltCrust: 12,
    plus: { block: 6, text: "Gain <b>6</b> Block, plus <b>1</b> per <b>2</b> Brine on all enemies (max <b>+12</b>)." } },
  boilBrine: { name: "Boil Brine", cost: 1, type: "skill", rarity: "uncommon", icon: "flask", light: 0,
    text: "Trigger Brine now: enemy takes damage equal to its Brine, then Brine is halved.",
    boilBrine: true, target: "enemy",
    plus: { boilKeep: true, text: "Trigger Brine now: enemy takes damage equal to its Brine. Brine is not reduced." } },
  rotSpread: { name: "Rot Spread", cost: 1, type: "skill", rarity: "uncommon", icon: "skull", light: 0,
    text: "Spread the target's Brine to <b>ALL</b> other enemies. Exhaust.",
    rotSpread: true, exhaust: true, target: "enemy",
    plus: { draw: 1, text: "Spread the target's Brine to <b>ALL</b> other enemies. Draw <b>1</b>. Exhaust." } },
  salineMist: { name: "Saline Mist", cost: 1, type: "power", rarity: "rare", icon: "fog", light: 0,
    text: "<b>Power:</b> at the start of your turn, apply <b>2</b> Brine to <b>ALL</b> enemies.",
    salineMist: 2,
    plus: { salineMist: 3, text: "<b>Power:</b> at the start of your turn, apply <b>3</b> Brine to <b>ALL</b> enemies." } },
  saltCrystal: { name: "Salt Crystal", cost: 2, type: "skill", rarity: "rare", icon: "prism", light: 0,
    text: "Double the target's Brine (max <b>+12</b>). Exhaust.",
    saltCrystal: 12, exhaust: true, target: "enemy",
    plus: { cost: 1, saltCrystal: 18, text: "Double the target's Brine (max <b>+18</b>). Exhaust." } },
  seaDirge: { name: "Sea Dirge", cost: 2, type: "attack", rarity: "rare", icon: "bell", light: 0,
    text: "Deal <b>6</b> damage to <b>ALL</b> enemies, then trigger and clear all Brine. Exhaust.",
    dmg: 6, all: true, seaDirge: true, exhaust: true,
    plus: { dmg: 9, text: "Deal <b>9</b> damage to <b>ALL</b> enemies, then trigger and clear all Brine. Exhaust." } },

  // ---- expansion: neutral ----
  driftBottle: { name: "Drift Bottle", cost: 0, type: "skill", rarity: "common", icon: "flask", light: 0,
    text: "Draw <b>2</b> cards, then discard <b>1</b> at random. Exhaust.",
    draw: 2, discardRandom: 1, exhaust: true,
    plus: { draw: 3, text: "Draw <b>3</b> cards, then discard <b>1</b> at random. Exhaust." } },
  trimValve: { name: "Trim Valve", cost: 1, type: "skill", rarity: "common", icon: "wind", light: 0,
    text: "If Lantern Light is <b>5 or less</b>, gain <b>3</b> Light. Otherwise lose <b>3</b> Light and draw <b>2</b>. Exhaust.",
    trimValve: 3, exhaust: true,
    plus: { trimValve: 4, text: "If Lantern Light is <b>5 or less</b>, gain <b>4</b> Light. Otherwise lose <b>4</b> Light and draw <b>2</b>. Exhaust." } },
  salvage: { name: "Salvage", cost: 1, type: "skill", rarity: "uncommon", icon: "hook", light: 0,
    text: "Return your highest-cost card from the discard pile to your hand. It costs <b>1</b> less this turn. Exhaust.",
    salvage: true, exhaust: true,
    plus: { cost: 0, text: "Return your highest-cost card from the discard pile to your hand. It costs <b>1</b> less this turn. Exhaust." } },
  tideBalance: { name: "Tide Balance", cost: 1, type: "skill", rarity: "uncommon", icon: "wave", light: 0,
    text: "If <b>LIT</b>: gain <b>10</b> Block and deal <b>10</b> damage. Otherwise, draw <b>1</b>.",
    tideBalance: 10, target: "enemy",
    plus: { tideBalance: 13, text: "If <b>LIT</b>: gain <b>13</b> Block and deal <b>13</b> damage. Otherwise, draw <b>1</b>." } },

  // ---- 潮痕第一包 (Tide-mark pack 1) ----
  returnHook: { name: "Return Hook", cost: 1, type: "attack", rarity: "uncommon", icon: "hook",
    text: "Deal <b>6</b> damage. Return the top card of your discard pile to your hand.",
    dmg: 6, hookBack: true,
    plus: { dmg: 9, text: "Deal <b>9</b> damage. Return the top card of your discard pile to your hand." } },
  soundNeedle: { name: "Sound-Breaking Needle", cost: 1, type: "attack", rarity: "uncommon", icon: "needle",
    text: "Deal <b>5</b> damage. If the enemy is winding up or telegraphing a heavy, deal <b>7</b> more and apply <b>1</b> Dim.",
    dmg: 5, needleBonus: 7, needleWeak: 1,
    plus: { dmg: 7, needleBonus: 9, text: "Deal <b>7</b> damage. If the enemy is winding up or telegraphing a heavy, deal <b>9</b> more and apply <b>1</b> Dim." } },

  // ---- 倒转灯芯 (Reverse Wick pack): UNO reverse + meter runs backwards ----
  reverseWick: { name: "Reverse Wick", cost: 0, type: "skill", rarity: "uncommon", icon: "wick",
    text: "Gain <b>1</b> Oil. <b>Reverse</b> your hand order. Exhaust.",
    energy: 1, reverseHand: true, exhaust: true,
    plus: { draw: 1, text: "Gain <b>1</b> Oil. Draw <b>1</b>. <b>Reverse</b> your hand order. Exhaust." } },
  tideReverse: { name: "Tide Reverse", cost: 1, type: "attack", rarity: "common", icon: "spiral",
    text: "Deal <b>6</b> damage. Apply <b>1</b> Dim. <b>Reverse</b> your hand order.",
    dmg: 6, weak: 1, reverseHand: true,
    plus: { dmg: 9, weak: 2, text: "Deal <b>9</b> damage. Apply <b>2</b> Dim. <b>Reverse</b> your hand order." } },
  meterReverse: { name: "Meter Reversal", cost: 2, type: "skill", rarity: "rare", icon: "clock",
    text: "The meter runs backwards: gain <b>3</b> Oil, draw <b>1</b>, Lantern Light <b>-2</b>. Exhaust.",
    energy: 3, draw: 1, lightDelta: -2, exhaust: true,
    plus: { energy: 4, text: "The meter runs backwards: gain <b>4</b> Oil, draw <b>1</b>, Lantern Light <b>-2</b>. Exhaust." } },

  // ---- boss junk (never drafted) ----
  drownedJunk: { name: "Drowned Junk", cost: 1, type: "skill", rarity: "junk", icon: "fog", light: 0,
    text: "Sodden wreckage. Does <b>nothing</b>. Exhaust.", exhaust: true },
};

/** Relics: passive treasures from elites, treasure rooms and the merchant. */
export const RELIC_LIBRARY = {
  brassKey: { name: "Brass Key", icon: "key", text: "Gain 1 extra Oil every turn." },
  pearlHeart: { name: "Pearl Heart", icon: "heart", text: "Heal 4 HP after every battle." },
  sharkTooth: { name: "Shark Tooth", icon: "tooth", text: "Your attacks deal +1 damage." },
  tideClock: { name: "Tide Clock", icon: "clock", text: "Draw 1 extra card each turn." },
  coralArmor: { name: "Coral Armor", icon: "coral", text: "Start each battle with 8 Block." },
  luckyShell: { name: "Lucky Shell", icon: "shell", text: "Enemies drop 50% more gold." },
  ironLung: { name: "Iron Lung", icon: "lung", text: "+14 Max HP (and heal 14)." },
  stormGlass: { name: "Storm Glass", icon: "orb", text: "Start each battle with 1 Radiance." },
  // ---- Light Window relics (meta-unlocked, see RELIC_UNLOCKS in main.js) ----
  crackedLens: { name: "Cracked Lens", icon: "prism", window: true, text: "In DIM, the Light Window lights 1 extra card." },
  brassDial: { name: "Brass Dial", icon: "clock", window: true, text: "Shift twice per turn instead of once." },
  charredWick: { name: "Charred Wick", icon: "wick", window: true, text: "When a card crosses from Dark into the Light, gain 3 Block." },
  abyssPrism: { name: "Abyss Prism", icon: "prism", window: true, text: "Dark-face Attacks apply 1 extra Brine." },
  keeperWatch: { name: "Keeper's Watch", icon: "clock", window: true, text: "The first time each battle you enter BLAZING, draw 2 cards." },
  sunkenOil: { name: "Sunken Oil Flask", icon: "flask", window: true, text: "Burning a card heals 5 HP." },
  reverseCompass: { name: "Reverse Compass", icon: "spiral", window: true, text: "After Shift, the new leftmost card costs 1 less this turn." },
  phosphorLamp: { name: "Phosphor Lamp", icon: "lantern", window: true, text: "Dark-face Attacks deal full damage. Battles start at 2 Lantern Light." },
  nightStove: { name: "Night Stove", icon: "flame", window: true, text: "Lantern Light decays by 1 less each turn." },
  moonEye: { name: "Moon-Eater's Eye", icon: "eye", window: true, text: "When a card crosses from Dark into the Light, deal 5 damage to the weakest enemy." },
};

/** The ten cards a run begins with, randomized by seed: a fixed core
 * (4 Lamp Strike + 3 Tide Guard, so every deck can fight and block) plus
 * 3 flex slots dealt from the common pool. Each seed leans light, dark,
 * brine or balanced, weighting the flex pool toward that flavour — the
 * run's opening identity differs, but guardrails keep it playable:
 * >=5 attacks, >=4 skills, at most one 2-cost card, no flex card x3.
 * Called without an rng it returns the classic fixed deck (sim/tools). */
export function starterDeck(rng) {
  if (!rng) return ["lampStrike", "lampStrike", "lampStrike", "lampStrike",
    "tideGuard", "tideGuard", "tideGuard", "tideGuard", "flare", "flare"]
    .map((id) => makeCard(id));
  const lean = ["light", "dark", "brine", "balanced"][Math.floor(rng() * 4)];
  // Flex pool is deliberately the weaker commons (no 8+ damage/block, no
  // 2-cost bombs): random starters tested +26pp win rate at full strength.
  const commons = Object.entries(CARD_LIBRARY)
    .filter(([, d]) => d.rarity === "common" && d.cost === 1
      && (d.dmg || 0) * (d.hits || 1) <= 7 && (d.block || 0) <= 6 && !d.heal && !d.draw)
    .map(([id]) => id);
  const weight = (id) => {
    const d = CARD_LIBRARY[id];
    let w = 10;
    if (lean === "light" && (d.light || 0) > 0) w += 14;
    if (lean === "dark" && !(d.light > 0)) w += 10;
    if (lean === "brine" && (d.brine || d.brineAll)) w += 22;
    if (id === "flare") w += 6; // signature mark card stays common in starters
    return w;
  };
  const pool = [...commons, "flare"];
  const flex = [];
  let guard = 0;
  while (flex.length < 3 && guard++ < 400) {
    const total = pool.reduce((a, id) => a + weight(id), 0);
    let roll = rng() * total, pick = pool[0];
    for (const id of pool) { roll -= weight(id); if (roll <= 0) { pick = id; break; } }
    const d = CARD_LIBRARY[pick];
    if (flex.filter((id) => id === pick).length >= 2) continue;
    if (d.cost >= 2 && flex.some((id) => CARD_LIBRARY[id].cost >= 2)) continue;
    // Reserve remaining slots so attack/skill floors stay reachable.
    const left = 3 - flex.length - 1;
    const attacks = 4 + flex.filter((id) => CARD_LIBRARY[id].type === "attack").length
      + (d.type === "attack" ? 1 : 0);
    const skills = 3 + flex.filter((id) => CARD_LIBRARY[id].type === "skill").length
      + (d.type === "skill" ? 1 : 0);
    if (attacks + left < 5 || skills + left < 4) continue;
    flex.push(pick);
  }
  while (flex.length < 3) flex.push(flex.length % 2 ? "tideGuard" : "lampStrike");
  return ["lampStrike", "lampStrike", "lampStrike", "lampStrike",
    "tideGuard", "tideGuard", "tideGuard", ...flex].map((id) => makeCard(id));
}

let cardSerial = 1;
/** A physical card instance in a deck / hand / pile. */
export function makeCard(id, upgraded = false) {
  return { uid: cardSerial++, id, up: upgraded };
}

/** The effective definition of a card instance (upgrades applied). */
export function cardDef(card) {
  const base = CARD_LIBRARY[card.id];
  const def = (!card.up || !base.plus) ? base : { ...base, ...base.plus };
  const zh = getLang() === "zh";
  return { ...def, cost: card.tempCost ?? def.cost,
    displayName: zh ? (cardNameZh(card.id) || def.name) : def.name,
    displayText: zh ? (cardTextZh(card.id, card.up) || def.text) : def.text };
}

export function cardDisplayName(card) {
  const base = CARD_LIBRARY[card.id];
  const name = getLang() === "zh" ? (cardNameZh(card.id) || base.name) : base.name;
  return name + (card.up ? "+" : "");
}

export function relicDisplayName(id) {
  return getLang() === "zh" ? (relicNameZh(id) || RELIC_LIBRARY[id].name) : RELIC_LIBRARY[id].name;
}

export function relicDisplayText(id) {
  return getLang() === "zh" ? (relicTextZh(id) || RELIC_LIBRARY[id].text) : RELIC_LIBRARY[id].text;
}

/** Does this card need a single enemy target when played? */
export function needsTarget(card) {
  const d = cardDef(card);
  if (d.all || d.brineAll) return false;
  return Boolean(d.dmg || d.mirror || d.brine || d.vulnerable || d.target === "enemy" || d.igniteMark || d.boilBrine || d.rotSpread || d.saltCrystal || d.tideBalance);
}

/** Weighted draft pool: commons are frequent, rares are a celebration. */
export function draftChoices(rng, count, eliteBonus = false) {
  const pool = [];
  for (const [id, def] of Object.entries(CARD_LIBRARY)) {
    if (def.expeditionOnly) continue;
    if (def.rarity === "starter" || def.rarity === "junk") continue;
    const weight = def.rarity === "common" ? 10 : def.rarity === "uncommon" ? 6 : (eliteBonus ? 4 : 2);
    for (let i = 0; i < weight; i++) pool.push(id);
  }
  const picks = new Set();
  let guard = 0;
  while (picks.size < count && guard++ < 200) {
    picks.add(pool[Math.floor(rng() * pool.length)]);
  }
  return [...picks].map((id) => makeCard(id, eliteBonus && rng() < 0.35));
}

export function shuffleInPlace(list, rng) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

/** Small seeded RNG so a run seed fully determines map, drafts and enemy rolls. */
export function makeRng(seed) {
  let s = seed >>> 0 || 1;
  const rng = function () {
    s ^= s << 13; s >>>= 0;
    s ^= s >> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
  rng.getState = () => s;
  rng.setState = (v) => { s = (v >>> 0) || 1; };
  return rng;
}
