// Fork: el nivel de la Pokédex: el carné de encima de la cuadrícula, el desglose de puntos y el aviso al subir.
// Las reglas están en shared/dexlevel.mjs; el servidor manda el nivel ya calculado (`tr.level`).
import { html, useState } from '/vendor/htm-preact.mjs';
import { Modal } from '../lib/ui.mjs';
import { t, currentLang } from '../lib/i18n.mjs';
import { RANKS, REGION_STEPS, DEX_POINTS, MAX_LEVEL, pointsAt, rankOf, nextRank } from '/shared/dexlevel.mjs';

const RANK_COLOR = { beginner: '#c39a72', explorer: '#7fbf6a', tracker: '#5fb7a8', researcher: '#6f9fd8', expert: '#a98ae6', master: '#dc7ba9', elite: '#e67a6d', professor: '#e7c24f' };
const rankName = (id) => ({
  beginner: t('dex.rankBeginner', 'Beginner'), explorer: t('dex.rankExplorer', 'Pathfinder'), tracker: t('dex.rankTracker', 'Tracker'), researcher: t('dex.rankResearcher', 'Researcher'),
  expert: t('dex.rankExpert', 'Expert'), master: t('dex.rankMaster', 'Master'), elite: t('dex.rankElite', 'Elite'), professor: t('dex.rankProfessor', 'Professor'),
}[id]);
const n0 = (n) => n.toLocaleString(currentLang());
const levelText = (level) => t('dex.lv', 'Lv. {lv}', { lv: level });

const RankBadge = ({ rank, got }) => html`<span class=${`rank-badge ${got ? 'got' : ''}`} style=${`--rk:${RANK_COLOR[rank.id]}`} aria-hidden="true">${rank.level}</span>`;

/** El Pokémon del carné: el primero que capturaste. */
export function companionOf(dex) {
  let best = null;
  for (const [id, e] of Object.entries(dex || {})) {
    if (e.caught > 0 && (!best || (e.first?.at ?? Infinity) < best.at)) best = { id: Number(id), at: e.first?.at ?? Infinity };
  }
  return best?.id || null;
}

function Breakdown({ lv }) {
  const { species, games, shiny, regions } = lv.parts;
  const rows = [
    [t('dex.ptSpecies', 'New species'), t('dex.ptEach', '{n} points each', { n: DEX_POINTS.species }), species],
    [t('dex.ptGame', 'The same species in another game'), t('dex.ptEach', '{n} points each', { n: DEX_POINTS.game }), games],
    [t('dex.ptShiny', 'First shiny of a species'), t('dex.ptEach', '{n} points each', { n: DEX_POINTS.shiny }), shiny],
    [t('dex.ptRegion', 'Part of a region completed'), REGION_STEPS.map(([part, p]) => t('dex.ptRegionStep', '{pct}%: {n}', { pct: part * 100, n: n0(p) })).join(', '), regions],
  ];
  return html`<div class="stack-l">
    <table class="lv-table">
      <thead><tr><th>${t('dex.ptHow', 'What counts')}</th><th>${t('dex.ptYours', 'Yours')}</th><th>${t('dex.points', 'Points')}</th></tr></thead>
      <tbody>${rows.map(([name, rule, p]) => html`<tr><td><b>${name}</b><small>${rule}</small></td><td>${n0(p.n)}</td><td>${n0(p.points)}</td></tr>`)}</tbody>
      <tfoot><tr><td>${t('dex.statTotal', 'Total')}</td><td></td><td>${n0(lv.points)}</td></tr></tfoot>
    </table>
    <p class="muted small">${t('dex.ptEventNote', 'Pokémon that were only given away at events count as species, but you don’t need them to complete a region.')}</p>
    <div class="stack-s"><h3>${t('dex.ranks', 'Ranks')}</h3>
      <ol class="rank-list">${RANKS.map((r) => html`<li class=${lv.level >= r.level ? 'got' : ''}><${RankBadge} rank=${r} got=${lv.level >= r.level} />
        <b>${rankName(r.id)}</b><span>${lv.level >= r.level ? t('dex.rankGot', 'Reached') : t('dex.rankAt', '{n} points', { n: n0(pointsAt(r.level)) })}</span></li>`)}</ol></div>
  </div>`;
}

/** El carné: rango, nivel, barra hasta el siguiente y las medallas de rango. `art` = el sprite del compañero. */
export function DexCard({ lv, totals, art }) {
  const [open, setOpen] = useState(false);
  if (!lv) return null;
  const rank = rankOf(lv.level);
  const next = nextRank(lv.level);
  const span = lv.next === null ? 1 : lv.next - lv.start;
  const pct = lv.next === null ? 100 : Math.floor(((lv.points - lv.start) / span) * 100);
  const toNext = lv.next === null ? t('dex.levelMax', 'Highest level reached')
    : t('dex.toNext', '{n} points to level {lv}', { n: n0(lv.next - lv.points), lv: lv.level + 1 });
  return html`<section class="lv-card" style=${`--rk:${RANK_COLOR[rank.id]}`} aria-label=${t('dex.level', 'Pokédex level')}>
    <div class="lv-art">${art}</div>
    <div class="lv-mid">
      <div class="lv-row"><h2>${rankName(rank.id)}</h2><span class="lv-num">${levelText(lv.level)}</span></div>
      <div class="lv-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow=${pct} aria-valuetext=${toNext}><i style=${`width:${pct}%`}></i></div>
      <div class="lv-row"><span>${toNext}</span>
        <span>${t('dex.caughtSeen', '{caught} caught, {seen} seen', { caught: n0(totals?.caught || 0), seen: n0(totals?.seen || 0) })}</span></div>
      ${next && html`<span class="lv-next">${t('dex.nextRank', 'Next rank: {rank}, at level {lv}', { rank: rankName(next.id), lv: next.level })}</span>`}
    </div>
    <div class="lv-side">
      <ol class="lv-ranks" aria-label=${t('dex.ranks', 'Ranks')}>${RANKS.map((r) => html`<li title=${`${rankName(r.id)}, ${levelText(r.level)}`}>
        <span class="sr-only">${rankName(r.id)}, ${levelText(r.level)}${lv.level >= r.level ? `, ${t('dex.rankGot', 'Reached')}` : ''}</span><${RankBadge} rank=${r} got=${lv.level >= r.level} /></li>`)}</ol>
      <button type="button" class="btn small" onClick=${() => setOpen(true)}>${t('dex.howPoints', 'How to earn points')}</button>
    </div>
    <${Modal} open=${open} onClose=${() => setOpen(false)} title=${t('dex.level', 'Pokédex level')}>${open && html`<${Breakdown} lv=${lv} />`}<//>
  </section>`;
}

/** El aviso al subir de nivel (dentro de TrophyToasts, web/views/trophies.mjs). `up` = { from, to }. */
export function LevelToast({ up, onClick }) {
  const rank = rankOf(up.to);
  const newRank = rank.id !== rankOf(up.from).id;
  return html`<button type="button" class="trophy-toast lv-toast" style=${`--rc:${RANK_COLOR[rank.id]}`} onClick=${onClick}>
    <span class="tt-glow" aria-hidden="true"></span>
    <${RankBadge} rank=${{ ...rank, level: up.to }} got=${true} />
    <span class="tt-text">
      <span class="tt-kicker">${newRank ? t('dex.rankUp', 'New Pokédex rank') : t('dex.levelUp', 'Pokédex level up')}</span>
      <b>${newRank ? rankName(rank.id) : t('dex.levelN', 'Level {lv}', { lv: up.to })}</b>
      <span class="tt-desc">${up.to >= MAX_LEVEL ? t('dex.levelMax', 'Highest level reached') : t('dex.levelFromTo', 'From level {from} to {to}', up)}</span>
    </span>
  </button>`;
}
