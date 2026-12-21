import { MONSTERS, GEM_TYPES } from '../data.js';

// Painted art generated with ElevenLabs (art/, see dev/assets/README.md). The procedural SVGs below are kept as
// the fallback: an image that fails to load is swapped for its SVG, and later renders go straight to the SVG.
const monsterSrc = (id, evolved) => `art/monsters/${id}${evolved ? '-evo' : ''}.webp`;
const runeSrc = type => `art/runes/${type}.webp`;
const failed = new Set();
let scopeCount = 0;

export function scopeSVG(svg, scope) {
  return svg.replace(/id="([^"]+)"/g, `id="${scope}-$1"`).replace(/url\(#([^)]+)\)/g, `url(#${scope}-$1)`);
}

/** A monster's picture: the painted sprite, or its SVG once that has failed. Evolved forms have their own art. */
export function monsterArt(id, evolved = false, scope = `m${scopeCount++}`) {
  const src = monsterSrc(id, evolved);
  if (failed.has(src)) return scopeSVG(getMonsterSVG(id, evolved), scope);
  return `<img class="mon-art" src="${src}" alt="" draggable="false" data-mon="${id}" data-evo="${evolved ? 1 : ''}">`;
}

export function runeArt(type, scope = `r${scopeCount++}`) {
  const src = runeSrc(type);
  if (failed.has(src)) return scopeSVG(getGemSVG(type), scope);
  return `<img class="gem-art" src="${src}" alt="" draggable="false" data-rune="${type}">`;
}

/** Swap any art image that fails for its SVG, and warm the cache so the first board doesn't pop in. */
export function installArt() {
  document.addEventListener('error', event => {
    const img = event.target;
    if (!(img instanceof HTMLImageElement)) return;
    if (img.matches('.mon-art')) {
      failed.add(img.getAttribute('src'));
      img.outerHTML = scopeSVG(getMonsterSVG(img.dataset.mon, !!img.dataset.evo), `m${scopeCount++}`);
    } else if (img.matches('.gem-art')) {
      failed.add(img.getAttribute('src'));
      img.outerHTML = scopeSVG(getGemSVG(img.dataset.rune), `r${scopeCount++}`);
    } else if (img.matches('.arena-art')) {
      img.remove();
    }
  }, true);
  const warm = [...GEM_TYPES.map(runeSrc), ...Object.keys(MONSTERS).flatMap(id => [monsterSrc(id, false), monsterSrc(id, true)])];
  for (const src of warm) {
    const img = new Image();
    img.onerror = () => failed.add(src);
    img.src = src;
  }
}

export function getMonsterSVG(id, evolved = false) {
  const aura = evolved ? `<circle cx="60" cy="60" r="52" fill="none" stroke="#fde047" stroke-width="2" stroke-dasharray="6 4" opacity="0.7"/>` : '';
  switch (id) {
    case 'ignis':
      return `<svg viewBox="0 0 120 120" width="100%" height="100%">
        <defs><radialGradient id="fg" cx="50%" cy="40%" r="60%"><stop offset="0%" stop-color="#fde047"/><stop offset="55%" stop-color="#ff5a36"/><stop offset="100%" stop-color="#9a3412"/></radialGradient></defs>
        ${aura}
        <!-- Flame tail -->
        <path d="M88 78 Q112 64 102 38 Q96 52 84 60 Z" fill="url(#fg)"/>
        <!-- Body -->
        <ellipse cx="58" cy="76" rx="28" ry="22" fill="#ea580c" stroke="#7c2d12" stroke-width="2"/>
        <ellipse cx="58" cy="80" rx="16" ry="12" fill="#fed7aa"/>
        <!-- Head -->
        <circle cx="56" cy="48" r="24" fill="url(#fg)" stroke="#7c2d12" stroke-width="2"/>
        <!-- Ears -->
        <polygon points="36,36 28,16 48,28" fill="#ea580c" stroke="#7c2d12" stroke-width="2"/>
        <polygon points="74,36 84,16 64,28" fill="#ea580c" stroke="#7c2d12" stroke-width="2"/>
        <!-- Mane -->
        <path d="M44 26 L56 12 L68 26 L60 32 Z" fill="#fef08a"/>
        <!-- Eyes -->
        <ellipse cx="47" cy="48" rx="4.5" ry="6" fill="#1e1b4b"/>
        <ellipse cx="65" cy="48" rx="4.5" ry="6" fill="#1e1b4b"/>
        <circle cx="48.5" cy="46" r="1.8" fill="#fff"/>
        <circle cx="66.5" cy="46" r="1.8" fill="#fff"/>
        <path d="M52 57 Q56 61 60 57" fill="none" stroke="#7c2d12" stroke-width="2" stroke-linecap="round"/>
      </svg>`;
    case 'tidecaller':
      return `<svg viewBox="0 0 120 120" width="100%" height="100%">
        <defs><radialGradient id="wg" cx="45%" cy="35%" r="65%"><stop offset="0%" stop-color="#e0f2fe"/><stop offset="55%" stop-color="#38bdf8"/><stop offset="100%" stop-color="#0369a1"/></radialGradient></defs>
        ${aura}
        <!-- Water halo -->
        <ellipse cx="60" cy="70" rx="42" ry="12" fill="none" stroke="#7dd3fc" stroke-width="2.5" opacity="0.7"/>
        <!-- Flowing fins -->
        <path d="M36 52 Q12 40 18 68 Q28 66 36 62 Z" fill="#0ea5e9" opacity="0.85"/>
        <path d="M84 52 Q108 40 102 68 Q92 66 84 62 Z" fill="#0ea5e9" opacity="0.85"/>
        <!-- Drop Body -->
        <path d="M60 16 Q90 54 88 78 A28 24 0 0 1 32 78 Q30 54 60 16 Z" fill="url(#wg)" stroke="#075985" stroke-width="2"/>
        <!-- Pearl Gem -->
        <circle cx="60" cy="36" r="6" fill="#fef08a" stroke="#0369a1" stroke-width="1.5"/>
        <!-- Eyes -->
        <circle cx="48" cy="64" r="5" fill="#0c4a6e"/>
        <circle cx="72" cy="64" r="5" fill="#0c4a6e"/>
        <circle cx="49.5" cy="62" r="2" fill="#e0f2fe"/>
        <circle cx="73.5" cy="62" r="2" fill="#e0f2fe"/>
        <path d="M55 74 Q60 79 65 74" fill="none" stroke="#075985" stroke-width="2" stroke-linecap="round"/>
      </svg>`;
    case 'briarstag':
      return `<svg viewBox="0 0 120 120" width="100%" height="100%">
        <defs><linearGradient id="ng" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#6ee7b7"/><stop offset="100%" stop-color="#047857"/></linearGradient></defs>
        ${aura}
        <!-- Antlers -->
        <path d="M44 38 Q30 22 24 14 M36 28 Q42 18 46 16" fill="none" stroke="#92400e" stroke-width="4" stroke-linecap="round"/>
        <path d="M76 38 Q90 22 96 14 M84 28 Q78 18 74 16" fill="none" stroke="#92400e" stroke-width="4" stroke-linecap="round"/>
        <circle cx="24" cy="14" r="4" fill="#34d399"/>
        <circle cx="96" cy="14" r="4" fill="#34d399"/>
        <!-- Body -->
        <ellipse cx="60" cy="82" rx="28" ry="20" fill="#065f46" stroke="#022c22" stroke-width="2"/>
        <!-- Collar of leaves -->
        <path d="M34 66 Q60 78 86 66 L76 58 Q60 66 44 58 Z" fill="#34d399"/>
        <!-- Head -->
        <ellipse cx="60" cy="48" rx="22" ry="20" fill="url(#ng)" stroke="#064e3b" stroke-width="2"/>
        <!-- Eyes -->
        <circle cx="51" cy="46" r="4.2" fill="#022c22"/>
        <circle cx="69" cy="46" r="4.2" fill="#022c22"/>
        <circle cx="52" cy="44.5" r="1.5" fill="#d1fae5"/>
        <circle cx="70" cy="44.5" r="1.5" fill="#d1fae5"/>
        <polygon points="57,54 63,54 60,59" fill="#064e3b"/>
      </svg>`;
    case 'voltling':
      return `<svg viewBox="0 0 120 120" width="100%" height="100%">
        ${aura}
        <!-- Lightning Bolts -->
        <polygon points="24,28 38,44 30,48 42,64 20,46 28,42" fill="#fef08a"/>
        <polygon points="96,28 82,44 90,48 78,64 100,46 92,42" fill="#fef08a"/>
        <!-- Core Body -->
        <polygon points="60,16 86,48 78,94 60,104 42,94 34,48" fill="#facc15" stroke="#854d0e" stroke-width="2"/>
        <polygon points="60,26 76,52 60,86 44,52" fill="#fef9c3" opacity="0.65"/>
        <!-- Eyes -->
        <path d="M44 54 L54 50 L50 60 Z" fill="#1e1b4b"/>
        <path d="M76 54 L66 50 L70 60 Z" fill="#1e1b4b"/>
        <path d="M52 72 Q60 66 68 72" fill="none" stroke="#854d0e" stroke-width="2.5" stroke-linecap="round"/>
      </svg>`;
    case 'umbra':
      return `<svg viewBox="0 0 120 120" width="100%" height="100%">
        <defs><radialGradient id="sg" cx="50%" cy="40%" r="60%"><stop offset="0%" stop-color="#c084fc"/><stop offset="65%" stop-color="#6b21a8"/><stop offset="100%" stop-color="#2e1065"/></radialGradient></defs>
        ${aura}
        <!-- Wings -->
        <path d="M56 58 Q10 22 14 72 Q28 96 56 76 Z" fill="url(#sg)" stroke="#e9d5ff" stroke-width="1.5"/>
        <path d="M64 58 Q110 22 106 72 Q92 96 64 76 Z" fill="url(#sg)" stroke="#e9d5ff" stroke-width="1.5"/>
        <circle cx="30" cy="54" r="5" fill="#fde047" opacity="0.8"/>
        <circle cx="90" cy="54" r="5" fill="#fde047" opacity="0.8"/>
        <!-- Moth Body -->
        <ellipse cx="60" cy="64" rx="14" ry="26" fill="#3b0764" stroke="#d8b4fe" stroke-width="1.5"/>
        <circle cx="60" cy="38" r="14" fill="#581c87" stroke="#d8b4fe" stroke-width="1.5"/>
        <!-- Eyes -->
        <circle cx="54" cy="38" r="4" fill="#fef08a"/>
        <circle cx="66" cy="38" r="4" fill="#fef08a"/>
        <!-- Antennae -->
        <path d="M54 26 Q42 12 36 18" fill="none" stroke="#e9d5ff" stroke-width="2" stroke-linecap="round"/>
        <path d="M66 26 Q78 12 84 18" fill="none" stroke="#e9d5ff" stroke-width="2" stroke-linecap="round"/>
      </svg>`;
    case 'solareon':
    default:
      return `<svg viewBox="0 0 120 120" width="100%" height="100%">
        <defs><radialGradient id="lg" cx="50%" cy="40%" r="55%"><stop offset="0%" stop-color="#ffffff"/><stop offset="50%" stop-color="#fef08a"/><stop offset="100%" stop-color="#f59e0b"/></radialGradient></defs>
        ${aura}
        <!-- Sun rays -->
        <g stroke="#fde047" stroke-width="3" stroke-linecap="round">
          <line x1="60" y1="8" x2="60" y2="20"/><line x1="60" y1="100" x2="60" y2="112"/>
          <line x1="12" y1="58" x2="24" y2="58"/><line x1="96" y1="58" x2="108" y2="58"/>
          <line x1="26" y1="24" x2="34" y2="32"/><line x1="86" y1="24" x2="78" y2="32"/>
        </g>
        <!-- Radiant Sphere Body -->
        <circle cx="60" cy="58" r="30" fill="url(#lg)" stroke="#d97706" stroke-width="2"/>
        <!-- Crown -->
        <polygon points="44,32 50,18 60,28 70,18 76,32" fill="#f59e0b" stroke="#78350f" stroke-width="1.5"/>
        <!-- Eyes -->
        <ellipse cx="50" cy="56" rx="4" ry="5.5" fill="#78350f"/>
        <ellipse cx="70" cy="56" rx="4" ry="5.5" fill="#78350f"/>
        <circle cx="51" cy="54" r="1.6" fill="#fff"/>
        <circle cx="71" cy="54" r="1.6" fill="#fff"/>
        <path d="M55 66 Q60 70 65 66" fill="none" stroke="#92400e" stroke-width="2" stroke-linecap="round"/>
      </svg>`;
  }
}

export function getGemSVG(type) {
  switch (type) {
    case 'fire':
      return `<svg class="gem-svg" viewBox="0 0 64 64">
        <defs><linearGradient id="gFire" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fde047"/><stop offset="45%" stop-color="#ff5a36"/><stop offset="100%" stop-color="#991b1b"/></linearGradient></defs>
        <polygon points="32,4 56,22 48,56 16,56 8,22" fill="url(#gFire)" stroke="#fecaca" stroke-width="2"/>
        <polygon points="32,12 46,24 40,48 24,48 18,24" fill="#ffedd5" opacity="0.28"/>
        <path d="M32 18 Q42 30 38 42 Q32 48 26 42 Q22 32 32 18 Z" fill="#fef08a"/>
      </svg>`;
    case 'water':
      return `<svg class="gem-svg" viewBox="0 0 64 64">
        <defs><linearGradient id="gWater" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#e0f2fe"/><stop offset="50%" stop-color="#38bdf8"/><stop offset="100%" stop-color="#0369a1"/></linearGradient></defs>
        <path d="M32 4 C46 22 54 34 54 44 A22 20 0 0 1 10 44 C10 34 18 22 32 4 Z" fill="url(#gWater)" stroke="#bae6fd" stroke-width="2"/>
        <ellipse cx="25" cy="34" rx="5" ry="9" transform="rotate(-18 25 34)" fill="#ffffff" opacity="0.48"/>
      </svg>`;
    case 'nature':
      return `<svg class="gem-svg" viewBox="0 0 64 64">
        <defs><linearGradient id="gNat" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#a7f3d0"/><stop offset="50%" stop-color="#10b981"/><stop offset="100%" stop-color="#065f46"/></linearGradient></defs>
        <polygon points="32,4 54,18 54,46 32,60 10,46 10,18" fill="url(#gNat)" stroke="#d1fae5" stroke-width="2"/>
        <path d="M22 42 Q32 18 44 22 Q40 42 22 42 Z" fill="#ecfdf5" opacity="0.8"/>
      </svg>`;
    case 'arcane':
      return `<svg class="gem-svg" viewBox="0 0 64 64">
        <defs><linearGradient id="gArc" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#f3e8ff"/><stop offset="50%" stop-color="#a855f7"/><stop offset="100%" stop-color="#4c1d95"/></linearGradient></defs>
        <polygon points="32,3 59,32 32,61 5,32" fill="url(#gArc)" stroke="#e9d5ff" stroke-width="2"/>
        <circle cx="32" cy="32" r="9" fill="#fdf4ff" opacity="0.85"/>
      </svg>`;
    case 'gold':
      return `<svg class="gem-svg" viewBox="0 0 64 64">
        <defs><radialGradient id="gGold" cx="35%" cy="30%" r="65%"><stop offset="0%" stop-color="#fef9c3"/><stop offset="50%" stop-color="#eab308"/><stop offset="100%" stop-color="#854d0e"/></radialGradient></defs>
        <circle cx="32" cy="32" r="26" fill="url(#gGold)" stroke="#fef08a" stroke-width="2.5"/>
        <circle cx="32" cy="32" r="18" fill="none" stroke="#a16207" stroke-width="2"/>
        <polygon points="32,16 37,28 50,28 39,36 43,48 32,40 21,48 25,36 14,28 27,28" fill="#fef9c3"/>
      </svg>`;
    case 'skull':
    default:
      return `<svg class="gem-svg" viewBox="0 0 64 64">
        <defs><radialGradient id="gSkull" cx="40%" cy="30%" r="65%"><stop offset="0%" stop-color="#ffffff"/><stop offset="65%" stop-color="#cbd5e1"/><stop offset="100%" stop-color="#475569"/></radialGradient></defs>
        <circle cx="32" cy="32" r="26" fill="#1e293b" stroke="#94a3b8" stroke-width="2"/>
        <path d="M20 30 A12 12 0 1 1 44 30 C44 37 40 40 40 44 L24 44 C24 40 20 37 20 30 Z" fill="url(#gSkull)"/>
        <circle cx="27" cy="30" r="3.8" fill="#0f172a"/>
        <circle cx="37" cy="30" r="3.8" fill="#0f172a"/>
        <path d="M28 40 L28 44 M32 40 L32 44 M36 40 L36 44" stroke="#0f172a" stroke-width="2"/>
      </svg>`;
  }
}
