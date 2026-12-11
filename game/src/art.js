// Lanternfall art: every visual is hand-drawn SVG generated here — the
// night-market street, the lantern keeper, the storm spirits, and a
// little emblem for each card. No image files, no network, all vector.

const LANTERN_COLORS = ["#ff5a4e", "#ffb52e", "#ff8ac2", "#39d6c0", "#ffd76a", "#ff7a3c"];

function lantern(x, y, r, color, sway = 0) {
  return `<g transform="translate(${x} ${y}) rotate(${sway})">
    <line x1="0" y1="${-r * 2.1}" x2="0" y2="${-r * 0.95}" stroke="#2a1a08" stroke-width="2"/>
    <ellipse cx="0" cy="0" rx="${r}" ry="${r * 0.92}" fill="${color}" class="glow"/>
    <ellipse cx="0" cy="0" rx="${r * 0.55}" ry="${r * 0.92}" fill="none" stroke="rgba(90,20,0,.45)" stroke-width="2"/>
    <ellipse cx="0" cy="0" rx="${r * 0.22}" ry="${r * 0.92}" fill="rgba(255,240,190,.75)"/>
    <rect x="${-r * 0.42}" y="${-r * 1.08}" width="${r * 0.84}" height="${r * 0.24}" rx="2" fill="#7a3c08"/>
    <rect x="${-r * 0.42}" y="${r * 0.86}" width="${r * 0.84}" height="${r * 0.24}" rx="2" fill="#7a3c08"/>
    <path d="M0 ${r * 1.1} q3 ${r * 0.7} 0 ${r * 1.25}" stroke="#ffd76a" stroke-width="3" fill="none"/>
  </g>`;
}

function lanternString(y, sag, count, seedOff) {
  let out = `<path d="M-20 ${y} Q 640 ${y + sag * 2} 1300 ${y}" stroke="rgba(20,10,30,.8)" stroke-width="2.5" fill="none"/>`;
  for (let i = 0; i < count; i++) {
    const t = (i + 0.5) / count;
    const x = -20 + t * 1320;
    const yy = y + sag * 2 * 2 * t * (1 - t) + 26;
    const color = LANTERN_COLORS[(i + seedOff) % LANTERN_COLORS.length];
    out += lantern(x, yy, 17 + ((i * 7 + seedOff) % 3) * 3, color, (i % 3 - 1) * 4);
  }
  return out;
}

function stall(x, w, roof, body, sign) {
  return `<g transform="translate(${x} 0)">
    <rect x="0" y="468" width="${w}" height="118" fill="${body}"/>
    <path d="M-14 470 L${w / 2} 404 L${w + 14} 470 Z" fill="${roof}"/>
    <path d="M-14 470 L${w / 2} 404 L${w + 14} 470 L${w - 6} 470 L${w / 2} 420 L6 470 Z" fill="rgba(255,220,150,.28)"/>
    <rect x="10" y="492" width="${w - 20}" height="12" fill="rgba(255,214,120,.85)"/>
    ${[0.18, 0.4, 0.62, 0.84].map((f) =>
      `<circle cx="${w * f}" cy="528" r="13" fill="#ffd76a" class="glow" opacity=".9"/>`).join("")}
    <rect x="${w / 2 - 30}" y="430" width="60" height="30" rx="5" fill="#fff3d6" stroke="#7a3c08" stroke-width="2"/>
    <text x="${w / 2}" y="453" text-anchor="middle" font-size="19" font-weight="900" fill="#a8320f">${sign}</text>
    <rect x="-4" y="580" width="${w + 8}" height="14" fill="#241233"/>
  </g>`;
}

// The full street backdrop behind every screen: moon, tiled rooftops,
// three swaying lantern strings, food stalls, and a wet stone lane.
export function streetScene() {
  const stars = Array.from({ length: 70 }, (_, i) => {
    const x = (i * 173) % 1280, y = (i * 97) % 300, r = 1 + (i % 3) * 0.7;
    return `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff7e6" opacity="${0.35 + (i % 5) * 0.13}"/>`;
  }).join("");
  const roofs = [0, 210, 430, 660, 880, 1090].map((x, i) => `
    <g transform="translate(${x} ${318 + (i % 2) * 26})">
      <path d="M-30 60 Q110 -34 250 60 L226 60 Q110 -8 -6 60 Z" fill="#1d1140"/>
      <rect x="14" y="58" width="192" height="120" fill="#241547"/>
      ${[0, 1, 2].map((k) => `<rect x="${36 + k * 58}" y="86" width="30" height="40" rx="3"
        fill="${k === i % 3 ? "#ffd76a" : "#3a2a66"}" opacity="${k === i % 3 ? 0.95 : 0.8}"/>`).join("")}
    </g>`).join("");
  return `<svg viewBox="0 0 1280 720" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    ${stars}
    <circle cx="1128" cy="104" r="52" fill="#fff3cf" class="glow"/>
    <circle cx="1106" cy="90" r="46" fill="#2a1660" opacity=".28"/>
    ${roofs}
    ${lanternString(64, 46, 11, 0)}
    ${lanternString(148, 38, 13, 2)}
    ${stall(28, 196, "#a8320f", "#4a2438", "麺")}
    ${stall(1052, 196, "#14555a", "#2c2447", "茶")}
    <rect x="0" y="592" width="1280" height="128" fill="#1a0f33"/>
    ${Array.from({ length: 9 }, (_, i) =>
      `<ellipse cx="${90 + i * 140}" cy="${626 + (i % 3) * 26}" rx="86" ry="13" fill="rgba(255,183,77,${0.10 + (i % 3) * 0.05})"/>`).join("")}
    ${Array.from({ length: 26 }, (_, i) =>
      `<line x1="${(i * 211) % 1280}" y1="${(i * 61) % 240}" x2="${(i * 211) % 1280 - 9}" y2="${(i * 61) % 240 + 30}"
        stroke="rgba(170,220,255,.34)" stroke-width="2"/>`).join("")}
  </svg>`;
}

// The keeper: conical hat, teal coat, a pole strung with three lit
// lanterns — the market's last line of defence against the storm.
export function keeperArt(size = 190) {
  return `<svg width="${size}" height="${size * 1.18}" viewBox="0 0 200 236" aria-label="Lantern Keeper">
    <ellipse cx="100" cy="226" rx="62" ry="9" fill="rgba(0,0,0,.45)"/>
    <path d="M64 224 L78 128 L122 128 L138 224 Z" fill="#14555a"/>
    <path d="M64 224 L78 128 L100 128 L96 224 Z" fill="#1b6e73"/>
    <rect x="72" y="158" width="58" height="13" rx="4" fill="#a8320f"/>
    <circle cx="101" cy="164" r="7" fill="#ffd76a"/>
    <path d="M80 134 Q44 158 40 196 L58 202 Q66 172 88 156 Z" fill="#14555a"/>
    <path d="M122 134 Q158 116 172 84 L188 92 Q172 134 134 154 Z" fill="#1b6e73"/>
    <circle cx="100" cy="102" r="27" fill="#f2c79b"/>
    <path d="M34 92 Q100 30 166 92 Q100 70 34 92 Z" fill="#d9a441"/>
    <path d="M34 92 Q100 30 166 92" fill="none" stroke="#8a5f14" stroke-width="4"/>
    <circle cx="91" cy="104" r="3.4" fill="#2a1a08"/><circle cx="110" cy="104" r="3.4" fill="#2a1a08"/>
    <path d="M92 117 Q100 122 109 117" stroke="#8a4a2a" stroke-width="3" fill="none" stroke-linecap="round"/>
    <circle cx="80" cy="113" r="5" fill="#ff9a8a" opacity=".75"/><circle cx="121" cy="113" r="5" fill="#ff9a8a" opacity=".75"/>
    <line x1="182" y1="222" x2="182" y2="30" stroke="#5e3a12" stroke-width="6" stroke-linecap="round"/>
    <line x1="182" y1="34" x2="128" y2="52" stroke="#5e3a12" stroke-width="5" stroke-linecap="round"/>
    ${lantern(182, 66, 21, "#ff5a4e")}
    ${lantern(146, 84, 16, "#ffb52e", -5)}
    ${lantern(120, 66, 13, "#39d6c0", 5)}
  </svg>`;
}

// Storm spirits: a churning cloud body, glowing eyes, a lightning fang
// and rain streaks. Each kind recolors and reshapes the same family so
// the whole bestiary reads as one storm with many moods.
const SPIRITS = {
  imp:     { body:"#5b7fa6", dark:"#33506e", eye:"#ffe28a", scale:0.82, horn:false },
  gust:    { body:"#7fb8c9", dark:"#43707f", eye:"#ffffff", scale:0.78, horn:false },
  puddle:  { body:"#4a6fa5", dark:"#2c4470", eye:"#ffd76a", scale:0.98, horn:false },
  hail:    { body:"#9fc6e8", dark:"#5b84ad", eye:"#123a5e", scale:1.08, horn:true },
  fog:     { body:"#8d84b8", dark:"#574e85", eye:"#ffb52e", scale:1.02, horn:false },
  thunder: { body:"#4a4a8a", dark:"#2a2a5e", eye:"#ffe94d", scale:1.28, horn:true },
  monsoon: { body:"#37557a", dark:"#1e3350", eye:"#ff8ac2", scale:1.34, horn:true },
  boss:    { body:"#2e2a5e", dark:"#171238", eye:"#ff5a4e", scale:1.62, horn:true },
};
export function foeArt(sprite, size = 190) {
  const s = SPIRITS[sprite] || SPIRITS.imp;
  const w = size * s.scale, h = w * 1.02;
  const rain = Array.from({ length: 7 }, (_, i) =>
    `<line x1="${34 + i * 22}" y1="150" x2="${26 + i * 22}" y2="182" stroke="#a8d8ff" stroke-width="4" stroke-linecap="round" opacity=".8"/>`).join("");
  return `<svg width="${w}" height="${h}" viewBox="0 0 200 204" aria-label="storm spirit">
    <ellipse cx="100" cy="192" rx="66" ry="9" fill="rgba(0,0,0,.45)"/>
    ${rain}
    ${s.horn ? `<path d="M52 44 Q34 8 58 2 Q62 30 74 40 Z" fill="${s.dark}"/>
                <path d="M148 44 Q166 8 142 2 Q138 30 126 40 Z" fill="${s.dark}"/>` : ""}
    <path d="M28 128 Q8 92 44 76 Q44 40 84 44 Q98 16 128 34 Q166 30 168 68 Q196 84 180 118
             Q186 148 148 152 L58 152 Q24 150 28 128 Z" fill="${s.body}"/>
    <path d="M44 140 Q90 118 150 140 Q120 158 76 154 Q48 152 44 140 Z" fill="${s.dark}" opacity=".65"/>
    <circle cx="66" cy="72" r="17" fill="rgba(255,255,255,.35)"/>
    <circle cx="138" cy="60" r="13" fill="rgba(255,255,255,.28)"/>
    <path d="M58 92 L84 84 L80 102 L60 106 Z" fill="#101828"/>
    <path d="M142 92 L116 84 L120 102 L140 106 Z" fill="#101828"/>
    <circle cx="72" cy="95" r="6" fill="${s.eye}" class="glow"/>
    <circle cx="128" cy="95" r="6" fill="${s.eye}" class="glow"/>
    <path d="M78 128 Q100 114 122 128 Q112 144 100 140 Q88 144 78 128 Z" fill="#101828"/>
    <path d="M104 118 L92 140 L103 140 L96 156 L116 132 L105 132 L112 118 Z" fill="#ffe94d" class="glow"/>
    <path d="M30 116 Q4 108 2 86 Q22 88 34 100 Z" fill="${s.dark}"/>
    <path d="M170 116 Q196 108 198 86 Q178 88 166 100 Z" fill="${s.dark}"/>
  </svg>`;
}

// Card emblems: one bold, readable glyph per card drawn from simple
// shapes on a two-tone night-sky tile.
const TILE = {
  atk: ["#57265e", "#8a3b4f"], skl: ["#123a4a", "#14555a"], pow: ["#2a1660", "#57265e"],
};
const GLYPHS = {
  lantern: (c) => lantern(50, 44, 24, c),
  twin: (c) => lantern(32, 46, 17, c) + lantern(68, 46, 17, "#ffb52e"),
  thousand: (c) => lantern(26, 34, 12, c) + lantern(52, 52, 15, "#ffb52e") + lantern(76, 32, 12, "#39d6c0"),
  grand: (c) => lantern(50, 42, 30, c) + `<circle cx="50" cy="42" r="38" fill="none" stroke="#ffd76a" stroke-width="3" stroke-dasharray="6 7"/>`,
  skewer: () => `<line x1="26" y1="78" x2="76" y2="18" stroke="#d9a441" stroke-width="5" stroke-linecap="round"/>
    <circle cx="40" cy="62" r="11" fill="#e06a3c"/><circle cx="54" cy="46" r="11" fill="#ff8a5c"/><circle cx="67" cy="31" r="10" fill="#c94f2e"/>`,
  umbrella: () => `<path d="M14 52 Q50 8 86 52 Q68 40 50 52 Q32 40 14 52 Z" fill="#39d6c0"/>
    <line x1="50" y1="34" x2="50" y2="76" stroke="#d9a441" stroke-width="5"/><path d="M50 76 q0 10 10 8" stroke="#d9a441" stroke-width="5" fill="none"/>`,
  steamer: () => `<ellipse cx="50" cy="66" rx="34" ry="10" fill="#c98a4b"/><rect x="16" y="40" width="68" height="24" rx="6" fill="#e0aa63"/>
    <ellipse cx="50" cy="40" rx="34" ry="10" fill="#f2c98a"/><circle cx="38" cy="30" r="9" fill="#fff3d6"/><circle cx="58" cy="28" r="10" fill="#fff7e6"/>
    <path d="M36 16 q4 -7 0 -12 M56 15 q4 -7 0 -12" stroke="#ffffff" stroke-width="3.5" fill="none" opacity=".85"/>`,
  fan: () => `<path d="M50 80 L18 34 Q50 14 82 34 Z" fill="#ff8ac2"/><path d="M50 80 L34 28 M50 80 L50 24 M50 80 L66 28" stroke="#a8325e" stroke-width="3"/>
    <path d="M14 62 q-8 4 -12 12 M86 62 q8 4 12 12" stroke="#a8ecdf" stroke-width="4" fill="none" stroke-linecap="round"/>`,
  chili: () => `<path d="M30 26 Q78 34 66 66 Q56 90 26 84 Q52 66 44 42 Q40 30 30 26 Z" fill="#e63b2e"/>
    <path d="M30 26 Q34 12 48 10" stroke="#2e8a4a" stroke-width="7" fill="none" stroke-linecap="round"/>
    <path d="M44 44 Q58 52 54 68" stroke="#ffb0a0" stroke-width="5" fill="none" stroke-linecap="round"/>`,
  noodle: () => `<path d="M16 48 L84 48 Q80 80 50 82 Q20 80 16 48 Z" fill="#2c6fb8"/><ellipse cx="50" cy="48" rx="34" ry="8" fill="#ffd76a"/>
    <path d="M34 44 q6 -12 14 -4 q8 -10 16 -2" stroke="#ffe9a8" stroke-width="5" fill="none"/>
    <line x1="62" y1="44" x2="84" y2="16" stroke="#d9a441" stroke-width="4"/><line x1="70" y1="46" x2="90" y2="22" stroke="#d9a441" stroke-width="4"/>`,
  drum: () => `<ellipse cx="50" cy="34" rx="32" ry="12" fill="#fff3d6"/><path d="M18 34 L24 74 Q50 86 76 74 L82 34 Q50 46 18 34 Z" fill="#c93b2e"/>
    <circle cx="50" cy="58" r="9" fill="#ffd76a"/><line x1="26" y1="30" x2="12" y2="8" stroke="#d9a441" stroke-width="5" stroke-linecap="round"/>
    <line x1="74" y1="30" x2="88" y2="8" stroke="#d9a441" stroke-width="5" stroke-linecap="round"/>`,
  kite: () => `<path d="M50 8 L78 42 L50 84 L22 42 Z" fill="#ff5a4e"/><path d="M50 8 L50 84 M22 42 L78 42" stroke="#ffd76a" stroke-width="3"/>
    <path d="M50 84 q-14 8 -6 16" stroke="#ffffff" stroke-width="3" fill="none"/>`,
  phoenix: () => `<path d="M50 84 Q20 60 14 22 Q40 34 48 52 Q52 26 78 12 Q82 48 62 66 Q84 62 88 44 Q96 76 50 84 Z" fill="#ff7a3c"/>
    <circle cx="58" cy="40" r="5" fill="#fff3cf"/>`,
  tofu: () => `<rect x="24" y="34" width="52" height="44" rx="8" fill="#f2e3c2"/><rect x="24" y="34" width="52" height="14" rx="7" fill="#c9a86a"/>
    <circle cx="40" cy="62" r="4" fill="#8a6a3b"/><circle cx="58" cy="68" r="4" fill="#8a6a3b"/>
    <path d="M36 24 q5 -8 0 -14 M58 24 q5 -8 0 -14" stroke="#b8e6c9" stroke-width="4" fill="none"/>`,
  firework: () => Array.from({ length: 10 }, (_, i) => {
      const a = (i / 10) * Math.PI * 2;
      return `<line x1="50" y1="44" x2="${50 + Math.cos(a) * 36}" y2="${44 + Math.sin(a) * 34}"
        stroke="${LANTERN_COLORS[i % 6]}" stroke-width="5" stroke-linecap="round"/>`;
    }).join("") + `<circle cx="50" cy="44" r="8" fill="#fff3cf"/><path d="M44 84 L50 62 L56 84 Z" fill="#8a6a3b"/>`,
  dragon: () => `<path d="M14 70 Q34 30 56 52 Q74 70 86 34" stroke="#2eaa6a" stroke-width="15" fill="none" stroke-linecap="round"/>
    <circle cx="86" cy="30" r="14" fill="#39c67e"/><circle cx="90" cy="26" r="3.5" fill="#101828"/>
    <path d="M78 18 L70 4 M92 17 L94 3" stroke="#ffd76a" stroke-width="4" stroke-linecap="round"/>
    <circle cx="30" cy="52" r="6" fill="#ffd76a"/><circle cx="56" cy="54" r="6" fill="#ffd76a"/>`,
  tea: () => `<path d="M26 46 Q24 78 50 80 Q76 78 74 46 Z" fill="#39d6c0"/><path d="M74 52 Q92 50 88 64 Q84 74 72 70" fill="none" stroke="#39d6c0" stroke-width="6"/>
    <path d="M26 52 Q8 48 14 38 Q22 44 28 44 Z" fill="#2aa892"/><ellipse cx="50" cy="46" rx="24" ry="6" fill="#14555a"/>
    <path d="M42 34 q5 -8 0 -14 M58 34 q5 -8 0 -14" stroke="#ffffff" stroke-width="3.5" fill="none" opacity=".9"/>`,
  awning: () => `<path d="M12 44 L26 18 L74 18 L88 44 Q76 56 64 44 Q50 56 38 44 Q24 56 12 44 Z" fill="#c93b2e"/>
    <path d="M26 18 L38 44 M50 18 L50 46 M74 18 L62 44" stroke="#fff3d6" stroke-width="6"/>
    <rect x="24" y="58" width="52" height="24" fill="#4a2438"/><circle cx="38" cy="70" r="6" fill="#ffd76a"/><circle cx="56" cy="70" r="6" fill="#ffb52e"/>`,
  sugar: () => `<path d="M50 84 Q26 58 30 34 Q34 14 54 16 Q76 18 72 40 Q68 58 50 58 Q38 58 40 46" fill="none" stroke="#ffb52e" stroke-width="8" stroke-linecap="round"/>
    <line x1="50" y1="84" x2="50" y2="94" stroke="#d9a441" stroke-width="5"/>`,
  silk: () => `<path d="M18 20 Q50 44 82 20 Q76 62 50 84 Q24 62 18 20 Z" fill="#ff8ac2"/>
    <path d="M30 30 Q50 48 70 30" stroke="#fff3d6" stroke-width="5" fill="none"/>`,
  ember: () => Array.from({ length: 8 }, (_, i) =>
    `<path d="M${16 + i * 10} ${66 - (i % 3) * 16} q7 -14 0 -24 q12 10 6 24 q-3 8 -6 0 Z" fill="${i % 2 ? "#ff7a3c" : "#ffb52e"}"/>`).join(""),
  puppet: () => `<circle cx="50" cy="26" r="13" fill="#241547" stroke="#ffd76a" stroke-width="3"/>
    <path d="M50 39 L50 66 M50 48 L26 60 M50 48 L76 38 M50 66 L34 88 M50 66 L68 86" stroke="#241547" stroke-width="9" stroke-linecap="round"/>
    <path d="M50 39 L50 66 M50 48 L26 60 M50 48 L76 38" stroke="#ffd76a" stroke-width="2.5"/>`,
  cake: () => `<circle cx="50" cy="50" r="34" fill="#d98a3c"/><circle cx="50" cy="50" r="25" fill="#e8a85c"/>
    <path d="M50 34 q10 8 0 16 q-10 8 0 16 q-16 -8 -16 -16 q0 -8 16 -16 Z" fill="#a85e1e"/>
    <circle cx="34" cy="38" r="4" fill="#8a4a12"/><circle cx="66" cy="62" r="4" fill="#8a4a12"/>`,
  bell: () => `<path d="M50 14 Q76 30 74 58 L84 72 L16 72 L26 58 Q24 30 50 14 Z" fill="#e8b84b"/>
    <circle cx="50" cy="82" r="8" fill="#a87a1e"/><path d="M34 40 Q38 58 34 68" stroke="#fff3cf" stroke-width="5" fill="none"/>`,
  thorn: () => `<rect x="22" y="46" width="56" height="38" fill="#4a3421"/><path d="M14 48 L50 22 L86 48 Z" fill="#2e6e3e"/>
    <path d="M28 84 L20 62 M44 84 L40 58 M62 84 L64 58 M76 84 L84 64" stroke="#57b86a" stroke-width="5" stroke-linecap="round"/>`,
  encore: () => `<path d="M26 78 L26 26 L74 16 L74 66" fill="none" stroke="#ffd76a" stroke-width="7"/>
    <circle cx="18" cy="80" r="11" fill="#ff8ac2"/><circle cx="66" cy="68" r="11" fill="#39d6c0"/>`,
};
export function cardArt(artKey, kind) {
  const [top, bottom] = TILE[kind] || TILE.atk;
  const glyph = (GLYPHS[artKey] || GLYPHS.lantern)("#ff5a4e");
  return `<svg viewBox="0 0 100 92" width="100%" height="100%" preserveAspectRatio="xMidYMid slice">
    <defs><linearGradient id="t${artKey}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${top}"/><stop offset="1" stop-color="${bottom}"/>
    </linearGradient></defs>
    <rect width="100" height="92" fill="url(#t${artKey})"/>
    <circle cx="84" cy="14" r="8" fill="#fff3cf" opacity=".9"/>
    ${glyph}
  </svg>`;
}

export const NODE_ICONS = {
  battle: ["⚔", "FIGHT"], elite: ["👹", "ELITE"], rest: ["🏮", "REST"],
  shop: ["🪙", "SHOP"], event: ["❓", "EVENT"], treasure: ["🧧", "GIFT"], boss: ["🌩", "BOSS"],
};
export const INTENT_ICONS = {
  atk: "⚔", def: "🛡", buff: "⬆", hex: "🌀", summon: "☁",
};
