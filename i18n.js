// Lanternfall i18n — Chinese / English.
// Language resolution order: ?lang=zh|en URL parameter (also saved),
// then the saved localStorage choice, then navigator.language
// (zh* -> Chinese, anything else -> English).
// Game data files keep their English source strings; this module holds
// every translation and the helpers that pick the right one at render time,
// so switching language never touches game logic or numbers.

const STORAGE_KEY = "lanternfall-lang";

function detectLang() {
  try {
    const param = new URLSearchParams(window.location.search).get("lang");
    if (param === "zh" || param === "en") {
      try { localStorage.setItem(STORAGE_KEY, param); } catch { /* private mode */ }
      return param;
    }
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === "zh" || saved === "en") return saved;
  } catch { /* localStorage unavailable */ }
  const nav = (typeof navigator !== "undefined" && navigator.language) || "en";
  return nav.toLowerCase().startsWith("zh") ? "zh" : "en";
}

let currentLang = detectLang();

export function getLang() { return currentLang; }
export function isZh() { return currentLang === "zh"; }

export function setLang(lang) {
  if (lang !== "zh" && lang !== "en") return currentLang;
  currentLang = lang;
  try { localStorage.setItem(STORAGE_KEY, lang); } catch { /* ignore */ }
  if (typeof document !== "undefined") {
    document.documentElement.lang = lang === "zh" ? "zh-CN" : "en";
    document.title = t("docTitle");
  }
  return currentLang;
}

/** Translate a UI string key, substituting {name} placeholders from vars. */
export function t(key, vars = {}) {
  const dict = STRINGS[currentLang] || STRINGS.en;
  let text = dict[key] ?? STRINGS.en[key] ?? key;
  for (const [name, value] of Object.entries(vars)) {
    text = text.replaceAll(`{${name}}`, String(value));
  }
  return text;
}

/* ------------------------------------------------------------ UI strings */
const STRINGS = {
  en: {
    docTitle: "Lanternfall — Keeper of the Drowned Light",
    subtitle: "Keeper of the Drowned Light",
    hudHealth: "Health", hudGold: "Gold shells", hudAscent: "Ascent",
    hudSeedTitle: "Run seed", hudRelics: "Relics",
    ascent: "Ascent {floor}/9", floodedDoor: "The Flooded Door", seed: "Seed {seed}",
    deck: "Deck", map: "Map", sound: "Sound", muted: "Muted", help: "? Help", close: "Close",
    langTitle: "Switch language / 切换语言",
    tagline: "The lighthouse sank a hundred years ago. Its lamp still burns on the ocean floor — and everything in the dark wants it out.",
    howto: "You are the Keeper. Climb the drowned tower room by room: fight the things that nest in its stairwells, draft new cards after every battle, rest at air pockets, trade with the tide-merchant, and relight the lamp by defeating <b>The Maw That Swallowed the Moon</b>.",
    ruleOil: "◆ 3 oil a turn", ruleDraw: "◆ draw 5 cards",
    ruleKindle: "◆ light window: lit true, dark mutates", ruleIntents: "◆ read enemy intents",
    begin: "Begin the Descent",
    keysLine: "Mouse / touch: tap a card, then tap a target &nbsp;·&nbsp; Keys: <kbd>1</kbd>–<kbd>9</kbd> play card, <kbd>←</kbd><kbd>→</kbd> aim, <kbd>Space</kbd> end turn, <kbd>D</kbd> deck, <kbd>M</kbd> map",
    mapTitle: "The Drowned Tower",
    mapNote: "— pick a glowing room; the Maw waits at the top",
    battle: "Battle", eliteBattle: "Elite Battle", bossBanner: "BOSS — The Lamp Room",
    victory: "Victory", defeat: "Defeat", turnMove: "Turn {turn} · your move",
    lightLabel: "LANTERN LIGHT",
    lightTitle: "Lantern Light: light cards kindle it, it decays by 2 each turn. LIT (4-7) attacks +1, BLAZING (8-10) attacks +2; in DIM your first Skill gains +3 Block.",
    lightAttacks: "attacks +{n}", lightKindle: "kindle light cards",
    tierDIM: "DIM", tierLIT: "LIT", tierBLAZING: "BLAZING",
    keeper: "The Keeper", draw: "Draw", discard: "Discard", oil: "OIL",
    drawPile: "Draw pile", discardPile: "Discard pile",
    oilTitle: "Lamp oil — spent to play cards, refilled each turn",
    endTurn: "End Turn", oilCost: "Oil cost",
    lightTag: "◆Lt+{n}", exhaustTag: "EXH.",
    typeAttack: "attack", typeSkill: "skill", typePower: "power",
    rarityStarter: "starter", rarityCommon: "common", rarityUncommon: "uncommon", rarityRare: "rare",
    bossHint: "The Maw uncoils around the lamp. When it inhales, block everything. Lit cards play true; dark cards mutate; playing shifts the hand left.",
    battleHint: "Lit cards play true; dark cards mutate; playing shifts the hand left. The lantern lights your hand from the left — DIM 1 card, LIT 3, BLAZING all.",
    windowHint: "Lit cards play true; dark cards mutate; playing shifts the hand left.",
    zoneLit: "LIT", zoneDark: "DARK", zoneAllLit: "Whole hand lit",
    darkTagAttack: "½dmg·+2Brine",
    darkTagSkill: "+3Blk·Lt-1",
    darkTagPower: "cost-1·Lt-2",
    dialLamp: "Dial Lamp", dialLampSub: "left card → right end · 1/turn",
    dialUsed: "Dial used this turn", dialNeedCards: "Need at least 2 cards to dial.",
    burnCard: "Burn Card", burnCardSub: "once per battle · +1 Oil, +2 Light, draw 1",
    burnPick: "Burning: tap a hand card to destroy it forever (+1 Oil, +2 Light, draw 1). Tap Burn again or Esc to cancel.",
    burnUsed: "Already burned a card this battle.",
    burnTooFew: "Your deck is too thin to burn (5 or fewer cards).",
    burnCancel: "Burn cancelled.",
    sceneBossLog: "The Maw inhales the sea — SWALLOW THE LIGHT lands next turn. Block, or end it now.",
    notOil: "Not enough oil for {name} (needs {cost}).",
    readyLog: "<b>{name}</b> ready — tap an enemy to strike",
    readyDmg: " (about <b>{dmg}</b> damage).",
    statusBlock: "◆ {n} Block", statusRadiance: "▲ {n} Radiance",
    statusWard: "● Ward {n}", statusStorm: "◆ Storm {n}",
    statusDim: "▼ Dim {n}", statusGlowmarked: "◆ Glow-marked {n}",
    statusStr: "▲ +{n} STR", statusBrine: "● Brine {n}",
    statusGlowmark: "◆ Glow-mark {n}", statusBlockOnly: "◆ {n}",
    intentNext: "Next move: {label}", intentDebuff: "debuff", intentCharging: "CHARGING",
    intentStr: "+{n} STR",
    floaterLight: "◆ +{n} LIGHT",
    chooseRoom: "Choose a glowing room to begin the climb.",
    eliteDefeated: "Elite Defeated",
    rewardGold: "You pocket <b style=\"color:var(--gold)\">◉ {gold} gold shells</b>.",
    rewardRelic: "<br>Relic claimed: <b>{icon} {name}</b> — {text}",
    rewardDeck: "<br>Your deck holds <b>{n} cards</b>. Draft one more, or skip to stay lean.",
    chooseCard: "Choose a card for your deck",
    skipReward: "Skip — keep the deck lean",
    cardAdded: "{name} added to your deck ({n} cards).",
    climbOn: "Climb on", returnMap: "Return to the tower map.",
    restTitle: "Air Pocket",
    restText: "A trapped bubble of sweet air. Your lamp steadies. <b>HP {hp}/{maxHp}</b> · deck of {n}.",
    restHeal: "Rest — heal {n} HP", restHealSub: "Breathe deep. The dark waits politely.",
    healedToast: "Healed to {hp}/{maxHp} HP.",
    tinker: "Tinker — upgrade a card",
    tinkerSub: "Polish a lens, sharpen a hook. Upgraded cards gain a +.",
    chooseUpgrade: "Choose a card to upgrade", upgradedToast: "{name} upgraded!",
    skipRest: "Skip the rest",
    shopTitle: "The Tide-Merchant",
    shopText: "“Shells for wonders, Keeper. No refunds below the waterline.” <b style=\"color:var(--gold)\">◉ {gold}</b> in your purse.",
    sold: "SOLD", notGold: "Not enough gold shells.",
    boughtToast: "{name} bought! Deck: {n} cards.",
    relicOffer: "Relic: {name} — ◉ {price}",
    removal: "Card removal — ◉ 75",
    removalSub: "The merchant eats one card from your deck. A lean deck draws its best cards.",
    chooseRemove: "Choose a card to remove forever",
    removedToast: "{name} removed. Deck: {n} cards.",
    tea: "Hot kelp tea — heal 14 HP, ◉ 40",
    teaSub: "Tastes like the sea. Works like a charm.",
    leaveMerchant: "Leave the merchant",
    treasureTitle: "Drowned Strongbox",
    treasureText: "Barnacles, a rusted lock, and inside — something that still remembers the sun.",
    takeRelic: "Take the relic: {name}", claimedToast: "{name} claimed!",
    takeGold: "Take 90 gold shells instead", takeGoldSub: "Heavy, spendable, unmagical.",
    mysteryTitle: "A Strange Glow",
    mysteryText: "A shrine of fused glass hums under the water. Offerings of teeth ring its base.",
    pray: "Pray at the shrine", praySub: "Heal 12 HP. The glass hums a lullaby.",
    shrineToast: "The shrine soothes you: {hp}/{maxHp} HP.",
    smash: "Smash the shrine open",
    smashSub: "60% a rare card falls out. 40% it bites back for 9 HP.",
    smashWin: "A card was sealed inside: {name}!",
    smashLose: "Glass teeth! You lose 9 HP.",
    walkAway: "Walk away", walkSub: "Some glows are bait. You know about bait.",
    srcPearlHeart: "Pearl Heart", srcRest: "Rest", srcTea: "Kelp tea", srcShrine: "The shrine",
    endWinTitle: "The Lamp Is Lit", endLoseTitle: "The Lamp Goes Out…",
    endWinText: "The Maw sinks, and for the first time in a hundred years light spills across the waves. Ships will find their way home tonight, Keeper.",
    endLoseText: "The dark closes over the tower stairs. But every Keeper leaves the lamp a little brighter than they found it. Descend again.",
    statBattles: "Battles won: {n}", statElites: "Elites felled: {n}",
    statDeck: "Deck: {n} cards", statDrafted: "Drafted: {n}",
    statGold: "◉ Gold earned: {n}", statRelics: "Relics: {n}",
    newRun: "New Run",
    deckTitle: "Your Deck — {n} cards",
    deckSummary: "{a} attacks · {s} skills · {p} powers",
    clickChoose: " · tap a card to choose it",
    helpTitle: "How to Keep the Light",
    helpHtml: `<div class="help-text">
    <p>You are the <b>Keeper</b> climbing a drowned lighthouse. Reach Ascent 9/9
    and defeat <b>The Maw That Swallowed the Moon</b> to relight the lamp.</p>
    <ul>
      <li><b>Oil:</b> 3 per turn (the glowing orb). Cards cost 0-3 oil. Unspent oil is lost.</li>
      <li><b>Lantern Light (0-10):</b> light cards (Lamp Strike, Ember Toss, Signal Flare,
        Lamp Oil) kindle the lantern. At <b>LIT (4-7)</b> your attacks deal +1, at
        <b>BLAZING (8-10)</b> +2 — including the light card itself. Light decays by 2 at the
        end of your turn; in <b>DIM (0-3)</b> your first Skill each turn gains +3 Block,
        and the dark closes in around the arena.</li>
      <li><b>Hand:</b> draw 5 cards a turn; leftovers are discarded. Empty draw pile? The discard shuffles back in.</li>
      <li><b>Light Window:</b> the lantern lights your hand from the left — DIM 1 card, LIT 3,
        BLAZING all. Lit cards play true; cards in the <b>Dark</b> mutate: Attacks deal half
        damage but apply 2 Brine, Skills gain +3 Block and dim the light by 1, Powers cost
        1 less and dim it by 2. Playing a card shifts the hand left; new draws enter at the
        right. <b>Dial Lamp</b> (once a turn, free) rotates the leftmost card to the right end.</li>
      <li><b>Burn:</b> once per battle, burn a hand card in the lamp — it leaves your deck
        forever, and you gain 1 Oil, +2 Light and draw 1. Not allowed at 5 or fewer cards.</li>
      <li><b>Intents:</b> the badge over each enemy is its next move — crossed swords attack
        damage, shield block, arrow buff, spiral debuff, warning triangle a charged
        mega-hit next turn. Block what you cannot kill.</li>
      <li><b>Statuses:</b> Block absorbs damage and expires each turn. Glow-mark = +50% damage taken.
        Dim = -25% damage dealt. Brine = poison that ticks down. Radiance = +damage on your attacks.</li>
      <li><b>Deckbuilding:</b> after each battle draft 1 of 3 cards (or skip). Elites and treasure
        grant relics. Rest to heal or upgrade. The merchant sells cards, relics and card removal.</li>
      <li><b>Combos to hunt:</b> kindle to BLAZING then Twin Wick / Riptide, Brine + Brine Needle,
        Block + Mirror Shield, Prism Lens + Twin Wick, Lamp Oil + Supernova.</li>
      <li><b>Keys:</b> 1-9 play a card, arrow keys aim, Enter confirm, Space end turn, D deck, M map, H help, Esc close.</li>
    </ul></div>`,
    rotateHint: "Turn your phone sideways for the full tower view — or keep playing here.",
    rotateDismiss: "Play anyway",
    // battle log lines
    continueRun: "Continue — Ascent {floor}/9 · HP {hp}/{maxHp}",
    abandonRun: "Abandon saved run",
    savedToast: "Run saved.",
    deepLabel: "DEEP DIVE",
    deepNone: "Surface",
    deepLocked: "Clear Deep {n} to unlock",
    deepDesc0: "The drowned tower, as it was.",
    deepDesc1: "Deep 1 — enemies +15% HP.",
    deepDesc2: "Deep 2 — enemies deal +12% damage; one extra Elite.",
    deepDesc3: "Deep 3 — battles start at 3 Lantern Light.",
    deepDesc4: "Deep 4 — shop +20% prices, rest heals 22%, burning costs 3 HP.",
    deepDesc5: "Deep 5 — Boss +25% HP and 15 Block at half health; you start at 56 HP.",
    deepChip: "Deep {n}",
    unlockToast: "Relic unlocked: {name}!",
    tutSkip: "Skip tutorial",
    tutStep1: "① The two cards on the right sit in the <b>Dark</b> — dark Attacks deal <b>half damage</b> but apply Brine. The lantern lights your hand from the left.",
    tutStep2: "② Play from the <b>left</b>: the hand shifts left and dark cards <b>cross into the Light</b>. Guard the 5-damage nibble, strike at full strength.",
    tutStep3: "③ Now both strikes are <b>lit</b> — finish it at full damage. That is the Light Window.",
    tutDialHint: "New: <b>Dial Lamp</b> (R) — rotate the leftmost card to the dark end, once per turn, free.",
    tutBurnHint: "New: <b>Burn Card</b> (B) — once per battle, destroy a hand card forever for +1 Oil, +2 Light, draw 1.",
    crossPreview: "will cross the light boundary",
    intentJunk: "junk",
    logCrossBlock: "Charred Wick: a card crosses into the light, +3 Block.",
    logCrossEye: "Moon-Eater's Eye",
    logWatch: "Keeper's Watch ticks — draw 2.",
    logCompass: "Reverse Compass: {name} costs 1 less this turn.",
    logBurnDeep: "The deep takes its toll: burning costs 3 HP.",
    logSunkenOil: "Sunken Oil Flask",
    logLightTheft: "Light Theft — the Fallen Keeper steals your flame. Light {light}.",
    logLightDrain: "The blow crushes your light (-{n}). Light {light}.",
    logJunk: "Dark fog seals your deck — Drowned Junk added to your discard pile.",
    logFallenPhase: "The Fallen Keeper snuffs your lamp out — Lantern Light 0!",
    logWard: "Salt Ward +{n} Block",
    logStormZap: "Storm Lantern zaps",
    logShuffle: "Discard pile shuffled into the deck.",
    logHitEnemy: "{source} hits {name} for {dealt}{blocked}.",
    logBlocked: " ({n} blocked)",
    logDeathSink: "{name} sinks into the dark!",
    logHitKeeper: "{source} hits you for {dealt}{blocked}.",
    logHeal: "{source} heals {n} HP.",
    logPlay: "You play <b>{name}</b>.",
    logLightRise: "Lantern Light rises to <b>{light}</b> ({tier}{attacks}).",
    logLightAttacks: ", attacks +{n}",
    logDimShelter: "DIM shelter: first Skill +3 Block.",
    logDarkAttack: "Dark face: {name} strikes crooked — half damage, +2 Brine.",
    logDarkBrine: "Dark brine coats {name} (+2).",
    logDarkSkill: "Dark face: {name} thickens the gloom — +3 Block, Light -1.",
    logDarkPower: "Dark face: {name} feeds on the dark — Light falls to {light}.",
    logDial: "You dial the lamp — the leftmost card drifts to the dark end.",
    logBurn: "You burn <b>{name}</b> in the lamp: +1 Oil, +2 Light, draw 1. Deck now {n} cards.",
    logMirror: "Mirror Shield: +{n} Block.",
    logReflected: "Reflected light",
    logLifesteal: "Leviathan Bite",
    logBrineGain: "{name} gains {n} Brine.",
    logGlowmarked: "{name} is Glow-marked.",
    logDimmed: "{name} is Dimmed.",
    logBrineAll: "Brine coats every enemy (+{n}).",
    logBlockGain: "+{n} Block.",
    logOilGain: "+{n} Oil.",
    logRadiance: "Radiance +{n}: attacks hit harder.",
    logWardGain: "Salt Ward: +{n} Block each turn.",
    logStormGain: "Storm Lantern crackles ({n}/turn).",
    logEternal: "Eternal Flame: +1 Oil every turn.",
    logVictory: "Victory! The lamp burns brighter.",
    logDefeat: "The light gutters… and goes out.",
    logLightGutter: "The light gutters to <b>{light}</b> ({tier}).",
    logBrineTick: "Brine eats {name} for {n}.",
    logDissolve: "{name} dissolves!",
    logVenom: "Venom clings to your coat!",
    logEnemyBlock: "{name} gains {n} Block.",
    logEnemyBuff: "{name}: {label} (+{n} Strength).",
    logEnemyDebuff: "{name}: {label}. You are {status}.",
    wordDimmed: "Dimmed", wordGlowmarked: "Glow-marked",
    logEnemyHeal: "{name} heals {n}.",
    logEnemyCharge: "{name} {label} Brace yourself!",
    logBossPhase: "The Maw shudders — its second hunger wakes! Light -4, statuses halved.",
    logPowerGain: "{name} takes hold.",
    logThorns: "Thorns bite back.",
    logDiscardRandom: "You discard {name}.",
    logSalvage: "You salvage {name}.",
  },
  zh: {
    docTitle: "沉灯塔 Lanternfall — 溺光守塔人",
    subtitle: "溺光守塔人",
    hudHealth: "生命", hudGold: "金贝壳", hudAscent: "攀登层数",
    hudSeedTitle: "本局种子", hudRelics: "遗物",
    ascent: "攀登 {floor}/9", floodedDoor: "水淹之门", seed: "种子 {seed}",
    deck: "牌组", map: "地图", sound: "声音", muted: "已静音", help: "? 帮助", close: "关闭",
    langTitle: "切换语言 / Switch language",
    tagline: "灯塔在一百年前沉入海底。它的灯仍在洋底燃烧——而黑暗中的一切，都想把它熄灭。",
    howto: "你是守塔人。逐间攀登这座溺亡之塔：击退盘踞在楼梯间的怪物，每场战斗后构筑新卡，在气穴中休整，与潮汐商人交易，最终击败<b>噬月巨口</b>，重新点亮塔灯。",
    ruleOil: "◆ 每回合 3 点灯油", ruleDraw: "◆ 抽 5 张牌",
    ruleKindle: "◆ 光窗：光域原效，暗域畸变", ruleIntents: "◆ 看清敌人意图",
    begin: "开始下潜攀登",
    keysLine: "鼠标 / 触控：点一张牌，再点目标 &nbsp;·&nbsp; 按键：<kbd>1</kbd>–<kbd>9</kbd> 出牌，<kbd>←</kbd><kbd>→</kbd> 瞄准，<kbd>空格</kbd> 结束回合，<kbd>D</kbd> 牌组，<kbd>M</kbd> 地图",
    mapTitle: "溺亡之塔",
    mapNote: "— 选择一间发光的房间；噬月巨口在塔顶等候",
    battle: "战斗", eliteBattle: "精英战斗", bossBanner: "首领 — 灯室",
    victory: "胜利", defeat: "败北", turnMove: "第 {turn} 回合 · 你的行动",
    lightLabel: "灯火",
    lightTitle: "灯火：光系卡牌可点燃它，每回合衰减 2 点。燃明（4-7）攻击 +1，炽辉（8-10）攻击 +2；微光时每回合第一张技能牌额外获得 3 点格挡。",
    lightAttacks: "攻击 +{n}", lightKindle: "打出光系牌点燃灯火",
    tierDIM: "微光", tierLIT: "燃明", tierBLAZING: "炽辉",
    keeper: "守塔人", draw: "抽牌", discard: "弃牌", oil: "灯油",
    drawPile: "抽牌堆", discardPile: "弃牌堆",
    oilTitle: "灯油——打出卡牌时消耗，每回合补满",
    endTurn: "结束回合", oilCost: "灯油消耗",
    lightTag: "◆ 灯火 +{n}", exhaustTag: "消耗",
    typeAttack: "攻击", typeSkill: "技能", typePower: "能力",
    rarityStarter: "初始", rarityCommon: "普通", rarityUncommon: "精良", rarityRare: "稀有",
    bossHint: "噬月巨口盘绕着塔灯。当它吸气时，把一切都格挡下来。光域打原效，暗域发畸变，打牌左移。",
    battleHint: "光域打原效，暗域发畸变，打牌左移。提灯从左照亮手牌——微光亮 1 张，燃明亮 3 张，炽辉全亮。",
    windowHint: "光域打原效，暗域发畸变，打牌左移。",
    zoneLit: "光域", zoneDark: "暗域", zoneAllLit: "手牌全亮",
    darkTagAttack: "半伤·+2盐蚀",
    darkTagSkill: "+3甲·灯-1",
    darkTagPower: "费-1·灯-2",
    dialLamp: "拨灯", dialLampSub: "最左牌→最右 · 每回合1次",
    dialUsed: "本回合已拨过灯", dialNeedCards: "至少 2 张手牌才能拨灯。",
    burnCard: "焚牌", burnCardSub: "每战1次 · +1油 +2灯火 抽1",
    burnPick: "焚牌中：点一张手牌将其永久烧毁（+1 油，+2 灯火，抽 1）。再点焚牌或 Esc 取消。",
    burnUsed: "本场战斗已焚过牌。",
    burnTooFew: "牌组太薄，不能焚牌（总牌 ≤5）。",
    burnCancel: "已取消焚牌。",
    sceneBossLog: "噬月巨口正在吞吸海水——「吞噬光明」下回合落下。格挡，或者现在就终结它。",
    notOil: "灯油不足，无法打出{name}（需要 {cost} 点）。",
    readyLog: "<b>{name}</b> 已就绪——点一个敌人发动攻击",
    readyDmg: "（约造成 <b>{dmg}</b> 点伤害）。",
    statusBlock: "◆ {n} 格挡", statusRadiance: "▲ {n} 辉光",
    statusWard: "● 结界 {n}", statusStorm: "◆ 风暴 {n}",
    statusDim: "▼ 黯淡 {n}", statusGlowmarked: "◆ 光印 {n}",
    statusStr: "▲ +{n} 力量", statusBrine: "● 盐蚀 {n}",
    statusGlowmark: "◆ 光印 {n}", statusBlockOnly: "◆ {n}",
    intentNext: "下一步：{label}", intentDebuff: "减益", intentCharging: "蓄力中",
    intentStr: "+{n} 力量",
    floaterLight: "◆ 灯火 +{n}",
    chooseRoom: "选择一间发光的房间，开始攀登。",
    eliteDefeated: "精英已击败",
    rewardGold: "你收起 <b style=\"color:var(--gold)\">◉ {gold} 枚金贝壳</b>。",
    rewardRelic: "<br>获得遗物：<b>{icon} {name}</b> — {text}",
    rewardDeck: "<br>你的牌组现有 <b>{n} 张牌</b>。再构筑一张，或跳过以保持精简。",
    chooseCard: "选择一张牌加入牌组",
    skipReward: "跳过 — 保持牌组精简",
    cardAdded: "{name} 已加入牌组（共 {n} 张）。",
    climbOn: "继续攀登", returnMap: "返回塔楼地图。",
    restTitle: "气穴",
    restText: "一团被困住的清甜空气。你的灯稳定下来。<b>生命 {hp}/{maxHp}</b> · 牌组 {n} 张。",
    restHeal: "休息 — 恢复 {n} 点生命", restHealSub: "深呼吸。黑暗礼貌地等待着。",
    healedToast: "生命恢复至 {hp}/{maxHp}。",
    tinker: "修整 — 升级一张牌",
    tinkerSub: "擦亮透镜，磨利钩子。升级后的牌会带上 +。",
    chooseUpgrade: "选择一张牌升级", upgradedToast: "{name} 已升级！",
    skipRest: "跳过休息",
    shopTitle: "潮汐商人",
    shopText: "“贝壳换奇珍，守塔人。水线之下，概不退款。”你的钱袋里有 <b style=\"color:var(--gold)\">◉ {gold}</b>。",
    sold: "已售出", notGold: "金贝壳不足。",
    boughtToast: "已买下{name}！牌组共 {n} 张。",
    relicOffer: "遗物：{name} — ◉ {price}",
    removal: "移除卡牌 — ◉ 75",
    removalSub: "商人会吃掉你牌组里的一张牌。精简的牌组更容易抽到好牌。",
    chooseRemove: "选择一张牌永久移除",
    removedToast: "{name} 已移除。牌组共 {n} 张。",
    tea: "热海带茶 — 恢复 14 点生命，◉ 40",
    teaSub: "尝起来像海。效果像魔法。",
    leaveMerchant: "离开商人",
    treasureTitle: "溺亡的保险箱",
    treasureText: "藤壶、生锈的锁，里面——有什么东西还记得太阳。",
    takeRelic: "拿走遗物：{name}", claimedToast: "已获得{name}！",
    takeGold: "改拿 90 枚金贝壳", takeGoldSub: "沉甸甸的，能花，但没有魔法。",
    mysteryTitle: "奇异的微光",
    mysteryText: "一座熔融玻璃的神龛在水下嗡鸣。它的基座环绕着牙齿的供品。",
    pray: "在神龛前祈祷", praySub: "恢复 12 点生命。玻璃哼着摇篮曲。",
    shrineToast: "神龛抚慰了你：生命 {hp}/{maxHp}。",
    smash: "砸开神龛",
    smashSub: "60% 掉出一张稀有牌。40% 它反咬你 9 点生命。",
    smashWin: "里面封着一张牌：{name}！",
    smashLose: "玻璃利齿！你损失 9 点生命。",
    walkAway: "转身离开", walkSub: "有些微光是诱饵。你懂诱饵的。",
    srcPearlHeart: "珍珠之心", srcRest: "休息", srcTea: "海带茶", srcShrine: "神龛",
    endWinTitle: "塔灯已亮", endLoseTitle: "塔灯熄灭了……",
    endWinText: "噬月巨口沉了下去，一百年来第一次，光洒满海面。今晚，船只将找到回家的路，守塔人。",
    endLoseText: "黑暗合拢在塔楼的阶梯之上。但每一位守塔人离开时，灯都比来时更亮一点。再下潜一次吧。",
    statBattles: "获胜战斗：{n}", statElites: "击败精英：{n}",
    statDeck: "牌组：{n} 张", statDrafted: "构筑卡牌：{n}",
    statGold: "◉ 获得金贝壳：{n}", statRelics: "遗物：{n}",
    newRun: "新的一局",
    deckTitle: "你的牌组 — {n} 张",
    deckSummary: "{a} 张攻击 · {s} 张技能 · {p} 张能力",
    clickChoose: " · 点一张牌选择它",
    helpTitle: "如何守住光明",
    helpHtml: `<div class="help-text">
    <p>你是攀登溺亡灯塔的<b>守塔人</b>。抵达攀登 9/9，击败<b>噬月巨口</b>，重新点亮塔灯。</p>
    <ul>
      <li><b>灯油：</b>每回合 3 点（发光的圆球）。卡牌消耗 0-3 点灯油，未用完的灯油会消失。</li>
      <li><b>灯火（0-10）：</b>光系牌（提灯挥击、投掷余烬、信号焰火、精炼灯油）可点燃灯笼。
        <b>燃明（4-7）</b>时攻击 +1，<b>炽辉（8-10）</b>时 +2——包括光系牌本身。
        灯火在回合结束时衰减 2 点；<b>微光（0-3）</b>时每回合第一张技能牌额外获得 3 点格挡，
        黑暗也会向竞技场合拢。</li>
      <li><b>手牌：</b>每回合抽 5 张，剩余的弃掉。抽牌堆空了？弃牌堆会洗回去。</li>
      <li><b>光窗：</b>提灯从左照亮手牌——微光亮 1 张，燃明亮 3 张，炽辉全亮。
        光域打原效，<b>暗域</b>发畸变：攻击直伤减半但施 2 盐蚀，技能 +3 格挡且灯火 -1，
        能力费用 -1 且灯火 -2。打牌后手牌左移补位，新抽牌进最右。
        <b>拨灯</b>（每回合 1 次，免费）把最左手牌轮转到最右。</li>
      <li><b>焚牌：</b>每场战斗 1 次，把一张手牌投入灯中焚毁——永久移出牌组，
        并获得 1 油、+2 灯火、抽 1 张。总牌 ≤5 时禁止焚牌。</li>
      <li><b>意图：</b>每个敌人头顶的徽章是它的下一步——交叉剑是攻击伤害，盾牌是格挡，
        箭头是增益，螺旋是减益，警告三角是下回合的蓄力重击。杀不掉的，就格挡。</li>
      <li><b>状态：</b>格挡吸收伤害且每回合消失。光印 = 受到的伤害 +50%。
        黯淡 = 造成的伤害 -25%。盐蚀 = 逐回合递减的毒。辉光 = 你的攻击额外造成伤害。</li>
      <li><b>构筑：</b>每场战斗后从 3 张牌中选 1 张（或跳过）。精英与宝藏给予遗物。
        休息可治疗或升级。商人出售卡牌、遗物和移除卡牌服务。</li>
      <li><b>值得追的连招：</b>点燃至炽辉后打出双灯芯 / 离岸裂潮，盐蚀 + 盐蚀锐针，
        格挡 + 镜面光盾，折光棱镜 + 双灯芯，精炼灯油 + 超新星。</li>
      <li><b>按键：</b>1-9 出牌，方向键瞄准，回车确认，空格结束回合，D 牌组，M 地图，H 帮助，Esc 关闭。</li>
    </ul></div>`,
    rotateHint: "把手机横过来，看完整的塔楼——或者就这样继续玩。",
    rotateDismiss: "就这样玩",
    continueRun: "继续游戏 — 攀登 {floor}/9 · 生命 {hp}/{maxHp}",
    abandonRun: "放弃存档",
    savedToast: "已自动存档。",
    deepLabel: "深潜难度",
    deepNone: "水面",
    deepLocked: "通关深潜 {n} 解锁",
    deepDesc0: "溺亡之塔，一如往昔。",
    deepDesc1: "深潜 1 — 敌人生命 +15%。",
    deepDesc2: "深潜 2 — 敌人伤害 +12%；多一位精英。",
    deepDesc3: "深潜 3 — 战斗以 3 点灯火开局。",
    deepDesc4: "深潜 4 — 商店价格 +20%，休息恢复 22%，焚牌自损 3 点生命。",
    deepDesc5: "深潜 5 — 首领生命 +25%，半血获得 15 格挡；你以 56 点生命开局。",
    deepChip: "深潜 {n}",
    unlockToast: "遗物已解锁：{name}！",
    tutSkip: "跳过教学",
    tutStep1: "① 最右两张牌在<b>暗域</b>——暗面攻击<b>直伤减半</b>，但施加盐蚀。提灯从左照亮你的手牌。",
    tutStep2: "② 从<b>左侧</b>出牌：手牌左移，暗域牌会<b>跨界进入光域</b>。挡住 5 点啃咬，再以全额伤害反击。",
    tutStep3: "③ 现在两张挥击都在<b>光域</b>——以全额伤害收尾。这就是光窗。",
    tutDialHint: "新机制：<b>拨灯</b>（R）——把最左手牌轮转到暗端，每回合 1 次，免费。",
    tutBurnHint: "新机制：<b>焚牌</b>（B）——每场战斗 1 次，永久烧毁一张手牌，+1 油、+2 灯火、抽 1。",
    crossPreview: "将跨越光界",
    intentJunk: "废牌",
    logCrossBlock: "焦黑灯芯：一张牌跨入光域，+3 格挡。",
    logCrossEye: "噬月之瞳",
    logWatch: "守塔怀表滴答作响——抽 2 张牌。",
    logCompass: "逆光罗盘：{name} 本回合费用 -1。",
    logBurnDeep: "深海索取代价：焚牌自损 3 点生命。",
    logSunkenOil: "沉船油壶",
    logLightTheft: "窃光——堕落守塔人偷走了你的火焰。灯火 {light}。",
    logLightDrain: "重击压暗了你的灯火（-{n}）。灯火 {light}。",
    logJunk: "暗雾封窗——溺亡废牌被塞进你的弃牌堆。",
    logFallenPhase: "堕落守塔人熄灭了你的提灯——灯火归零！",
    logWard: "盐晶结界 +{n} 格挡",
    logStormZap: "风暴提灯电击",
    logShuffle: "弃牌堆已洗回牌组。",
    logHitEnemy: "{source}击中{name}，造成 {dealt} 点伤害{blocked}。",
    logBlocked: "（{n} 点被格挡）",
    logDeathSink: "{name}沉入黑暗！",
    logHitKeeper: "{source}击中你，造成 {dealt} 点伤害{blocked}。",
    logHeal: "{source}恢复了 {n} 点生命。",
    logPlay: "你打出了<b>{name}</b>。",
    logLightRise: "灯火升至 <b>{light}</b>（{tier}{attacks}）。",
    logLightAttacks: "，攻击 +{n}",
    logDimShelter: "微光庇护：第一张技能牌 +3 格挡。",
    logDarkAttack: "暗面畸变：{name} 斜刺而出——直伤减半，施 2 盐蚀。",
    logDarkBrine: "暗面盐蚀沾上{name}（+2）。",
    logDarkSkill: "暗面畸变：{name} 凝厚幽暗——+3 格挡，灯火 -1。",
    logDarkPower: "暗面畸变：{name} 以暗为食——灯火降至 {light}。",
    logDial: "你拨动提灯——最左的牌漂向暗端。",
    logBurn: "你将<b>{name}</b>投入灯中焚毁：+1 油，+2 灯火，抽 1。牌组剩 {n} 张。",
    logMirror: "镜面光盾：+{n} 格挡。",
    logReflected: "反射之光",
    logLifesteal: "利维坦之噬",
    logBrineGain: "{name}获得 {n} 层盐蚀。",
    logGlowmarked: "{name}被光印了。",
    logDimmed: "{name}陷入黯淡。",
    logBrineAll: "盐蚀覆盖了所有敌人（+{n}）。",
    logBlockGain: "+{n} 格挡。",
    logOilGain: "+{n} 灯油。",
    logRadiance: "辉光 +{n}：攻击更痛了。",
    logWardGain: "盐晶结界：每回合 +{n} 格挡。",
    logStormGain: "风暴提灯噼啪作响（每回合 {n}）。",
    logEternal: "永燃灯焰：每回合 +1 灯油。",
    logVictory: "胜利！塔灯燃得更亮了。",
    logDefeat: "灯火摇曳……然后熄灭了。",
    logLightGutter: "灯火降至 <b>{light}</b>（{tier}）。",
    logBrineTick: "盐蚀侵蚀{name}，造成 {n} 点伤害。",
    logDissolve: "{name}溶解了！",
    logVenom: "毒液沾上了你的外套！",
    logEnemyBlock: "{name}获得 {n} 点格挡。",
    logEnemyBuff: "{name}：{label}（+{n} 力量）。",
    logEnemyDebuff: "{name}：{label}。你陷入了{status}。",
    wordDimmed: "黯淡", wordGlowmarked: "光印",
    logEnemyHeal: "{name}恢复了 {n} 点生命。",
    logEnemyCharge: "{name}{label}做好准备！",
    logBossPhase: "噬月巨口震颤——它的第二重饥饿苏醒了！灯火 -4，负面状态减半。",
    logPowerGain: "{name}已生效。",
    logThorns: "荆棘反刺。",
    logDiscardRandom: "你弃掉了{name}。",
    logSalvage: "你打捞回了{name}。",
  },
};

/* ------------------------------------------------------- cards & relics */
// Chinese card names keep the deep-sea lantern imagery; descriptions mirror
// the English numbers exactly. `plus` is the upgraded (+) description.
export const CARD_ZH = {
  lampStrike: { name: "提灯挥击", text: "造成 <b>7</b> 点伤害。", plus: "造成 <b>9</b> 点伤害。" },
  tideGuard: { name: "潮汐守御", text: "获得 <b>6</b> 点格挡。", plus: "获得 <b>8</b> 点格挡。" },
  flare: { name: "信号焰火", text: "造成 <b>4</b> 点伤害。施加 <b>1</b> 层光印（受伤 +50%）。",
    plus: "造成 <b>6</b> 点伤害。施加 <b>2</b> 层光印。" },
  harpoon: { name: "锈蚀鱼叉", text: "造成 <b>8</b> 点伤害。", plus: "造成 <b>11</b> 点伤害。" },
  doubleTap: { name: "双灯芯", text: "造成 <b>4</b> 点伤害两次。", plus: "造成 <b>5</b> 点伤害两次。" },
  brineSplash: { name: "盐蚀飞溅", text: "造成 <b>3</b> 点伤害。施加 <b>3</b> 层盐蚀（毒）。",
    plus: "造成 <b>3</b> 点伤害。施加 <b>5</b> 层盐蚀。" },
  barnacleShell: { name: "藤壶甲壳", text: "获得 <b>8</b> 点格挡。", plus: "获得 <b>11</b> 点格挡。" },
  oilSlick: { name: "浮油覆潮", text: "施加 <b>2</b> 层黯淡（造成伤害 -25%）。获得 <b>4</b> 点格挡。",
    plus: "施加 <b>3</b> 层黯淡。获得 <b>6</b> 点格挡。" },
  deepBreath: { name: "深潜换气", text: "抽 <b>2</b> 张牌。消耗。", plus: "抽 <b>3</b> 张牌。消耗。" },
  emberToss: { name: "投掷余烬", text: "造成 <b>4</b> 点伤害。", plus: "造成 <b>6</b> 点伤害。" },
  anchorDrop: { name: "重锚坠击", text: "造成 <b>14</b> 点伤害。", plus: "造成 <b>18</b> 点伤害。" },
  kelpWrap: { name: "巨藻缠缚", text: "获得 <b>6</b> 点格挡。恢复 <b>2</b> 点生命。",
    plus: "获得 <b>8</b> 点格挡。恢复 <b>4</b> 点生命。" },
  prismLens: { name: "折光棱镜", text: "<b>能力：</b>你的攻击造成 <b>+1</b> 点伤害。",
    plus: "<b>能力：</b>你的攻击造成 <b>+2</b> 点伤害。" },
  saltWard: { name: "盐晶结界", text: "<b>能力：</b>每回合开始时获得 <b>3</b> 点格挡。",
    plus: "<b>能力：</b>每回合获得 <b>5</b> 点格挡。" },
  riptide: { name: "离岸裂潮", text: "对<b>所有</b>敌人造成 <b>5</b> 点伤害。",
    plus: "对<b>所有</b>敌人造成 <b>8</b> 点伤害。" },
  pressureWave: { name: "水压震波", text: "对<b>所有</b>敌人造成 <b>9</b> 点伤害。对所有敌人施加 <b>1</b> 层黯淡。",
    plus: "对<b>所有</b>敌人造成 <b>12</b> 点伤害。对所有敌人施加 <b>1</b> 层黯淡。" },
  brineNeedle: { name: "盐蚀锐针", text: "造成 <b>5</b> 点伤害。若目标已有盐蚀，额外造成 <b>5</b> 点。",
    plus: "造成 <b>7</b> 点伤害。若目标已有盐蚀，额外造成 <b>7</b> 点。" },
  mirrorShield: { name: "镜面光盾", text: "使你的格挡翻倍，然后造成等量的伤害。",
    plus: "获得 <b>4</b> 点格挡，并额外获得等同于你当前格挡的格挡，然后造成等量的伤害。" },
  secondWind: { name: "重振之息", text: "获得 <b>1</b> 点灯油。抽 <b>1</b> 张牌。",
    plus: "获得 <b>1</b> 点灯油。抽 <b>2</b> 张牌。" },
  lampOil: { name: "精炼灯油", text: "获得 <b>1</b> 点灯油。消耗。", plus: "获得 <b>2</b> 点灯油。消耗。" },
  gaffHook: { name: "倒刺渔钩", text: "造成 <b>7</b> 点伤害。抽 <b>1</b> 张牌。",
    plus: "造成 <b>10</b> 点伤害。抽 <b>1</b> 张牌。" },
  fogBank: { name: "海雾迷障", text: "获得 <b>13</b> 点格挡。抽 <b>1</b> 张牌。",
    plus: "获得 <b>17</b> 点格挡。抽 <b>1</b> 张牌。" },
  venomTide: { name: "剧毒暗潮", text: "对<b>所有</b>敌人施加 <b>6</b> 层盐蚀。",
    plus: "对<b>所有</b>敌人施加 <b>9</b> 层盐蚀。" },
  supernova: { name: "超新星", text: "对<b>所有</b>敌人造成 <b>22</b> 点伤害。消耗。",
    plus: "对<b>所有</b>敌人造成 <b>30</b> 点伤害。消耗。" },
  leviathanBite: { name: "利维坦之噬", text: "造成 <b>16</b> 点伤害。恢复造成伤害的一半生命。",
    plus: "造成 <b>21</b> 点伤害。恢复未被格挡伤害的一半生命。" },
  eternalFlame: { name: "永燃灯焰", text: "<b>能力：</b>每回合额外获得 <b>1</b> 点灯油。",
    plus: "<b>能力：</b>每回合额外获得 <b>1</b> 点灯油。" },
  stormLantern: { name: "风暴提灯", text: "<b>能力：</b>回合开始时，对一个随机敌人造成 <b>4</b> 点伤害。",
    plus: "<b>能力：</b>回合开始时，电击一个随机敌人，造成 <b>7</b> 点伤害。" },
  tidecaller: { name: "唤潮者", text: "抽 <b>3</b> 张牌。获得 <b>5</b> 点格挡。",
    plus: "抽 <b>4</b> 张牌。获得 <b>7</b> 点格挡。" },
  executioner: { name: "溺亡丧钟", text: "造成 <b>12</b> 点伤害。对生命低于一半的敌人造成<b>双倍</b>伤害。",
    plus: "造成 <b>16</b> 点伤害。对生命低于一半的敌人造成<b>双倍</b>伤害。" },
  focusBeam: { name: "聚光穿刺", text: "造成 <b>7</b> 点伤害。若处于<b>炽辉</b>，改为造成 <b>11</b> 点。", plus: "造成 <b>9</b> 点伤害。若处于<b>炽辉</b>，改为造成 <b>14</b> 点。" },
  flareRush: { name: "耀斑冲刺", text: "造成 <b>3</b> 点伤害。施加 <b>1</b> 层光印。", plus: "造成 <b>5</b> 点伤害。施加 <b>2</b> 层光印。" },
  overburn: { name: "燃芯过载", text: "失去 <b>3</b> 点生命。获得 <b>1</b> 点辉光。", plus: "失去 <b>2</b> 点生命。获得 <b>1</b> 点辉光。" },
  solarCleave: { name: "炽光横扫", text: "对<b>所有</b>敌人造成 <b>10</b> 点伤害。若处于<b>炽辉</b>，对所有敌人施加 <b>1</b> 层光印。", plus: "对<b>所有</b>敌人造成 <b>13</b> 点伤害。若处于<b>炽辉</b>，对所有敌人施加 <b>1</b> 层光印。" },
  igniteMark: { name: "引燃光印", text: "引爆光印：每层造成 <b>6</b> 点伤害，然后移除光印。灯火 <b>-2</b>。", plus: "引爆光印：每层造成 <b>8</b> 点伤害，然后移除光印。灯火 <b>-2</b>。" },
  refract: { name: "透镜折射", text: "施加 <b>2</b> 层光印。你的下一次攻击造成<b>双倍</b>伤害。消耗。", plus: "施加 <b>3</b> 层光印。抽 <b>1</b> 张牌。你的下一次攻击造成<b>双倍</b>伤害。消耗。" },
  searingHood: { name: "炙热灯罩", text: "<b>能力：</b>每回合第一次进入<b>炽辉</b>时，对<b>所有</b>敌人造成 <b>6</b> 点伤害。", plus: "<b>能力：</b>每回合第一次进入<b>炽辉</b>时，对<b>所有</b>敌人造成 <b>9</b> 点伤害。" },
  coronaFall: { name: "日冕坠落", text: "耗尽所有灯火。每点造成 <b>4</b> 点伤害。施加 <b>1</b> 层光印。", plus: "耗尽所有灯火。每点造成 <b>5</b> 点伤害。施加 <b>1</b> 层光印。" },
  noonBeacon: { name: "永昼圣火", text: "<b>能力：</b>灯火不再衰减。获得 <b>1</b> 点辉光。", plus: "<b>能力：</b>灯火不再衰减。获得 <b>1</b> 点辉光。" },
  snuffWick: { name: "压暗灯芯", text: "灯火 <b>-3</b>。获得 <b>4</b> 点格挡。", plus: "灯火 <b>-3</b>。获得 <b>7</b> 点格挡。" },
  reefBulwark: { name: "暗礁壁垒", text: "获得 <b>6</b> 点格挡。若处于<b>微光</b>，额外获得 <b>4</b> 点。", plus: "获得 <b>8</b> 点格挡。若处于<b>微光</b>，额外获得 <b>6</b> 点。" },
  abyssWait: { name: "沉渊蛰伏", text: "获得 <b>5</b> 点格挡。下回合获得 <b>1</b> 点灯油。灯火 <b>-2</b>。", plus: "获得 <b>8</b> 点格挡。下回合获得 <b>1</b> 点灯油。灯火 <b>-2</b>。" },
  shadowRiposte: { name: "影刃回击", text: "造成等同于你格挡 <b>70%</b> 的伤害（<b>微光</b>时 <b>100%</b>）。", plus: "造成等同于你格挡 <b>90%</b> 的伤害（<b>微光</b>时 <b>120%</b>）。" },
  darkThorns: { name: "黑潮荆棘", text: "获得 <b>4</b> 点格挡和 <b>3</b> 点反刺（本场战斗）。灯火 <b>-2</b>。", plus: "获得 <b>6</b> 点格挡和 <b>4</b> 点反刺（本场战斗）。灯火 <b>-2</b>。" },
  blackout: { name: "熄灯潜行", text: "将灯火降为 <b>0</b>。每点获得 <b>3</b> 点格挡。抽 <b>1</b> 张牌。", plus: "将灯火降为 <b>0</b>。每点获得 <b>4</b> 点格挡。抽 <b>2</b> 张牌。" },
  gloomGaze: { name: "幽暗凝视", text: "造成 <b>5</b> 点伤害。施加 <b>2</b> 层黯淡（<b>微光</b>时 <b>3</b> 层）。", plus: "造成 <b>7</b> 点伤害。施加 <b>3</b> 层黯淡（<b>微光</b>时 <b>4</b> 层）。" },
  trenchEcho: { name: "渊底回响", text: "<b>能力：</b>在<b>微光</b>时获得格挡，对一个随机敌人造成 <b>3</b> 点伤害。", plus: "<b>能力：</b>在<b>微光</b>时获得格挡，对一个随机敌人造成 <b>5</b> 点伤害。" },
  silentDeep: { name: "静默深海", text: "回合之间保留至多 <b>12</b> 点格挡。灯火 <b>-3</b>。消耗。", plus: "回合之间保留至多 <b>18</b> 点格挡。灯火 <b>-3</b>。消耗。" },
  saltDart: { name: "盐晶飞镖", text: "造成 <b>2</b> 点伤害。施加 <b>2</b> 层盐蚀。", plus: "造成 <b>3</b> 点伤害。施加 <b>3</b> 层盐蚀。" },
  undertow: { name: "卤水暗流", text: "对<b>所有</b>敌人施加 <b>3</b> 层盐蚀。获得 <b>3</b> 点格挡。", plus: "对<b>所有</b>敌人施加 <b>4</b> 层盐蚀。获得 <b>5</b> 点格挡。" },
  brinePike: { name: "卤蚀长矛", text: "造成 <b>10</b> 点伤害。施加 <b>4</b> 层盐蚀。若目标已有盐蚀，额外造成 <b>2</b> 点。", plus: "造成 <b>13</b> 点伤害。施加 <b>5</b> 层盐蚀。若目标已有盐蚀，额外造成 <b>4</b> 点。" },
  saltCrust: { name: "盐痂硬化", text: "获得 <b>4</b> 点格挡，所有敌人每有 <b>2</b> 层盐蚀额外 +1（至多 <b>+12</b>）。", plus: "获得 <b>6</b> 点格挡，所有敌人每有 <b>2</b> 层盐蚀额外 +1（至多 <b>+12</b>）。" },
  boilBrine: { name: "沸盐引爆", text: "立即结算盐蚀：敌人受到等同于其盐蚀层数的伤害，然后盐蚀减半。", plus: "立即结算盐蚀：敌人受到等同于其盐蚀层数的伤害，盐蚀不减少。" },
  rotSpread: { name: "溃散暗斑", text: "将目标的盐蚀传染给<b>所有</b>其他敌人。消耗。", plus: "将目标的盐蚀传染给<b>所有</b>其他敌人。抽 <b>1</b> 张牌。消耗。" },
  salineMist: { name: "盐雾弥漫", text: "<b>能力：</b>你的回合开始时，对<b>所有</b>敌人施加 <b>2</b> 层盐蚀。", plus: "<b>能力：</b>你的回合开始时，对<b>所有</b>敌人施加 <b>3</b> 层盐蚀。" },
  saltCrystal: { name: "深盐结晶", text: "使目标的盐蚀翻倍（至多 <b>+12</b>）。消耗。", plus: "使目标的盐蚀翻倍（至多 <b>+18</b>）。消耗。" },
  seaDirge: { name: "枯海葬礼", text: "对<b>所有</b>敌人造成 <b>6</b> 点伤害，然后结算并清除所有盐蚀。消耗。", plus: "对<b>所有</b>敌人造成 <b>9</b> 点伤害，然后结算并清除所有盐蚀。消耗。" },
  driftBottle: { name: "漂流瓶", text: "抽 <b>2</b> 张牌，然后随机弃 <b>1</b> 张。消耗。", plus: "抽 <b>3</b> 张牌，然后随机弃 <b>1</b> 张。消耗。" },
  trimValve: { name: "调整灯阀", text: "若灯火 <b>不超过 5</b>，灯火 +3。否则灯火 -3 并抽 <b>2</b> 张牌。消耗。", plus: "若灯火 <b>不超过 5</b>，灯火 +4。否则灯火 -4 并抽 <b>2</b> 张牌。消耗。" },
  salvage: { name: "沉船打捞", text: "将弃牌堆中费用最高的一张牌放回手牌，本回合费用 <b>-1</b>。消耗。", plus: "将弃牌堆中费用最高的一张牌放回手牌，本回合费用 <b>-1</b>。消耗。" },
  drownedJunk: { name: "溺亡废牌", text: "湿透的残骸。<b>毫无作用</b>。消耗。" },
  tideBalance: { name: "潮汐平衡", text: "若处于<b>燃明</b>：获得 <b>10</b> 点格挡并造成 <b>10</b> 点伤害。否则抽 <b>1</b> 张牌。", plus: "若处于<b>燃明</b>：获得 <b>13</b> 点格挡并造成 <b>13</b> 点伤害。否则抽 <b>1</b> 张牌。" },

};

export const RELIC_ZH = {
  brassKey: { name: "黄铜钥匙", text: "每回合额外获得 1 点灯油。" },
  pearlHeart: { name: "珍珠之心", text: "每场战斗后恢复 4 点生命。" },
  sharkTooth: { name: "鲨鱼之牙", text: "你的攻击造成 +1 点伤害。" },
  tideClock: { name: "潮汐之钟", text: "每回合多抽 1 张牌。" },
  coralArmor: { name: "珊瑚铠甲", text: "每场战斗开始时获得 8 点格挡。" },
  luckyShell: { name: "幸运贝壳", text: "敌人掉落的金贝壳 +50%。" },
  ironLung: { name: "铁肺", text: "生命上限 +14（并恢复 14 点）。" },
  stormGlass: { name: "风暴之镜", text: "每场战斗开始时获得 1 点辉光。" },
  crackedLens: { name: "裂纹镜片", text: "微光时，光窗多照亮 1 张手牌。" },
  brassDial: { name: "黄铜拨片", text: "每回合可拨灯 2 次。" },
  charredWick: { name: "焦黑灯芯", text: "一张牌从暗域跨入光域时，获得 3 点格挡。" },
  abyssPrism: { name: "深海棱晶", text: "暗面攻击额外施加 1 层盐蚀。" },
  keeperWatch: { name: "守塔怀表", text: "每场战斗第一次进入炽辉时，抽 2 张牌。" },
  sunkenOil: { name: "沉船油壶", text: "焚牌时恢复 5 点生命。" },
  reverseCompass: { name: "逆光罗盘", text: "拨灯后，新的最左手牌本回合费用 -1。" },
  phosphorLamp: { name: "磷火提灯", text: "暗面攻击造成全额伤害。战斗以 2 点灯火开局。" },
  nightStove: { name: "守夜炭炉", text: "灯火每回合少衰减 1 点。" },
  moonEye: { name: "噬月之瞳", text: "一张牌从暗域跨入光域时，对生命最低的敌人造成 5 点伤害。" },
};

/* -------------------------------------------------------------- enemies */
export const ENEMY_ZH = {
  guppy: "提灯幼鱼",
  crab: "锈铜蟹",
  jelly: "幽月水母",
  eel: "静电海鳗",
  angler: "伪灯诡影",
  squid: "墨渊乌贼",
  hermit: "寄居骑士",
  siren: "溺亡塞壬",
  maw: "噬月巨口",
  fallenKeeper: "堕落守塔人",
};

/** Enemy move labels, keyed by their English source label. */
export const MOVE_ZH = {
  "Nibble": "啃咬",
  "Double nibble": "双重啃咬",
  "Puffs up": "鼓起身体",
  "Snap claw": "钳击",
  "Shell up": "缩壳防御",
  "Crusher claw": "粉碎巨钳",
  "Numbing sting": "麻痹蜇刺",
  "Tentacle lash": "触须抽打",
  "Venom drift": "毒液漂流",
  "Arc discharge": "电弧放电",
  "Charges up": "蓄电",
  "High voltage": "高压电击",
  "Ambush bite": "伏击撕咬",
  "Hypnotic lure": "催眠诱饵",
  "Snap snap": "连环咬合",
  "Beak strike": "喙击",
  "Ink cloud": "墨云",
  "Blinding ink": "致盲墨汁",
  "Lance charge": "长枪冲锋",
  "Raises shield-shell": "举起盾壳",
  "War hymn": "战争颂歌",
  "Spear flurry": "长矛乱舞",
  "Shattering note": "碎裂音符",
  "Siren song": "塞壬之歌",
  "Choir of teeth": "利齿合唱",
  "Drinks the tide": "饮下潮汐",
  "Moonbite": "噬月之咬",
  "Thousand teeth": "千齿噬咬",
  "The tide rises": "潮汐上涨",
  "Eclipse gaze": "日食凝视",
  "SWALLOW THE LIGHT": "吞噬光明",
  "Inhales the sea…": "正在吞吸海水……",
  "Light-crushing blow": "压暗重击",
  "Dark-fog seal": "暗雾封窗",
  "Lamp-shattering flurry": "碎灯连斩",
  "Drowned lantern swing": "溺灯横扫",
};

/* ----------------------------------------------------------------- rooms */
export const ROOM_ZH = {
  battle: { label: "战斗", blurb: "有什么东西盘踞在这里。" },
  elite: { label: "精英", blurb: "深海的冠军。丰厚的奖励。" },
  rest: { label: "休息", blurb: "一团气穴。治疗或升级一张牌。" },
  shop: { label: "商店", blurb: "潮汐商人以贝壳交易。" },
  treasure: { label: "宝藏", blurb: "一个溺亡的保险箱，无人看守。" },
  mystery: { label: "未知", blurb: "奇异的微光。风险与回报。" },
  boss: { label: "首领", blurb: "噬月巨口。" },
};

/* --------------------------------------------------------- lookup helpers */
export function cardNameZh(id) { return CARD_ZH[id]?.name || null; }
export function cardTextZh(id, upgraded) {
  const entry = CARD_ZH[id];
  if (!entry) return null;
  return upgraded && entry.plus ? entry.plus : entry.text;
}
export function relicNameZh(id) { return RELIC_ZH[id]?.name || null; }
export function relicTextZh(id) { return RELIC_ZH[id]?.text || null; }
export function enemyNameZh(id) { return ENEMY_ZH[id] || null; }
export function moveLabelZh(label) { return MOVE_ZH[label] || null; }
export function roomZh(type) { return ROOM_ZH[type] || null; }
