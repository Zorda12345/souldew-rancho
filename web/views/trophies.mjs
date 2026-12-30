// Trophies: the Pokédex across every run, the achievements and the medal case – plus the unlock toast.
// Everything is computed by the server from the run docs (server/lib/trophies.mjs); this page only shows it.
import { html, useState } from '/vendor/htm-preact.mjs';
import { useApp, Modal } from '../lib/ui.mjs';
import { Icon } from '../lib/icons.mjs';
import { t, currentLang } from '../lib/i18n.mjs';
import { useTrophies } from '../lib/trophies.mjs';
import { Pokedex } from './pokedex.mjs'; // fork: cuadrícula animada y ficha a página completa
import { LevelToast } from './dexcard.mjs';
import { Medal } from '../lib/medals.mjs';
import { achText, catLabel, rarityLabel, tierLabel, medalName, medalHow } from '../lib/trophytexts.mjs';
import { GENERATIONS, SUPPORTED_MAX, CATEGORIES, TIERS, POINTS } from '/shared/trophies.mjs';

const day = (at) => (at ? new Intl.DateTimeFormat(currentLang(), { dateStyle: 'medium' }).format(at) : '');
const ACH_ICON = {
  firstRun: 'play', runs10: 'reset', allGens: 'globe', level100: 'fast', firstEvolution: 'fast', evolutions25: 'fast', firstBadge: 'badge', badges8: 'badge',
  badges16: 'badge', badges50: 'badge', firstWin: 'trophy', winSoulLink: 'trophy', winNuzlocke: 'trophy', wins5: 'trophy', hardcoreWin: 'crown',
  firstCatch: 'ball', catches50: 'ball', catches250: 'ball', seen100: 'eye', firstShiny: 'star', shiny5: 'star', jealous: 'star', legendary: 'crown', legendary5: 'crown',
  oneHp: 'heart', cleanBadge: 'check', cleanFour: 'check', deathlessWin: 'crown', underdog: 'bolt', underdog3: 'bolt',
  soulTwins: 'link', telepathy: 'link', groupLink: 'user', fellowship: 'user', carried: 'user', atlas: 'user', notMe: 'user',
  randoStart: 'dice', rando10: 'dice', randoWin: 'dice', randoLegend: 'crown', randoDex: 'dice', randoHack: 'dice', bothWorlds: 'globe',
  cemetery: 'grave', lavender: 'grave', bloodbath: 'grave', doubleTrouble: 'grave', starterDown: 'grave', tooSoon: 'grave', glowUp: 'grave',
  speedrun: 'clock', nightOwl: 'clock', tenthTime: 'reset', candyCrush: 'candy', nameGame: 'user', butterfingers: 'ball', zubat: 'ball',
  miltank: 'grave', garchomp: 'grave', kaboom: 'bolt', teleport: 'eye', roamer: 'eye', shinyDown: 'star', gyarados: 'star', feebas: 'ball', helix: 'crown', birdJesus: 'crown', tooMuchWater: 'globe',
  bidoof: 'crown', skillIssue: 'close', rival: 'user', magikarp: 'grave', rattata: 'grave', nuzlose: 'reset', starterTrio: 'ball', eevee: 'star',
};
const CAT_ICON = { journey: 'map', collection: 'ball', skill: 'bolt', soullink: 'link', randomizer: 'dice', fun: 'heart' };

/** The rarity-coloured tile of an achievement. */
function AchIcon({ a, size = 22 }) {
  const shown = a.ok || !a.hidden;
  return html`<span class=${`ach-icon r-${a.rarity} ${a.ok ? 'got' : ''}`} aria-hidden="true">
    <${Icon} name=${shown ? ACH_ICON[a.id] || CAT_ICON[a.cat] : 'lock'} size=${size} /></span>`;
}

// ---- achievements --------------------------------------------------------------------

function AchCard({ a }) {
  const secret = a.hidden && !a.ok;
  const { name, desc } = achText(a.id, a.target);
  const pct = Math.round((a.n / a.target) * 100);
  return html`<article class=${`ach-card r-${a.rarity} ${a.ok ? 'got' : 'open'} ${secret ? 'secret' : ''}`}>
    <${AchIcon} a=${a} />
    <div class="ach-text">
      <h3>${secret ? t('trophy.secret', 'Secret achievement') : name}</h3>
      <p>${secret ? t('trophy.secretText', 'Keep playing – you’ll know it when it happens.') : desc}</p>
      <div class="ach-foot">
        <span class=${`rarity r-${a.rarity}`}>${rarityLabel(a.rarity)}</span>
        <span class="faint tiny num">${t('trophy.points', '{n} pts', { n: POINTS[a.rarity] })}</span>
        <span class="spacer"></span>
        ${a.ok ? html`<span class="ach-date"><${Icon} name="check" size=${12} />${day(a.at)}</span>`
          : a.target > 1 && !secret ? html`<span class="ach-prog" role="meter" aria-valuemin="0" aria-valuemax=${a.target} aria-valuenow=${a.n} aria-label=${t('trophy.progress', 'Progress')}>
              <i class="ach-bar"><i style=${`width:${pct}%`}></i></i><span class="num">${a.n}/${a.target}</span></span>` : null}
      </div>
    </div>
  </article>`;
}

function Achievements({ tr }) {
  const [cat, setCat] = useState('all');
  const [show, setShow] = useState('all');
  const list = tr.achievements || [];
  const shown = list.filter((a) => (cat === 'all' || a.cat === cat) && (show === 'all' || (show === 'got' ? a.ok : !a.ok)));
  const recent = list.filter((a) => a.ok).sort((a, b) => (b.at || 0) - (a.at || 0)).slice(0, 4);
  const order = (a) => (a.ok ? 0 : a.target > 1 && a.n > 0 ? 1 : a.hidden ? 3 : 2);
  const sorted = [...shown].sort((a, b) => order(a) - order(b) || (a.ok && b.ok ? (b.at || 0) - (a.at || 0) : 0));
  return html`<div class="stack-l">
    ${recent.length > 0 && html`<section class="ach-recent" aria-label=${t('trophy.recent', 'Recently unlocked')}>
      <h3 class="eyebrow">${t('trophy.recent', 'Recently unlocked')}</h3>
      <div class="ach-recent-row">${recent.map((a) => html`<div class=${`ach-mini r-${a.rarity}`}><${AchIcon} a=${a} size=${18} />
        <div><b>${achText(a.id, a.target).name}</b><span class="faint tiny">${rarityLabel(a.rarity)} · ${day(a.at)}</span></div></div>`)}</div>
    </section>`}
    <div class="ach-cats" role="group" aria-label=${t('trophy.category', 'Category')}>
      <button type="button" class=${`cat-chip ${cat === 'all' ? 'on' : ''}`} aria-pressed=${cat === 'all'} onClick=${() => setCat('all')}>
        <b>${t('trophy.all', 'All')}</b><span class="num">${list.filter((a) => a.ok).length}/${list.length}</span></button>
      ${CATEGORIES.map((c) => {
        const l = list.filter((a) => a.cat === c);
        const m = (tr.medals || []).find((x) => x.id === `cat-${c}`);
        return html`<button type="button" class=${`cat-chip ${cat === c ? 'on' : ''}`} aria-pressed=${cat === c} onClick=${() => setCat(cat === c ? 'all' : c)}>
          <${Medal} kind=${c} tier=${m?.tier >= 0 ? TIERS[m.tier] : null} size=${18} shine=${false} />
          <b>${catLabel(c)}</b><span class="num">${l.filter((a) => a.ok).length}/${l.length}</span></button>`;
      })}
      <span class="spacer"></span>
      <div class="seg" role="group" aria-label=${t('dex.filter', 'Show')}>
        ${[['all', t('dex.fAll', 'All')], ['got', t('trophy.fGot', 'Unlocked')], ['open', t('trophy.fOpen', 'Locked')]].map(([k, l]) => html`<button type="button" class=${show === k ? 'on' : ''} aria-pressed=${show === k} onClick=${() => setShow(k)}>${l}</button>`)}
      </div>
    </div>
    <div class="ach-grid">${sorted.map((a) => html`<${AchCard} key=${a.id} a=${a} />`)}</div>
  </div>`;
}

// ---- medal case ----------------------------------------------------------------------

function medalInfo(m) {
  const g = m.kind === 'dex' ? GENERATIONS.find((x) => x.gen === m.gen) : null;
  return g ? { ...m, from: g.from, to: g.to } : m;
}

function MedalSlot({ m, big, onOpen }) {
  const tier = m.tier >= 0 ? TIERS[m.tier] : null;
  const next = m.steps.find((s, i) => i > m.tier && s > m.value);
  return html`<button type="button" class=${`medal-slot ${big ? 'big' : ''} ${tier ? `got t-${tier}` : 'empty'}`} onClick=${() => onOpen(m)}
    aria-label=${`${medalName(m)} – ${tier ? tierLabel(tier) : t('medal.none', 'not earned yet')}`}>
    <span class="medal-cushion"><${Medal} kind=${m.kind === 'category' ? m.cat : m.kind} gen=${m.gen} tier=${tier} size=${big ? 104 : 66} /></span>
    <b class="medal-name">${medalName(m)}</b>
    <span class=${`medal-tier ${tier ? `t-${tier}` : ''}`}>${tier ? tierLabel(tier) : t('medal.none', 'not earned yet')}</span>
    <span class="medal-next faint tiny num">${next !== undefined ? t('medal.next', '{n}/{of} → {tier}', { n: m.value, of: next, tier: tierLabel(TIERS[m.steps.indexOf(next)]) }) : t('medal.maxed', 'Top tier')}</span>
  </button>`;
}

function MedalCase({ tr }) {
  const [open, setOpen] = useState(null);
  const ms = (tr.medals || []).map(medalInfo);
  const champ = ms.find((m) => m.kind === 'champion');
  const cats = ms.filter((m) => m.kind === 'category');
  const dex = ms.filter((m) => m.kind === 'dex');
  const earned = ms.filter((m) => m.tier >= 0).length;
  return html`<div class="case">
    <div class="case-lid"><span class="case-plate">${t('medal.caseTitle', 'Medal case')}</span><span class="case-count num">${t('medal.earned', '{n} of {all} earned', { n: earned, all: ms.length })}</span></div>
    <div class="case-felt">
      ${champ && html`<div class="case-row champ"><${MedalSlot} m=${champ} big onOpen=${setOpen} /></div>`}
      <h3 class="case-label">${t('medal.trophyRow', 'Trophy medals')}</h3>
      <div class="case-row">${cats.map((m) => html`<${MedalSlot} key=${m.id} m=${m} onOpen=${setOpen} />`)}</div>
      <h3 class="case-label">${t('medal.dexRow', 'Pokédex medals')}</h3>
      <div class="case-row">${dex.map((m) => html`<${MedalSlot} key=${m.id} m=${m} onOpen=${setOpen} />`)}</div>
    </div>
    <${Modal} open=${!!open} onClose=${() => setOpen(null)} title=${open ? medalName(open) : ''}>
      ${open && html`<div class="stack">
        <p class="muted">${medalHow(open)}</p>
        <ol class="tier-ladder">${TIERS.map((tier, i) => html`<li class=${`${i <= open.tier ? 'got' : ''} t-${tier}`}>
          <${Medal} kind=${open.kind === 'category' ? open.cat : open.kind} gen=${open.gen} tier=${i <= open.tier ? tier : null} size=${40} shine=${false} />
          <b>${tierLabel(tier)}</b><span class="num">${Math.min(open.value, open.steps[i])}/${open.steps[i]}</span>
          ${i <= open.tier && html`<${Icon} name="check" size=${14} />`}
        </li>`)}</ol>
      </div>`}
    <//>
  </div>`;
}

// ---- the page --------------------------------------------------------------------------

export function TrophiesView() {
  const { route, navigate } = useApp();
  const tr = useTrophies();
  const tab = ['dex', 'ach', 'medals'].includes(route.params.tab) ? route.params.tab : 'ach';
  const got = (tr?.achievements || []).filter((a) => a.ok);
  const points = got.reduce((s, a) => s + (POINTS[a.rarity] || 0), 0);
  const medalsEarned = (tr?.medals || []).filter((m) => m.tier >= 0).length;
  return html`<div class="trophies">
    <div class="topbar"><h1>${t('trophy.title', 'Trophies')}</h1></div>
    <div class="trophy-nav" role="tablist" data-pad-tabs>${[
      ['ach', 'trophy', t('trophy.tabAch', 'Achievements'), tr ? `${got.length}/${tr.achievements?.length || 0}` : ''],
      ['dex', 'ball', t('trophy.tabDex', 'Pokédex'), tr ? `${tr.totals?.caught || 0}/${SUPPORTED_MAX}` : ''],
      ['medals', 'badge', t('trophy.tabMedals', 'Medals'), tr ? `${medalsEarned}/${tr.medals?.length || 0}` : ''],
    ].map(([k, icon, label, count]) => html`<button type="button" role="tab" key=${k} aria-selected=${tab === k} class=${`tn-${k} ${tab === k ? 'on' : ''}`} onClick=${() => navigate('trophies', { tab: k })}>
        <span class="tn-icon"><${Icon} name=${icon} size=${22} /></span>
        <span class="tn-label">${label}</span>
        ${count && html`<span class="tn-count num">${count}</span>`}
      </button>`)}</div>
    ${!tr ? html`<div class="panel trophy-loading"><span class="faint">${t('trophy.loading', 'Counting your runs …')}</span></div>` : html`
      ${tab !== 'dex' && html`<div class="trophy-card">
        <div class="tc-stat"><b class="num">${tr.totals?.caught || 0}<small>/${SUPPORTED_MAX}</small></b><span>${t('trophy.statCaught', 'species caught')}</span></div>
        <div class="tc-stat"><b class="num">${tr.totals?.seen || 0}</b><span>${t('trophy.statSeen', 'seen')}</span></div>
        <div class="tc-stat"><b class="num">${got.length}<small>/${tr.achievements?.length || 0}</small></b><span>${t('trophy.statAch', 'achievements')}</span></div>
        <div class="tc-stat"><b class="num">${medalsEarned}</b><span>${t('trophy.statMedals', 'medals')}</span></div>
        <div class="tc-stat score"><b class="num">${points.toLocaleString(currentLang())}</b><span>${t('trophy.statPoints', 'trophy points')}</span></div>
      </div>`}
      ${tab === 'dex' && html`<${Pokedex} tr=${tr} />`}
      ${tab === 'ach' && html`<${Achievements} tr=${tr} />`}
      ${tab === 'medals' && html`<${MedalCase} tr=${tr} />`}`}
  </div>`;
}

// ---- unlock toast ----------------------------------------------------------------------

/**
 * The unlock toast: a plate that drops in at the top, one per new achievement (no sound). A click opens the
 * achievements. `items`: [{ key, a }] – the caller removes them (dismiss).
 */
export function TrophyToasts({ items, dismiss, navigate }) {
  return html`<div class="trophy-toasts" role="status" aria-live="polite">
    ${items.map(({ key, a, levelUp }) => {
      if (levelUp) return html`<${LevelToast} key=${key} up=${levelUp} onClick=${() => { dismiss(key); navigate('trophies', { tab: 'dex' }); }} />`;
      const { name, desc } = achText(a.id, a.target);
      return html`<button type="button" key=${key} class=${`trophy-toast r-${a.rarity}`} onClick=${() => { dismiss(key); navigate('trophies', { tab: 'ach' }); }}>
        <span class="tt-glow" aria-hidden="true"></span>
        <${AchIcon} a=${{ ...a, ok: true }} size=${26} />
        <span class="tt-text">
          <span class="tt-kicker">${t('trophy.unlocked', 'Achievement unlocked')}</span>
          <b>${name}</b>
          <span class="tt-desc">${desc}</span>
        </span>
        <span class=${`rarity r-${a.rarity}`}>${rarityLabel(a.rarity)}<br /><span class="num">+${POINTS[a.rarity]}</span></span>
      </button>`;
    })}
  </div>`;
}
