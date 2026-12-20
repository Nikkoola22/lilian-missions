/**
 * Pre-rendered Retina-crisp vector SVG sprites cached as HTMLImageElements
 * for 60 FPS GPU-accelerated Canvas drawing across all Lilian Missions mini-games.
 */

function svgToImage(svg: string): HTMLImageElement {
  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.trim())}`;
  return img;
}

const SVG_SOURCES = {
  // === TRI EXPRESS ITEMS ===
  waste_plastique: `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80">
      <defs>
        <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#fef08a"/>
          <stop offset="100%" stop-color="#eab308"/>
        </linearGradient>
        <linearGradient id="bot" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="#e0f2fe"/>
          <stop offset="50%" stop-color="#7dd3fc"/>
          <stop offset="100%" stop-color="#0284c7"/>
        </linearGradient>
      </defs>
      <circle cx="40" cy="40" r="35" fill="url(#bg)" stroke="#713f12" stroke-width="4"/>
      <rect x="33" y="13" width="14" height="7" rx="2.5" fill="#1d4ed8" stroke="#0f172a" stroke-width="2"/>
      <path d="M34 20 L46 20 L52 31 L52 60 Q52 65 46 65 L34 65 Q28 65 28 60 L28 31 Z" fill="url(#bot)" stroke="#0f172a" stroke-width="2.6"/>
      <rect x="29" y="37" width="22" height="12" fill="#facc15" stroke="#0f172a" stroke-width="1.8"/>
      <path d="M33 32 L47 32 M33 55 L47 55" stroke="#ffffff" stroke-width="2" stroke-linecap="round" opacity="0.7"/>
      <path d="M33 26 L33 60" stroke="#ffffff" stroke-width="3" stroke-linecap="round" opacity="0.55"/>
    </svg>`,

  waste_papier: `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80">
      <defs>
        <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#93c5fd"/>
          <stop offset="100%" stop-color="#2563eb"/>
        </linearGradient>
      </defs>
      <circle cx="40" cy="40" r="35" fill="url(#bg)" stroke="#1e3a8a" stroke-width="4"/>
      <rect x="19" y="21" width="42" height="38" rx="5" fill="#f8fafc" stroke="#0f172a" stroke-width="2.6"/>
      <rect x="24" y="26" width="32" height="8" rx="2" fill="#1d4ed8"/>
      <rect x="24" y="38" width="15" height="14" rx="2" fill="#93c5fd" stroke="#1e40af" stroke-width="1.5"/>
      <path d="M43 40 H55 M43 45 H55 M43 50 H51" stroke="#334155" stroke-width="2.5" stroke-linecap="round"/>
    </svg>`,

  waste_bio: `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80">
      <defs>
        <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#fcd34d"/>
          <stop offset="100%" stop-color="#92400e"/>
        </linearGradient>
        <radialGradient id="ap" cx="38%" cy="35%" r="65%">
          <stop offset="0%" stop-color="#fb7185"/>
          <stop offset="100%" stop-color="#be123c"/>
        </radialGradient>
      </defs>
      <circle cx="40" cy="40" r="35" fill="url(#bg)" stroke="#451a03" stroke-width="4"/>
      <path d="M40 28 C25 22 18 42 26 57 C31 64 38 63 40 60 C42 63 49 64 54 57 C62 42 55 22 40 28 Z" fill="url(#ap)" stroke="#0f172a" stroke-width="2.6"/>
      <path d="M51 34 C44 37 44 49 52 52" fill="#fef3c7" stroke="#0f172a" stroke-width="2"/>
      <path d="M40 28 Q41 19 46 16" stroke="#451a03" stroke-width="3" fill="none" stroke-linecap="round"/>
      <ellipse cx="48" cy="21" rx="8" ry="4" transform="rotate(-22 48 21)" fill="#22c55e" stroke="#0f172a" stroke-width="1.8"/>
    </svg>`,

  waste_verre: `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80">
      <defs>
        <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#6ee7b7"/>
          <stop offset="100%" stop-color="#059669"/>
        </linearGradient>
        <linearGradient id="gl" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="#a7f3d0"/>
          <stop offset="55%" stop-color="#10b981"/>
          <stop offset="100%" stop-color="#065f46"/>
        </linearGradient>
      </defs>
      <circle cx="40" cy="40" r="35" fill="url(#bg)" stroke="#064e3b" stroke-width="4"/>
      <rect x="34" y="14" width="12" height="7" rx="2" fill="#d97706" stroke="#0f172a" stroke-width="2"/>
      <path d="M34 21 H46 L48 31 Q54 34 54 43 V60 Q54 65 48 65 H32 Q26 65 26 60 V43 Q26 34 32 31 Z" fill="url(#gl)" stroke="#0f172a" stroke-width="2.6"/>
      <rect x="30" y="42" width="20" height="11" rx="2" fill="#ecfdf5" stroke="#064e3b" stroke-width="1.5"/>
      <path d="M31 37 V58" stroke="#ffffff" stroke-width="3" stroke-linecap="round" opacity="0.6"/>
    </svg>`,

  waste_icpe: `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80">
      <defs>
        <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#fb7185"/>
          <stop offset="100%" stop-color="#be123c"/>
        </linearGradient>
      </defs>
      <circle cx="40" cy="40" r="35" fill="url(#bg)" stroke="#4c0519" stroke-width="4"/>
      <rect x="23" y="18" width="34" height="44" rx="5" fill="#1e293b" stroke="#0f172a" stroke-width="2.6"/>
      <rect x="21" y="27" width="38" height="4" rx="2" fill="#facc15"/>
      <rect x="21" y="49" width="38" height="4" rx="2" fill="#facc15"/>
      <polygon points="40,29 51,48 29,48" fill="#facc15" stroke="#0f172a" stroke-width="2"/>
      <rect x="38.5" y="35" width="3" height="7" rx="1" fill="#0f172a"/>
      <circle cx="40" cy="45" r="1.8" fill="#0f172a"/>
    </svg>`,

  // === RUCHES & MIEL SPRITES ===
  honey_jar: `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
      <defs>
        <radialGradient id="glow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#fef08a" stop-opacity="0.85"/>
          <stop offset="100%" stop-color="#f59e0b" stop-opacity="0"/>
        </radialGradient>
        <linearGradient id="jar" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#fde047"/>
          <stop offset="55%" stop-color="#f59e0b"/>
          <stop offset="100%" stop-color="#b45309"/>
        </linearGradient>
      </defs>
      <circle cx="32" cy="32" r="30" fill="url(#glow)"/>
      <rect x="15" y="21" width="34" height="33" rx="11" fill="url(#jar)" stroke="#451a03" stroke-width="2.6"/>
      <path d="M18 22 H46 Q46 29 41 29 Q38 29 37 25 Q35 32 31 32 Q28 32 27 26 Q24 30 20 28 Z" fill="#fef08a"/>
      <rect x="19" y="13" width="26" height="9" rx="3.5" fill="#fef3c7" stroke="#78350f" stroke-width="2.2"/>
      <rect x="21" y="34" width="22" height="11" rx="3" fill="#fffbeb" stroke="#92400e" stroke-width="1.4"/>
      <polygon points="32,36 36,39.5 32,43 28,39.5" fill="#f59e0b"/>
    </svg>`,

  sunflower: `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 56 56">
      <g fill="#facc15" stroke="#a16207" stroke-width="1.4">
        <ellipse cx="28" cy="10" rx="5.5" ry="9"/>
        <ellipse cx="28" cy="46" rx="5.5" ry="9"/>
        <ellipse cx="10" cy="28" rx="9" ry="5.5"/>
        <ellipse cx="46" cy="28" rx="9" ry="5.5"/>
        <ellipse cx="15" cy="15" rx="6" ry="8.5" transform="rotate(-45 15 15)"/>
        <ellipse cx="41" cy="41" rx="6" ry="8.5" transform="rotate(-45 41 41)"/>
        <ellipse cx="41" cy="15" rx="6" ry="8.5" transform="rotate(45 41 15)"/>
        <ellipse cx="15" cy="41" rx="6" ry="8.5" transform="rotate(45 15 41)"/>
      </g>
      <circle cx="28" cy="28" r="11" fill="#78350f" stroke="#451a03" stroke-width="2"/>
      <circle cx="25" cy="25" r="3" fill="#b45309"/>
      <circle cx="31" cy="30" r="2.2" fill="#b45309"/>
    </svg>`,

  water_shield: `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 60">
      <defs>
        <radialGradient id="wg" cx="35%" cy="30%" r="70%">
          <stop offset="0%" stop-color="#e0f2fe"/>
          <stop offset="55%" stop-color="#38bdf8"/>
          <stop offset="100%" stop-color="#0284c7"/>
        </radialGradient>
      </defs>
      <circle cx="30" cy="30" r="27" fill="#38bdf8" opacity="0.25"/>
      <path d="M30 8 C44 25 47 36 44 44 C41 51 35 53 30 53 C25 53 19 51 16 44 C13 36 16 25 30 8 Z" fill="url(#wg)" stroke="#0c4a6e" stroke-width="2.5"/>
      <ellipse cx="24" cy="34" rx="3.5" ry="7" transform="rotate(14 24 34)" fill="#ffffff" opacity="0.7"/>
    </svg>`,

  // === RAIL CHECK SPRITES ===
  rail_battery: `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 60">
      <circle cx="30" cy="30" r="27" fill="#10b981" opacity="0.28"/>
      <rect x="23" y="9" width="14" height="6" rx="2" fill="#cbd5e1" stroke="#0f172a" stroke-width="2"/>
      <rect x="15" y="14" width="30" height="38" rx="7" fill="#10b981" stroke="#064e3b" stroke-width="2.8"/>
      <polygon points="33,20 22,35 29,35 27,46 38,31 31,31" fill="#fef08a" stroke="#064e3b" stroke-width="1.4"/>
    </svg>`,
};

export type SpriteKey = keyof typeof SVG_SOURCES;

const cache: Partial<Record<SpriteKey, HTMLImageElement>> = {};

export function getSprite(key: SpriteKey): HTMLImageElement {
  let img = cache[key];
  if (!img) {
    img = svgToImage(SVG_SOURCES[key]);
    cache[key] = img;
  }
  return img;
}
