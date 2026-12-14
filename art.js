// Hand-drawn inline SVG art: deep-sea dark silhouettes + bioluminescence.
// No image files, no emoji — gradients, silhouettes and line icons only,
// so the game plays fully offline.

const DEFS = `<defs>
  <radialGradient id="lampGlow" cx="50%" cy="45%" r="55%">
    <stop offset="0%" stop-color="#fff6d8"/><stop offset="42%" stop-color="#ffc95e"/>
    <stop offset="100%" stop-color="#c96a00"/></radialGradient>
  <radialGradient id="halo" cx="50%" cy="50%" r="50%">
    <stop offset="0%" stop-color="rgba(255,190,80,.85)"/>
    <stop offset="45%" stop-color="rgba(255,160,40,.32)"/>
    <stop offset="100%" stop-color="rgba(255,150,30,0)"/></radialGradient>
  <linearGradient id="cloak" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0%" stop-color="#16283a"/><stop offset="100%" stop-color="#050d18"/></linearGradient>
  <linearGradient id="mawBody" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0%" stop-color="#1c1428"/><stop offset="100%" stop-color="#07040f"/></linearGradient>
</defs>`;

/* ------------------------------------------------------- line icon set */
/* One stroke style for every icon in the game (cards, map, relics, rooms).
   viewBox 0 0 24 24, stroke=currentColor so CSS tints per context. */
const ICON_PATHS = {
  flame: '<path d="M12 3c1 3.2 4.5 5 4.5 9a4.5 4.5 0 1 1-9 0c0-2 1.2-3.4 2.3-4.8.4 1.2 1 2 2 2.6C11.4 7.6 11.5 5.2 12 3Z"/>',
  ember: '<path d="M12 4c.8 2.4 3.4 3.8 3.4 6.8a3.4 3.4 0 1 1-6.8 0c0-1.5.9-2.6 1.8-3.6.3.9.8 1.5 1.5 2C11.6 7.4 11.7 5.7 12 4Z"/><path d="M5 6l.01 0M19 8l.01 0M17 3.5l.01 0M6.5 19.5l.01 0M18.5 18l.01 0" stroke-width="2.6"/>',
  flare: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M18.4 5.6l-2.8 2.8M8.4 15.6l-2.8 2.8"/><circle cx="12" cy="12" r="2.4"/>',
  wave: '<path d="M2.5 9c2.5-2.6 5-2.6 7.5 0s5 2.6 7.5 0 3-2.2 4-1.4M2.5 15c2.5-2.6 5-2.6 7.5 0s5 2.6 7.5 0 3-2.2 4-1.4"/>',
  harpoon: '<path d="M12 21V7M12 3l-3.5 4.5M12 3l3.5 4.5M7 12.5l5-2.5 5 2.5M8.5 21h7"/>',
  wick: '<path d="M9 21v-8h6v8M7 21h10M12 10c-1.6-1.8-1.6-3.6 0-5.6 1.6 2 1.6 3.8 0 5.6Z"/>',
  salt: '<path d="M9 3h6M10 3v3l-1.6 3v11a1.5 1.5 0 0 0 1.5 1.5h4.2A1.5 1.5 0 0 0 15.6 20V9L14 6V3M8.6 14h6.8M10.5 17.5l.01 0M13.5 17.5l.01 0" stroke-width="1.7"/>',
  shell: '<path d="M12 20 4.5 10.5a8.5 8.5 0 0 1 15 0L12 20ZM12 20V6M12 20 7.5 7.5M12 20l4.5-12.5"/>',
  barrel: '<path d="M6 4h12M6 20h12M6 4v16M18 4v16M5 9.5h14M5 14.5h14"/><path d="M12 11.2c.7 1 .7 1.9 0 2.8-.7-.9-.7-1.8 0-2.8Z"/>',
  bubble: '<circle cx="10" cy="13" r="6.5"/><circle cx="17.5" cy="6.5" r="3.2"/><path d="M7.5 10.5a3.4 3.4 0 0 1 2-2.2"/>',
  anchor: '<circle cx="12" cy="5" r="2.2"/><path d="M12 7.2V21M5 12H2.8a9.2 9.2 0 0 0 18.4 0H19M5 12l-1.6-2.6M5 12l2.8-.6M19 12l1.6-2.6M19 12l-2.8-.6M8.5 10.5h7"/>',
  kelp: '<path d="M8 21c-2.5-4 2.5-6 0-10S5.5 5 8 3M15 21c-2.5-4 2.5-6 0-10s-2.5-6 0-8"/>',
  prism: '<path d="M12 4 20 19H4L12 4ZM12 4v15M4 19l8-6 8 6" stroke-width="1.6"/>',
  eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="3.2"/>',
  spiral: '<path d="M12 12a1.8 1.8 0 0 1 1.8 1.8A3.6 3.6 0 0 1 10.2 17 5.4 5.4 0 0 1 5 11.4 7.2 7.2 0 0 1 12.4 4.4 9 9 0 0 1 21 13"/>',
  burst: '<path d="M12 2.5 14 9l6.5-2-4.8 4.8 4.8 4.7L14 14.5 12 21l-2-6.5-6.5 2 4.8-4.7L3.5 7 10 9l2-6.5Z"/>',
  needle: '<path d="M4 20C9 15 15 9 19.5 4.5M19.5 4.5a1.9 1.9 0 1 0-2.7 2.7M4 20l2.8-.7L6 16.5 4 20Z"/>',
  mirror: '<ellipse cx="12" cy="10" rx="6.5" ry="7.5"/><path d="M12 17.5V21M8.5 21h7M9.5 7.5 13 11"/>',
  wind: '<path d="M3 8h10a3 3 0 1 0-3-3M2 12.5h14a3 3 0 1 1-3 3M3 17h7"/>',
  flask: '<path d="M10 3h4M11 3v5l-4.6 9.4A2 2 0 0 0 8.2 20.5h7.6a2 2 0 0 0 1.8-3.1L13 8V3M8 15h8"/>',
  hook: '<path d="M14 3v10a5 5 0 0 1-10 0v-1.5M14 3l3 2.5M14 3 11 5.5M4 11.5 2.5 9M4 11.5l2.2-1.8"/>',
  fog: '<path d="M4 8h13M7 12h14M4 16h11M8 20h9"/>',
  skull: '<path d="M6 19v-3.2A7 7 0 1 1 18 15.8V19h-3.4v-2.6h-2.2V19h-2.8v-2.6H7.4V19H6Z"/><circle cx="9" cy="12.5" r="1.5"/><circle cx="15" cy="12.5" r="1.5"/>',
  nova: '<path d="M12 2.8 14.2 9.8 21.5 12 14.2 14.2 12 21.2 9.8 14.2 2.5 12 9.8 9.8 12 2.8Z"/>',
  jaw: '<path d="M3 6c3 8 15 8 18 0l-2.6 6-2.7-3.4L13 13l-2.7-3.6L7.6 12 4.9 9 3 6Z"/>',
  infinity: '<path d="M7.5 16.5a4 4 0 1 1 0-8c3.5 0 5.5 8 9 8a4 4 0 1 0 0-8c-3.5 0-5.5 8-9 8Z"/>',
  storm: '<path d="M7 18a4.5 4.5 0 1 1 .8-8.9A5.5 5.5 0 0 1 18.5 11 4 4 0 0 1 17.5 18H13l-2.2 3.5L12.4 18H7Z"/><path d="M12.5 14.5 10 18h2.2L10.8 21"/>',
  tentacle: '<path d="M12 3a7 7 0 0 1 7 7c0 2.5-1 4-2.2 5.4-.9 1-1 2.4-.4 3.6M12 3a7 7 0 0 0-7 7c0 2.5 1 4 2.2 5.4.9 1 1 2.4.4 3.6M12 10v6a2.6 2.6 0 0 0 5.2 0M8.8 15.5c.8 1 1.9 1.5 3.2 1.5"/><circle cx="9.3" cy="9" r=".6" fill="currentColor"/><circle cx="14.7" cy="9" r=".6" fill="currentColor"/>',
  bell: '<path d="M12 4a6 6 0 0 1 6 6c0 4 1.2 5.6 2.2 7H3.8C4.8 15.6 6 14 6 10a6 6 0 0 1 6-6ZM10 20a2.2 2.2 0 0 0 4 0M12 4V2.8"/>',
  key: '<circle cx="8" cy="15" r="4.5"/><path d="M11.2 11.8 20 3M16.5 6.5l3 3M13.8 9.2l2.4 2.4"/>',
  heart: '<path d="M12 20.5S4 15.5 4 9.8A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 8 2.8c0 5.7-8 10.7-8 10.7Z"/>',
  tooth: '<path d="M7 4.5h10a3 3 0 0 1 3 3c0 2-1 3-1.4 5-.4 2.2-.7 7-2.4 7-1.5 0-1.4-4-4.2-4s-2.7 4-4.2 4c-1.7 0-2-4.8-2.4-7C5 10.5 4 9.5 4 7.5a3 3 0 0 1 3-3Z"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3.2 2"/>',
  coral: '<path d="M12 21v-7M12 14c0-3-4-3.4-4-7M12 11c0-3.4 4.5-3.6 4.5-7.5M8 7V4.5M16.5 3.5V6M12 14c-2.6 0-5.5 1.2-5.5 4M12 14c2.6 0 5.5 1.2 5.5 4"/>',
  lung: '<path d="M11 4v6M13 4v6M11 10c-3-1.6-6.5.4-6.8 4L4 17.5A2 2 0 0 0 6 20h3a2 2 0 0 0 2-2v-8ZM13 10c3-1.6 6.5.4 6.8 4l.2 3.5a2 2 0 0 1-2 2.5h-3a2 2 0 0 1-2-2v-8Z"/>',
  orb: '<circle cx="12" cy="12" r="8"/><path d="M6.5 8.5a8 8 0 0 1 8-3M15.5 18.5a8 8 0 0 1-7 1.8"/><circle cx="12" cy="12" r="1.6"/>',
  swords: '<path d="M4.5 4.5 15 15M4.5 4.5l3.2.4L7.3 7.7M19.5 4.5 9 15M19.5 4.5l-3.2.4.4 2.8M14 14l5.5 5.5M10 14l-5.5 5.5M16.8 13.2l2.4 2.4M7.2 13.2l-2.4 2.4"/>',
  shield: '<path d="M12 3 19 5.5v6c0 4.6-3 7.8-7 9.5-4-1.7-7-4.9-7-9.5v-6L12 3Z"/><path d="M12 7v9"/>',
  lantern: '<path d="M9.5 3.5h5M12 3.5v2M8 8.5h8l-1 9.5H9L8 8.5ZM8 8.5c1.5-2 6.5-2 8 0M9 18h6M10.5 21h3M12 11c-.9 1.1-.9 2.3 0 3.4.9-1.1.9-2.3 0-3.4Z"/>',
  divingBell: '<path d="M5 20a7 7 0 0 1 14 0M3.5 20h17M12 13V7M9 7h6M12 7a2.4 2.4 0 0 1 2.4-2.4M8.6 20a3.4 3.4 0 0 1 6.8 0"/>',
  chest: '<path d="M4 10.5A8 5.5 0 0 1 20 10.5v1H4v-1ZM4 11.5h16V20H4zM10 11.5h4v4h-4zM12 13.4v.01" stroke-width="1.7"/><path d="M4 15.5h6M14 15.5h6"/>',
  question: '<path d="M9.2 9.2A3 3 0 1 1 12 12.4V15"/><path d="M12 18.6v.01" stroke-width="2.6"/>',
  bossEye: '<path d="M2.5 11S6 4.8 12 4.8 21.5 11 21.5 11 18 17.2 12 17.2 2.5 11 2.5 11Z"/><circle cx="12" cy="11" r="3"/><path d="M7 17.5c-.6 1.8.6 2.6 0 4M12 18v3.2M17 17.5c.6 1.8-.6 2.6 0 4"/>',
  deck: '<rect x="6" y="3.5" width="12" height="17" rx="2"/><path d="M9.5 8h5M9.5 12h5M12 16.2l.01 0" stroke-width="1.7"/>',
  map: '<path d="M8.5 4 3.5 6v14l5-2 7 2 5-2V4l-5 2-7-2ZM8.5 4v14M15.5 6v14"/>',
  sound: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5H4ZM15.5 9a4.4 4.4 0 0 1 0 6M18 6.8a7.6 7.6 0 0 1 0 10.4"/>',
  mute: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5H4ZM15.5 9.5l5 5M20.5 9.5l-5 5"/>',
  trophy: '<path d="M8 4h8v5a4 4 0 0 1-8 0V4ZM8 5H4.5a3.5 3.5 0 0 0 3.7 3.5M16 5h3.5a3.5 3.5 0 0 1-3.7 3.5M12 13v3.5M8.5 20.5h7M10 16.5h4l.6 4H9.4l.6-4Z"/>',
  rest: '<path d="M4 18.5c2.5-1.6 5.5-1.6 8 0s5.5 1.6 8 0M12 15.5V9M8.5 9.5A3.5 3.5 0 0 1 12 6a3.5 3.5 0 0 1 3.5 3.5"/>',
  wrench: '<path d="M14.5 6.5a4.2 4.2 0 0 1 5.6-4L17 5.6l1.6 2.4 3-.6a4.2 4.2 0 0 1-5.4 4.4L8 20.2a2 2 0 0 1-2.8-2.8l8.4-8.3a4.2 4.2 0 0 1 .9-2.6Z"/>',
  ladder: '<path d="M8 3v18M16 3v18M8 7.5h8M8 12h8M8 16.5h8"/>',
  scissors: '<circle cx="6.5" cy="6.5" r="2.8"/><circle cx="6.5" cy="17.5" r="2.8"/><path d="M8.8 8.3 20 19M8.8 15.7 20 5"/>',
  cup: '<path d="M5 9h11v6a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5V9ZM16 10.5h1.8a2.7 2.7 0 0 1 0 5.4H16M8.5 5.5c0-1 .8-1.2.8-2.2M12 5.5c0-1 .8-1.2.8-2.2"/>',
  pray: '<path d="M12 3v18M7 21c0-5 1-9 3-12l2-3 2 3c2 3 3 7 3 12M7 21h10"/>',
  dice: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8.5 8.5l.01 0M15.5 8.5l.01 0M12 12l.01 0M8.5 15.5l.01 0M15.5 15.5l.01 0" stroke-width="2.8"/>',
  walk: '<circle cx="13.5" cy="4.2" r="1.9"/><path d="M13 8.5 10.5 12l2 3.2.8 5M10.5 12 7 14.5M12.5 15.2 9 18l-1.8 3M13 8.5l3 2 3 .8M13 8.5l-3.2 1.6-2 2.6"/>',
  moon: '<path d="M19.5 15.5A8.5 8.5 0 1 1 8.5 4.5a7 7 0 0 0 11 11Z"/>',
  sunrise: '<path d="M5 19a7 7 0 0 1 14 0M2.5 19h19M12 6V3M5.6 8.6 3.8 6.8M18.4 8.6l1.8-1.8M12 11v.01" stroke-width="1.8"/>',
  grave: '<path d="M6 21V9a6 6 0 0 1 12 0v12M3.5 21h17M12 8.5v6M9.5 11h5"/>',
  warn: '<path d="M12 4 21 20H3L12 4ZM12 10v4.5M12 17.4v.01" stroke-width="1.8"/>',
  up: '<path d="M12 20V6M6 11l6-6 6 6"/>',
};

/** Inline line-icon SVG for a key from ICON_PATHS (falls back to a diamond). */
export function iconSvg(key, cls = "icon") {
  const paths = ICON_PATHS[key] || '<path d="M12 3 21 12 12 21 3 12 12 3Z"/>';
  return `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" ` +
    `stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
}

/* ------------------------------------------------------------ the Keeper */
/* Hooded silhouette, face lost in shadow, one warm lantern against the dark. */
function keeperSvg() {
  return `<svg viewBox="0 0 168 210" role="img" aria-label="The Keeper">${DEFS}
    <ellipse cx="84" cy="202" rx="54" ry="8" fill="rgba(0,0,0,.55)"/>
    <circle cx="134" cy="150" r="52" fill="url(#halo)"/>
    <path d="M84 18 Q112 26 114 62 Q128 78 124 118 L132 198 Q84 210 38 198 L46 118 Q42 78 56 62 Q58 26 84 18Z" fill="url(#cloak)"/>
    <path d="M84 18 Q112 26 114 62 Q128 78 124 118" fill="none" stroke="rgba(94,234,212,.55)" stroke-width="2.4"/>
    <path d="M56 62 Q58 26 84 18" fill="none" stroke="rgba(255,190,90,.5)" stroke-width="2.2"/>
    <ellipse cx="85" cy="62" rx="21" ry="25" fill="#02070f"/>
    <path d="M63 58 Q66 34 85 33 Q104 34 107 58 Q96 46 85 46 Q74 46 63 58Z" fill="#0a1a2a"/>
    <circle cx="78" cy="63" r="2.3" fill="#ffd9a0"/><circle cx="93" cy="63" r="2.3" fill="#ffd9a0"/>
    <path d="M58 196 L64 104 Q85 94 106 104 L112 196 Q85 203 58 196Z" fill="#081726" opacity=".85"/>
    <path d="M64 104 Q85 94 106 104" fill="none" stroke="rgba(255,190,90,.35)" stroke-width="2"/>
    <rect x="60" y="146" width="50" height="7" rx="3" fill="#1c1408"/>
    <rect x="79" y="145" width="11" height="9" rx="1.5" fill="none" stroke="#c9973f" stroke-width="1.8"/>
    <path d="M104 112 Q128 118 132 136" stroke="#0d2036" stroke-width="12" fill="none" stroke-linecap="round"/>
    <path d="M104 112 Q128 118 132 136" stroke="rgba(255,190,90,.45)" stroke-width="2" fill="none"/>
    <path d="M64 112 Q48 134 50 158" stroke="#0d2036" stroke-width="12" fill="none" stroke-linecap="round"/>
    <g>
      <path d="M126 134 Q134 122 142 134" stroke="#2a1c08" stroke-width="3.4" fill="none"/>
      <rect x="119" y="134" width="30" height="40" rx="7" fill="url(#lampGlow)" stroke="#241806" stroke-width="3.4"/>
      <path d="M134 143c-3.4 4-3.4 8 0 11.4 3.4-3.4 3.4-7.4 0-11.4Z" fill="#fff8dc"/>
      <path d="M119 146h30M119 162h30M134 134v40" stroke="#241806" stroke-width="2.2"/>
    </g>
    <path d="M66 198h13v8H62zM90 198h13l4 8H90z" fill="#030a13"/>
  </svg>`;
}

/* ------------------------------------------------------------- creatures */
/* Dark silhouettes lit only by their own bioluminescence: glowing eyes,
   photophore spots, lure-light. No faces, no blush, no smiles. */
const SPOTS = (pts, color) => pts.map(([x, y, r]) =>
  `<circle cx="${x}" cy="${y}" r="${r * 2.6}" fill="${color}" opacity=".18"/>` +
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}"/>`).join("");

const CREATURES = {
  guppy: `<ellipse cx="80" cy="160" rx="46" ry="7" fill="rgba(0,0,0,.5)"/>
    <path d="M26 94 Q68 42 120 82 Q132 92 120 104 Q68 144 26 94Z" fill="#0a1a28"/>
    <path d="M28 94 L4 64 Q0 94 6 122Z" fill="#071320"/>
    <path d="M64 56 Q84 30 106 50 Q84 60 64 56Z" fill="#071320"/>
    <path d="M26 94 Q68 42 120 82" fill="none" stroke="rgba(94,234,212,.5)" stroke-width="2.2"/>
    <path d="M56 66 Q48 94 56 122 M76 58 Q68 94 76 128" stroke="rgba(94,234,212,.28)" stroke-width="3" fill="none"/>
    <circle cx="100" cy="87" r="6" fill="rgba(255,214,120,.25)"/><circle cx="100" cy="87" r="2.8" fill="#ffd678"/>
    <path d="M114 102 Q106 108 97 103" stroke="#020a12" stroke-width="3.4" fill="none" stroke-linecap="round"/>
    ${SPOTS([[44, 84, 2], [62, 100, 2.4], [84, 76, 1.8], [70, 116, 1.7]], "#5eead4")}
    <path d="M98 64 Q106 40 124 36" stroke="#0d2436" stroke-width="3.4" fill="none"/>
    <circle cx="128" cy="36" r="17" fill="url(#halo)"/><circle cx="128" cy="36" r="6.5" fill="url(#lampGlow)"/>`,
  crab: `<ellipse cx="80" cy="162" rx="58" ry="8" fill="rgba(0,0,0,.5)"/>
    <path d="M34 128 L12 150 M44 138 L28 160 M126 128 L148 150 M116 138 L132 160" stroke="#0a1826" stroke-width="9" stroke-linecap="round"/>
    <ellipse cx="80" cy="110" rx="54" ry="39" fill="#0c1d2e"/>
    <path d="M28 100 Q80 66 132 100" fill="none" stroke="rgba(251,146,60,.55)" stroke-width="2.4"/>
    <path d="M42 122 Q80 104 118 122 M52 136 Q80 124 108 136" stroke="rgba(94,234,212,.22)" stroke-width="3" fill="none"/>
    <circle cx="32" cy="64" r="25" fill="#0c1d2e"/><path d="M32 64 L12 40 Q38 36 47 56Z" fill="#10263c"/>
    <circle cx="128" cy="64" r="25" fill="#0c1d2e"/><path d="M128 64 L148 40 Q122 36 113 56Z" fill="#10263c"/>
    <path d="M32 64 L12 40 M128 64 L148 40" stroke="rgba(251,146,60,.5)" stroke-width="2.2"/>
    <path d="M66 76 V54 M94 76 V54" stroke="#0a1826" stroke-width="6" stroke-linecap="round"/>
    <circle cx="66" cy="48" r="7" fill="rgba(255,120,80,.22)"/><circle cx="94" cy="48" r="7" fill="rgba(255,120,80,.22)"/>
    <circle cx="66" cy="48" r="3" fill="#ff9a66"/><circle cx="94" cy="48" r="3" fill="#ff9a66"/>
    <path d="M62 118 Q80 128 98 118" stroke="#020a12" stroke-width="4" fill="none" stroke-linecap="round"/>
    ${SPOTS([[52, 96, 2], [108, 96, 2], [80, 88, 1.7]], "#fb923c")}`,
  jelly: `<ellipse cx="80" cy="166" rx="42" ry="6" fill="rgba(0,0,0,.45)"/>
    <path d="M32 94 Q32 30 80 30 Q128 30 128 94 Q105 78 92 96 Q80 78 68 96 Q55 78 32 94Z" fill="#101a30" opacity=".96"/>
    <path d="M32 94 Q32 30 80 30 Q128 30 128 94" fill="none" stroke="rgba(165,180,252,.65)" stroke-width="2.4"/>
    <path d="M50 84 Q54 46 80 42 Q106 46 110 84 Q95 64 80 78 Q65 64 50 84Z" fill="#182544"/>
    <path d="M48 96 Q40 128 50 154 M68 100 Q63 134 70 160 M90 100 Q97 134 90 160 M110 96 Q120 128 110 154"
      stroke="#1d2c4e" stroke-width="6" fill="none" stroke-linecap="round"/>
    <path d="M48 96 Q40 128 50 154 M110 96 Q120 128 110 154" stroke="rgba(129,140,248,.5)" stroke-width="1.8" fill="none"/>
    <circle cx="66" cy="70" r="5.5" fill="rgba(165,180,252,.25)"/><circle cx="94" cy="70" r="5.5" fill="rgba(165,180,252,.25)"/>
    <circle cx="66" cy="70" r="2.4" fill="#c7d2fe"/><circle cx="94" cy="70" r="2.4" fill="#c7d2fe"/>
    ${SPOTS([[80, 52, 2.4], [56, 62, 1.7], [104, 62, 1.7], [68, 128, 1.6], [92, 138, 1.6]], "#a5b4fc")}`,
  eel: `<ellipse cx="80" cy="164" rx="54" ry="7" fill="rgba(0,0,0,.5)"/>
    <path d="M16 140 Q46 96 28 68 Q58 110 92 92 Q130 74 118 38" stroke="#081826" stroke-width="28" fill="none" stroke-linecap="round"/>
    <path d="M16 140 Q46 96 28 68 Q58 110 92 92 Q130 74 118 38" stroke="rgba(45,212,191,.35)" stroke-width="3" fill="none" stroke-linecap="round"/>
    <circle cx="119" cy="36" r="20" fill="#0a1e30"/>
    <circle cx="126" cy="32" r="6" fill="rgba(94,234,212,.25)"/><circle cx="126" cy="32" r="2.7" fill="#5eead4"/>
    <path d="M132 47 Q123 54 113 48" stroke="#020a12" stroke-width="3.4" fill="none" stroke-linecap="round"/>
    <path d="M124 45 l-2 6 M130 43 l-1 6" stroke="#cfe8e2" stroke-width="2"/>
    ${SPOTS([[34, 96, 2.2], [58, 104, 2], [84, 92, 2.2], [104, 72, 1.8]], "#2dd4bf")}
    <path d="M50 58 l-8 14 h9 l-7 13 M96 120 l-8 14 h9 l-7 13" stroke="#fbbf24" stroke-width="3.4" fill="none" stroke-linejoin="round" opacity=".9"/>`,
  angler: `<ellipse cx="80" cy="164" rx="56" ry="8" fill="rgba(0,0,0,.55)"/>
    <path d="M20 106 Q28 50 84 48 Q138 50 142 104 Q138 146 82 148 Q26 146 20 106Z" fill="#0a1626"/>
    <path d="M22 106 L2 82 Q-2 108 4 132Z" fill="#060f1c"/>
    <path d="M20 106 Q28 50 84 48 Q138 50 142 104" fill="none" stroke="rgba(125,211,252,.4)" stroke-width="2.2"/>
    <path d="M50 132 Q82 148 116 128 L108 108 Q82 120 58 108Z" fill="#030910"/>
    <path d="M60 114 l5 14 l6-13 l6 14 l6-13 l6 14 l6-13" stroke="#d7e6ea" stroke-width="3.6" fill="none" stroke-linejoin="round"/>
    <circle cx="106" cy="84" r="8" fill="rgba(255,230,140,.2)"/><circle cx="106" cy="84" r="3.2" fill="#ffe68c"/>
    <path d="M84 50 Q92 22 122 16" stroke="#0d2436" stroke-width="4" fill="none"/>
    <circle cx="128" cy="16" r="20" fill="url(#halo)"/><circle cx="128" cy="16" r="8" fill="url(#lampGlow)"/>
    ${SPOTS([[44, 80, 1.9], [60, 66, 1.6], [44, 104, 1.6]], "#7dd3fc")}`,
  squid: `<ellipse cx="80" cy="168" rx="44" ry="6" fill="rgba(0,0,0,.5)"/>
    <path d="M80 12 Q118 40 114 94 Q110 124 80 124 Q50 124 46 94 Q42 40 80 12Z" fill="#120e26"/>
    <path d="M80 12 Q118 40 114 94" fill="none" stroke="rgba(192,132,252,.55)" stroke-width="2.4"/>
    <path d="M54 120 Q45 148 56 164 M72 126 Q67 152 76 166 M90 126 Q95 152 86 166 M106 120 Q115 148 104 164"
      stroke="#0d0a1e" stroke-width="8" fill="none" stroke-linecap="round"/>
    <path d="M54 120 Q45 148 56 164 M106 120 Q115 148 104 164" stroke="rgba(192,132,252,.45)" stroke-width="1.8" fill="none"/>
    <circle cx="63" cy="89" r="7" fill="rgba(216,180,254,.22)"/><circle cx="97" cy="89" r="7" fill="rgba(216,180,254,.22)"/>
    <circle cx="63" cy="89" r="3" fill="#e9d5ff"/><circle cx="97" cy="89" r="3" fill="#e9d5ff"/>
    <path d="M71 108 Q80 113 89 108" stroke="#05030f" stroke-width="3.6" fill="none" stroke-linecap="round"/>
    ${SPOTS([[58, 50, 2.2], [97, 38, 1.8], [105, 66, 1.9], [80, 30, 1.6], [52, 76, 1.5]], "#c084fc")}`,
  hermit: `<ellipse cx="80" cy="166" rx="58" ry="8" fill="rgba(0,0,0,.55)"/>
    <path d="M28 142 Q16 72 74 50 Q130 32 140 88 Q146 130 104 144 Q62 156 42 130 Q28 108 52 90 Q74 76 90 95 Q100 110 84 122"
      fill="#141021" stroke="#2b2140" stroke-width="4"/>
    <path d="M28 142 Q16 72 74 50 Q130 32 140 88" fill="none" stroke="rgba(251,191,36,.4)" stroke-width="2.2"/>
    <path d="M42 130 Q28 108 52 90 M104 144 Q62 156 42 130" fill="none" stroke="#241a38" stroke-width="4"/>
    <circle cx="119" cy="124" r="18" fill="#0c1626"/>
    <path d="M127 110 L154 50" stroke="#9fb6c4" stroke-width="5" stroke-linecap="round"/>
    <path d="M154 50 l4-17 l8 15z" fill="#e8f2f5"/>
    <circle cx="113" cy="118" r="5" fill="rgba(255,120,80,.25)"/><circle cx="113" cy="118" r="2.4" fill="#ff9a66"/>
    <path d="M50 150 l-13 14 M84 154 l-4 14 M118 148 l11 14" stroke="#0a1424" stroke-width="8" stroke-linecap="round"/>
    <path d="M94 58 l6-21 l8 17 l10-15 l4 23z" fill="none" stroke="#c9973f" stroke-width="2.6" stroke-linejoin="round"/>
    ${SPOTS([[62, 76, 1.9], [96, 64, 1.7], [52, 116, 1.6]], "#fbbf24")}`,
  siren: `<ellipse cx="80" cy="168" rx="46" ry="7" fill="rgba(0,0,0,.5)"/>
    <path d="M58 118 Q42 152 66 168 Q57 148 76 140 Q93 150 84 168 Q112 150 98 116 Q80 104 58 118Z" fill="#071a24"/>
    <path d="M58 118 Q42 152 66 168 M98 116 Q112 150 84 168" fill="none" stroke="rgba(45,212,191,.5)" stroke-width="2.2"/>
    <path d="M60 70 Q80 58 100 70 L96 122 Q80 130 64 122Z" fill="#0b1c2c"/>
    <path d="M50 80 Q42 28 80 24 Q118 28 110 80 Q114 118 98 132 Q105 84 92 60 Q80 50 68 60 Q55 84 62 132 Q46 118 50 80Z" fill="#050f1c"/>
    <path d="M50 80 Q42 28 80 24 Q118 28 110 80" fill="none" stroke="rgba(125,211,252,.5)" stroke-width="2.2"/>
    <ellipse cx="80" cy="74" rx="15" ry="19" fill="#02070f"/>
    <circle cx="74" cy="72" r="2.2" fill="#a5f3fc"/><circle cx="86" cy="72" r="2.2" fill="#a5f3fc"/>
    <ellipse cx="80" cy="87" rx="5" ry="7.5" fill="#0f0a14"/>
    <path d="M75 82.5 l2.5 4.5 l2.5-4.5 l2.5 4.5 l2.5-4.5" stroke="#cfe0e6" stroke-width="2" fill="none"/>
    <path d="M62 98 Q36 106 32 130 M98 98 Q124 106 128 130" stroke="#0b1c2c" stroke-width="10" fill="none" stroke-linecap="round"/>
    <circle cx="80" cy="42" r="13" fill="url(#halo)"/><circle cx="80" cy="42" r="4.5" fill="url(#lampGlow)"/>
    ${SPOTS([[64, 132, 1.8], [94, 138, 1.8], [80, 150, 1.6]], "#2dd4bf")}`,
  glassPuffer: `<ellipse cx="80" cy="162" rx="42" ry="7" fill="rgba(0,0,0,.5)"/>
    <circle cx="80" cy="96" r="52" fill="rgba(165,243,252,.14)" stroke="rgba(165,243,252,.65)" stroke-width="2.4"/>
    <path d="M38 78 Q80 52 122 78 M34 108 Q80 132 126 108 M80 44v104" fill="none" stroke="rgba(165,243,252,.4)" stroke-width="1.8"/>
    <path d="M52 58 l-8-16 M80 46 V28 M108 58 l8-16 M40 92 H22 M120 92h18" stroke="#a5f3fc" stroke-width="3" stroke-linecap="round"/>
    <circle cx="64" cy="90" r="4" fill="#cffafe"/><circle cx="96" cy="90" r="4" fill="#cffafe"/>
    <ellipse cx="80" cy="112" rx="9" ry="6" fill="#082f3a"/>
    ${SPOTS([[56,70,1.8],[104,124,1.8],[80,140,1.6]], "#a5f3fc")}`,
  lampThief: `<ellipse cx="80" cy="162" rx="44" ry="7" fill="rgba(0,0,0,.5)"/>
    <path d="M22 96 Q58 58 104 74 Q138 86 146 96 Q138 108 104 120 Q58 136 22 96Z" fill="#0a1a26"/>
    <path d="M22 96 Q58 58 104 74" fill="none" stroke="rgba(251,191,36,.55)" stroke-width="2.4"/>
    <path d="M26 96 6 76 Q12 96 6 118Z" fill="#071522"/>
    <path d="M66 72 Q78 48 98 56 Q84 66 84 78Z" fill="#0d2436"/>
    <circle cx="122" cy="92" r="4" fill="#fde68a"/>
    <path d="M132 104 Q144 104 148 98" stroke="#fbbf24" stroke-width="2.4" fill="none"/>
    <circle cx="146" cy="122" r="17" fill="url(#halo)"/><circle cx="146" cy="122" r="6" fill="url(#lampGlow)"/>
    <path d="M140 110 Q146 102 152 110" stroke="#c9973f" stroke-width="2.4" fill="none"/>
    ${SPOTS([[58,92,1.8],[82,108,1.6],[44,108,1.5]], "#fbbf24")}`,
  maw: `<ellipse cx="100" cy="198" rx="80" ry="10" fill="rgba(0,0,0,.6)"/>
    <path d="M100 14 Q170 28 178 104 Q182 174 100 186 Q18 174 22 104 Q30 28 100 14Z" fill="url(#mawBody)"/>
    <path d="M22 104 Q30 28 100 14 Q170 28 178 104" fill="none" stroke="rgba(192,132,252,.45)" stroke-width="2.6"/>
    <circle cx="61" cy="65" r="14" fill="rgba(255,230,140,.18)"/><circle cx="139" cy="65" r="14" fill="rgba(255,230,140,.18)"/>
    <circle cx="61" cy="65" r="5.4" fill="#ffe68c"/><circle cx="139" cy="65" r="5.4" fill="#ffe68c"/>
    <path d="M42 46 Q61 35 80 46 M120 46 Q139 35 158 46" stroke="#030208" stroke-width="6" fill="none" stroke-linecap="round"/>
    <path d="M100 14 Q107 -8 134 -10" stroke="#1c1428" stroke-width="5" fill="none"/>
    <circle cx="142" cy="-2" r="24" fill="url(#halo)"/><circle cx="142" cy="-2" r="11" fill="#f4ecd2"/>
    <circle cx="138" cy="-5" r="2.8" fill="#cbbfa0"/><circle cx="147" cy="2" r="2.2" fill="#cbbfa0"/>
    <path d="M28 122 Q2 134 10 160 M172 122 Q198 134 190 160" stroke="#120b20" stroke-width="13" fill="none" stroke-linecap="round"/>
    ${SPOTS([[44, 84, 2.2], [156, 84, 2.2], [100, 36, 2], [66, 170, 1.9], [134, 170, 1.9]], "#c084fc")}`,
  fallenKeeper: `<ellipse cx="100" cy="202" rx="62" ry="9" fill="rgba(0,0,0,.6)"/>
    <circle cx="152" cy="150" r="46" fill="url(#halo)" opacity=".35"/>
    <path d="M100 6 Q134 16 136 58 Q152 76 148 120 L158 200 Q100 214 44 200 L52 120 Q48 76 64 58 Q66 16 100 6Z" fill="#0a0d1c"/>
    <path d="M100 6 Q134 16 136 58 Q152 76 148 120" fill="none" stroke="rgba(192,132,252,.6)" stroke-width="2.6"/>
    <path d="M64 58 Q66 16 100 6" fill="none" stroke="rgba(94,234,212,.35)" stroke-width="2.2"/>
    <ellipse cx="101" cy="56" rx="24" ry="29" fill="#01040a"/>
    <path d="M76 52 Q80 24 101 22 Q122 24 126 52 Q114 38 101 38 Q88 38 76 52Z" fill="#12102a"/>
    <circle cx="92" cy="57" r="3" fill="#c084fc"/><circle cx="111" cy="57" r="3" fill="#c084fc"/>
    <path d="M70 198 L78 104 Q101 92 124 104 L132 198 Q101 206 70 198Z" fill="#070a18" opacity=".9"/>
    <path d="M124 112 Q150 118 154 138" stroke="#0d1026" stroke-width="13" fill="none" stroke-linecap="round"/>
    <g opacity=".85"><path d="M146 136 Q154 124 162 136" stroke="#1c1408" stroke-width="3.4" fill="none"/>
      <rect x="139" y="136" width="30" height="40" rx="7" fill="#151022" stroke="#241806" stroke-width="3.4"/>
      <path d="M154 145c-3.4 4-3.4 8 0 11.4 3.4-3.4 3.4-7.4 0-11.4Z" fill="#8b7bb8"/>
      <path d="M141 140l10 12M163 142l-9 14M145 172l8-10" stroke="rgba(192,132,252,.75)" stroke-width="2"/></g>
    ${SPOTS([[66, 92, 2.2], [136, 88, 2], [84, 150, 1.8], [120, 164, 1.9]], "#c084fc")}`,
};

export function creatureSvg(artKey, boss = false) {
  const body = CREATURES[artKey] || CREATURES.guppy;
  const viewBox = boss ? "0 -26 200 236" : "0 0 160 176";
  return `<svg viewBox="${viewBox}" role="img" aria-label="${artKey}">${DEFS}${body}</svg>`;
}

export function keeperArt() {
  return keeperSvg();
}

// Small vector portraits for the three selectable expedition keepers.
export function keeperPortrait(id){
 const set={
  lamplighter:["#e5ba72","#6d452d","M17 76L21 51Q23 32 40 24Q56 29 61 51L67 76Z","M29 43Q39 32 51 43L48 59H33Z","M58 44V56M56 53H68L70 65H54Z"],
  tidehunter:["#80ced0","#295665","M14 76L22 49L25 30L37 35L46 18L58 33L61 51L68 76Z","M28 45L40 37L54 45L50 57H32Z","M59 65L71 32M67 39L73 43M69 33L75 37"],
  bellwright:["#cc9eb8","#523b58","M12 76L20 46L27 42Q25 17 42 17Q59 16 62 41L69 47L73 76Z","M26 42H57L52 59H31Z","M54 68H70M57 67L59 58Q63 54 66 58L67 67M62 70H65"]
 };
 const r=set[id];if(!r)return "";
 const [edge,coat,body,mask,gear]=r;
 return '<svg viewBox="0 0 82 82" aria-hidden="true"><circle cx="41" cy="41" r="36" fill="'+coat+'" fill-opacity=".4" stroke="'+edge+'" stroke-opacity=".6"/><path d="'+body+'" fill="'+coat+'" stroke="'+edge+'" stroke-width="2"/><path d="'+mask+'" fill="#091721" stroke="'+edge+'" stroke-width="1.4"/><path d="M35 48h3m7 0h3" stroke="'+edge+'" stroke-width="2" stroke-linecap="round"/><path d="'+gear+'" fill="none" stroke="'+edge+'" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
}
