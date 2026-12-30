// Fork: los premios por rango de la Pokédex (shared/dexlevel.mjs RANKS.reward): los Pokémon del carné y el paisaje de
// la región en las fichas. Los marcos son CSS (web/pokedex.css) y los dos escenarios están en rancho/src/ranch/scenery.ts.
import { html, useState } from '/vendor/htm-preact.mjs';
import { Modal } from '../lib/ui.mjs';
import { t } from '../lib/i18n.mjs';
import { speciesName } from '../lib/data.mjs';
import { palLimit } from '/shared/dexlevel.mjs';

export const rewardName = (id) => ({
  pal: t('dex.rwPal', 'Choose the Pokémon on your card'), region: t('dex.rwRegion', 'A landscape of its region in each entry'),
  pals: t('dex.rwPals', 'Up to 3 Pokémon on your card'), silver: t('dex.rwSilver', 'Silver frame for your card'),
  cave: t('dex.rwCave', 'Cave scenery in the ranch'), gold: t('dex.rwGold', 'Gold frame for your card'), lab: t('dex.rwLab', 'Laboratory scenery in the ranch'),
}[id] || '');

// ---- los Pokémon del carné -----------------------------------------------------------

const PALS_KEY = 'pokedex.carne';
function savedPals() {
  try {
    const list = JSON.parse(localStorage.getItem(PALS_KEY) || '[]');
    return Array.isArray(list) ? list.filter(Number.isInteger) : [];
  } catch {
    return [];
  }
}

/** El primero que capturaste. */
function firstCaught(dex) {
  let best = null;
  for (const [id, e] of Object.entries(dex || {})) {
    if (e.caught > 0 && (!best || (e.first?.at ?? Infinity) < best.at)) best = { id: Number(id), at: e.first?.at ?? Infinity };
  }
  return best ? [best.id] : [];
}

/** Los Pokémon del carné: los elegidos (si el nivel lo permite y siguen capturados) o tu primera captura. */
export function usePals(dex, level) {
  const [picked, setPicked] = useState(savedPals);
  const max = palLimit(level);
  const mine = picked.filter((id) => dex[id]?.caught > 0).slice(0, max);
  const choose = (list) => {
    setPicked(list);
    try {
      localStorage.setItem(PALS_KEY, JSON.stringify(list));
    } catch {
      // sin almacenamiento: dura hasta cerrar
    }
  };
  return { pals: mine.length ? mine : firstCaught(dex), max, choose };
}

/** Elegir los Pokémon del carné. `mon(id, box)` pinta un sprite. */
export function PalPicker({ open, onClose, dex, pals, max, choose, mon }) {
  const ids = open ? Object.keys(dex).map(Number).filter((id) => dex[id].caught > 0).sort((a, b) => a - b) : [];
  const pick = (id) => {
    if (max === 1) choose([id]);
    else if (!pals.includes(id)) choose([...pals, id].slice(0, max));
    else if (pals.length > 1) choose(pals.filter((x) => x !== id)); // siempre queda uno
  };
  return html`<${Modal} open=${open} onClose=${onClose} title=${t('dex.pickPal', 'Pokémon on your card')}>${open && html`<div class="stack-s">
    <p class="muted small" role="status">${max === 1 ? t('dex.pickOne', 'Choose one of the Pokémon you’ve caught.') : t('dex.pickN', 'Choose up to {max}. You have {n}.', { max, n: pals.length })}</p>
    <div class="pal-grid">${ids.map((id) => html`<button type="button" key=${id} class=${`pal ${pals.includes(id) ? 'on' : ''}`} aria-pressed=${pals.includes(id)}
      disabled=${max > 1 && pals.length >= max && !pals.includes(id)} onClick=${() => pick(id)}><span class="dex-art">${mon(id, 68)}</span><small>${speciesName(id)}</small></button>`)}</div>
  </div>`}<//>`;
}

// ---- el paisaje de la región ---------------------------------------------------------

const box = (fill, list) => html`<path fill=${fill} d=${list.map(([x, y, w, h]) => `M${x} ${y}h${w}v${h}h-${w}z`).join('')} />`;
const poly = (fill, points) => html`<polygon fill=${fill} points=${points} />`;
/** Cielo, suelo y lo que distingue a cada región (dibujos propios). */
const SCENES = {
  // Kanto: colinas y el tendido eléctrico
  1: ['#33445c', '#38563f', () => [poly('#2b4238', '0,72 24,56 52,66 84,50 118,64 160,52 160,100 0,100'), box('#1f2a33', [[28, 34, 3, 40], [20, 38, 19, 2], [22, 44, 15, 2], [126, 30, 3, 42], [118, 34, 19, 2], [120, 40, 15, 2]]), box('#1a232b', [[31, 38, 95, 1]])]],
  // Johto: la torre de madera
  2: ['#4a3b4c', '#5a4a34', () => [poly('#3d3340', '0,70 40,54 76,68 120,52 160,66 160,100 0,100'), box('#2c2029', [[114, 60, 26, 14], [117, 46, 20, 10], [120, 33, 14, 9], [126, 18, 2, 12]]), poly('#6d3f3a', '108,60 146,60 138,54 116,54'), poly('#6d3f3a', '111,46 143,46 135,41 119,41'), poly('#6d3f3a', '114,33 140,33 130,27 124,27')]],
  // Hoenn: el mar y sus islotes
  3: ['#3d6480', '#8a7a55', () => [box('#2b6a8c', [[0, 48, 160, 30]]), poly('#35563f', '10,50 22,38 40,38 52,50'), poly('#35563f', '112,50 126,32 138,36 150,50'), box('#7fb4cc', [[8, 56, 14, 1], [50, 60, 20, 1], [96, 56, 16, 1], [130, 64, 18, 1], [70, 68, 14, 1]])]],
  // Sinnoh: el monte Corona
  4: ['#46587a', '#8f9dae', () => [poly('#303c58', '20,78 78,14 96,30 142,78'), poly('#dfe7f0', '64,30 78,14 96,30 88,34 82,28 74,36'), poly('#3a4764', '0,78 26,50 58,78'), poly('#3a4764', '112,78 140,46 160,64 160,78')]],
  // Teselia: la gran ciudad
  5: ['#3a3a4e', '#4a4a52', () => [box('#26263a', [[6, 40, 16, 40], [26, 28, 14, 52], [44, 46, 18, 34], [98, 34, 14, 46], [116, 20, 16, 60], [136, 42, 20, 38]]), box('#c9b56a', [[10, 46, 2, 2], [16, 54, 2, 2], [30, 34, 2, 2], [34, 46, 2, 2], [50, 52, 2, 2], [102, 40, 2, 2], [106, 52, 2, 2], [120, 28, 2, 2], [126, 38, 2, 2], [120, 50, 2, 2], [142, 48, 2, 2], [150, 58, 2, 2]])]],
  // Kalos: la torre de Ciudad Luminalia
  6: ['#4b4668', '#4e5a42', () => [poly('#343150', '0,74 36,62 90,70 130,60 160,68 160,100 0,100'), poly('#2a2744', '104,78 118,34 122,34 136,78 128,78 120,58 112,78'), box('#2a2744', [[119, 18, 2, 18], [112, 56, 16, 3], [115, 42, 10, 2]]), box('#e6cf7a', [[118, 30, 4, 3]])]],
  // Alola: el volcán junto al mar
  7: ['#7a5064', '#9a8258', () => [box('#2f6f86', [[0, 58, 160, 20]]), poly('#4b3444', '66,62 98,24 114,24 150,62'), poly('#c9674a', '98,24 114,24 110,30 106,28 102,32'), box('#8fc0cc', [[10, 64, 18, 1], [40, 70, 14, 1], [120, 68, 20, 1]]), box('#3a2a24', [[20, 40, 3, 40]]), poly('#35603f', '21,40 4,44 10,36 21,38 32,34 40,44')]],
};

/** El paisaje de fondo de una ficha, o nada si la región no tiene. */
export function RegionScene({ gen }) {
  const s = SCENES[gen];
  if (!s) return null;
  const [sky, soil, far] = s;
  return html`<svg class="dd-scene" viewBox="0 0 160 100" preserveAspectRatio="xMidYMax slice" shape-rendering="crispEdges" aria-hidden="true">
    <rect width="160" height="100" fill=${sky} />${far()}<rect y="78" width="160" height="22" fill=${soil} /><rect y="78" width="160" height="2" fill="#ffffff22" /></svg>`;
}
