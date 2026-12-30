// Fork: la Pokédex de Trofeos: cuadrícula con sprites animados y ficha a página completa (#/trophies?tab=dex&mon=390).
// Las capturas las calcula el servidor (shared/trophies.mjs buildDex); las fichas salen de shared/data/dex.json y las
// descripciones de cada juego de /api/dex/texts (server/lib/dextext.mjs).
import { html, useState, useEffect, useMemo, useRef } from '/vendor/htm-preact.mjs';
import { useApp, Types } from '../lib/ui.mjs';
import { Icon } from '../lib/icons.mjs';
import { api } from '../lib/api.mjs';
import { t, currentLang } from '../lib/i18n.mjs';
import { speciesName, baseTypes, typeLabel, pokeapi, gameById, hackById, gameTitle } from '../lib/data.mjs';
import { DexCard } from './dexcard.mjs';
import { RegionScene } from './dexrewards.mjs';
import { hasReward } from '/shared/dexlevel.mjs';
import { catchableForms } from '/shared/dexforms.mjs';
import { GENERATIONS, SUPPORTED_MAX, MAX_SPECIES, obtainable } from '/shared/trophies.mjs';
import { dexSheet, evolutionLine, versionOfGame, versionName } from '/shared/dex.mjs';

const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX'];
const REGION_COLOR = ['', '#e0584c', '#d9ac3c', '#45b07c', '#6f9fd8', '#a5a8b5', '#5a86e8', '#ee8f45', '#d76a9c', '#a07be0'];
const TYPES = ['normal', 'fire', 'water', 'grass', 'electric', 'ice', 'fighting', 'poison', 'ground', 'flying', 'psychic', 'bug', 'rock', 'ghost', 'dragon', 'dark', 'steel', 'fairy'];
const UNKNOWN = '?????';
const PERSON_M = 1.7;
const pad = (id) => `#${String(id).padStart(4, '0')}`;
const day = (at) => (at ? new Intl.DateTimeFormat(currentLang(), { dateStyle: 'medium' }).format(at) : '');
const num = (n, digits = 1) => n.toLocaleString(currentLang(), { maximumFractionDigits: digits });
const regionName = (g) => (g?.gen === 5 ? t('dex.unova', 'Unova') : g?.region || '');
const genOf = (id) => GENERATIONS.find((g) => id >= g.from && id <= g.to);
const still = () => !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

// ---- datos de las fichas -------------------------------------------------------------

let dexData = null;
let dexLoading = null;
/** shared/data/dex.json: se pide una vez, al abrir la Pokédex. */
function useDexData() {
  const [data, setData] = useState(dexData);
  useEffect(() => {
    if (data) return undefined;
    let on = true;
    dexLoading ||= fetch('/shared/data/dex.json').then((r) => r.json()).then((d) => { dexData = d; }).catch(() => { dexLoading = null; });
    dexLoading.then(() => on && setData(dexData));
    return () => { on = false; };
  }, []);
  return data;
}

/** 'Platino' para un juego conocido; el nombre del hack si lo es. */
function gameName(data, gameId) {
  const v = versionOfGame(data, gameId);
  return (v && versionName(data, v, currentLang())) || hackById(gameId)?.name || gameTitle(gameById(gameId)) || gameId || '';
}

// ---- sprites -------------------------------------------------------------------------

function stateOf(e, id) {
  if (!obtainable(id)) return 'locked';
  if (e?.caught) return 'caught';
  if (e && e.seenAt !== null && e.seenAt !== undefined) return 'seen';
  return 'unknown';
}
const known = (st) => st === 'caught' || st === 'seen';

/** Direcciones de un sprite, de la mejor a la de reserva. `id` puede ser una forma ('10007', '201-b'). */
function sprites(id, { shiny = false, animated = true } = {}) {
  const s = shiny ? 'shiny' : '';
  const flat = `/sprites/${shiny ? 'shiny' : 'default'}/${id}.png`;
  return animated && !still() ? [`/sprites/gen5anim${s}/${id}.gif`, `/sprites/showdown${s}/${id}.gif`, flat] : [flat];
}

/** Un sprite a escala entera (píxel nítido) dentro de una caja de `box` px; si no carga, prueba el siguiente. */
function Mon({ srcs, box, scale = 1, alt = '' }) {
  const [i, setI] = useState(0);
  const [w, setW] = useState(null);
  const fit = (ev) => {
    const { naturalWidth: nw, naturalHeight: nh } = ev.currentTarget;
    const max = Math.max(nw, nh) || 1;
    const k = max > box ? box / max : Math.min(scale, Math.floor(box / max));
    setW(Math.round(nw * k));
  };
  if (i >= srcs.length) return html`<span class="mon-missing" role=${alt ? 'img' : undefined} aria-label=${alt || undefined}>?</span>`;
  return html`<img key=${srcs[i]} class="pixel mon" src=${srcs[i]} alt=${alt} loading="lazy" decoding="async" style=${w ? `width:${w}px` : ''}
    onLoad=${fit} onError=${() => setI(i + 1)} />`;
}

const hideBroken = (ev) => { ev.currentTarget.style.display = 'none'; };
const Cover = ({ gameId }) => html`<img class="dex-cover" src=${`/covers/${gameId}.png`} alt="" loading="lazy" onError=${hideBroken} />`;

// ---- cuadrícula ----------------------------------------------------------------------

function DexCell({ id, e, on, onPick, data }) {
  const st = stateOf(e, id);
  const name = known(st) ? speciesName(id) : UNKNOWN;
  const games = e?.games || [];
  const label = [`${pad(id)} ${known(st) ? name : ''}`.trim(),
    { caught: t('dex.caught', 'caught'), seen: t('dex.seen', 'seen'), unknown: t('dex.unknown', 'not seen yet'), locked: t('dex.locked', 'not in souldew’s games yet') }[st],
    games.map((g) => gameName(data, g)).join(', ')].filter(Boolean).join(' – ');
  return html`<button type="button" class=${`dex-cell ${st} ${on ? 'on' : ''}`} onClick=${() => onPick(id)} aria-label=${label} title=${label} data-id=${id}>
    <span class="dex-no">${pad(id)}</span>
    <span class="dex-art"><${Mon} key=${st} srcs=${sprites(id, { animated: st === 'caught' })} box=${76} /></span>
    <span class="dex-name">${name}</span>
    <span class="dex-games">${games.slice(0, 4).map((g) => html`<${Cover} key=${g} gameId=${g} />`)}${games.length > 4 && html`<b>+${games.length - 4}</b>`}</span>
    <span class="dex-marks">
      ${st === 'caught' && catchableForms(id).length > 0 && html`<span class="dex-mark forms" title=${t('dex.formsCaught', 'Forms: {n} of {total} caught', { n: e.forms?.length || 0, total: catchableForms(id).length })}>${e.forms?.length || 0}/${catchableForms(id).length}</span>`}
      ${e?.shiny > 0 && html`<span class="dex-mark shiny" title=${t('dex.shinyCaught', 'Shiny caught')}><${Icon} name="star" size=${11} /></span>`}
      ${e?.died > 0 && html`<span class="dex-mark died" title=${t('dex.diedN', '{n} died|{n} died', { n: e.died, count: e.died })}><${Icon} name="grave" size=${11} /></span>`}
      ${st === 'locked' && html`<span class="dex-mark lock"><${Icon} name="lock" size=${11} /></span>`}
    </span>
  </button>`;
}

/** Las formas de una especie capturada: las que se pueden capturar (en gris las que faltan) y las demás. */
function Forms({ id, e, sheet, form, setForm }) {
  const can = catchableForms(id);
  const got = new Set(e.forms || []);
  const nameOf = Object.fromEntries(sheet.forms.map((f) => [f.sprite, f.name]));
  nameOf[id] = id === 201 ? 'A' : t('dex.formBase', 'Usual form');
  const others = sheet.forms.filter((f) => !can.includes(f.sprite));
  const tile = (key, st) => {
    const label = `${nameOf[key]}${st ? `, ${st === 'caught' ? t('dex.caught', 'caught') : t('dex.formMissing', 'not caught')}` : ''}`;
    return html`<button type="button" key=${key} class=${`ds-tile ${st} ${(form || String(id)) === key ? 'on' : ''}`} aria-pressed=${(form || String(id)) === key} aria-label=${label} title=${label}
      onClick=${() => setForm(form === key || key === String(id) ? null : key)}><span class="dex-art"><${Mon} srcs=${sprites(key, { animated: st !== 'missing' })} box=${60} /></span><small>${nameOf[key]}</small></button>`;
  };
  return html`${can.length > 0 && html`<section><h3>${t('dex.formsCaught', 'Forms: {n} of {total} caught', { n: got.size, total: can.length })}</h3>
      <div class="ds-tiles ds-forms">${can.map((key) => tile(key, got.has(key) ? 'caught' : 'missing'))}</div>
      ${got.size === 0 && html`<p class="dd-note">${t('dex.formsUnknown', 'You caught it before souldew noted forms. Open that run again and yours shows up here.')}</p>`}</section>`}
    ${others.length > 0 && html`<section><h3>${t('dex.forms', 'Other forms')}</h3>
      <div class="ds-tiles ds-forms">${others.map((f) => tile(f.sprite, ''))}</div>
      <p class="dd-note">${t('dex.formsOther', 'These only exist in battle, at events or in games souldew doesn’t play, so they don’t count.')}</p></section>`}`;
}

function GenRail({ tr, gen, setGen }) {
  const per = Object.fromEntries((tr.totals?.perGen || []).map((g) => [g.gen, g]));
  const caught = tr.totals?.caught || 0;
  const pct = (a, b) => `width:${b ? Math.round((a / b) * 100) : 0}%`;
  return html`<div class="dex-gens" role="group" aria-label=${t('dex.generation', 'Generation')}>
    <button type="button" class=${`gen-chip ${gen === 0 ? 'on' : ''}`} aria-pressed=${gen === 0} onClick=${() => setGen(0)}>
      <b>${t('dex.national', 'National')}</b><span>${caught}/${SUPPORTED_MAX}</span>
      <i class="gen-bar"><i style=${pct(caught, SUPPORTED_MAX)}></i></i></button>
    ${GENERATIONS.map((g) => {
      const p = per[g.gen];
      return html`<button type="button" key=${g.gen} class=${`gen-chip ${gen === g.gen ? 'on' : ''} ${p?.supported ? '' : 'locked'}`} style=${`--rg:${REGION_COLOR[g.gen]}`}
        aria-pressed=${gen === g.gen} onClick=${() => setGen(gen === g.gen ? 0 : g.gen)}
        title=${p?.supported ? t('dex.genRegion', 'Gen {gen} · {region}', { gen: ROMAN[g.gen], region: regionName(g) }) : t('dex.genLocked', 'Gen {gen} isn’t in souldew’s games yet', { gen: ROMAN[g.gen] })}>
        <b>${regionName(g)}</b><span>${p?.supported ? `${p.caught}/${p.total}` : html`<${Icon} name="lock" size=${11} />`}</span>
        <i class="gen-bar"><i style=${pct(p?.supported ? p.caught : 0, p?.total)}></i></i></button>`;
    })}
  </div>`;
}

// ---- la ficha ------------------------------------------------------------------------

/** Las descripciones de una especie: { s: 'load' | 'ok' | 'off', list }. */
function useTexts(id, wanted) {
  const [st, setSt] = useState({ s: 'load', list: [] });
  const [turn, setTurn] = useState(0);
  const lang = currentLang();
  useEffect(() => {
    if (!wanted) return undefined;
    let on = true;
    setSt({ s: 'load', list: [] });
    api.get(`/api/dex/texts/${id}?lang=${lang}`)
      .then((r) => on && setSt(r?.ok ? { s: 'ok', list: r.texts } : { s: 'off', list: [] }))
      .catch(() => on && setSt({ s: 'off', list: [] }));
    return () => { on = false; };
  }, [id, wanted, lang, turn]);
  return { ...st, retry: () => setTurn((n) => n + 1) };
}

function Entries({ id, data, games }) {
  const { s, list, retry } = useTexts(id, true);
  const mine = useMemo(() => new Set(games.map((g) => versionOfGame(data, g)).filter(Boolean)), [data, games]);
  const own = (x) => x.versions.some((v) => mine.has(v));
  const [pick, setPick] = useState(null);
  const at = pick ?? Math.max(0, list.findIndex(own));
  if (s === 'load') return html`<p class="ds-wait">${t('dex.entriesLoading', 'Fetching the entries of every game …')}</p>`;
  if (s === 'off') {
    return html`<p class="dd-note">${t('dex.entriesOffline', 'The entries couldn’t be fetched. They need internet the first time; after that they work offline.')}</p>
      <div><button type="button" class="btn small" onClick=${retry}>${t('err.retry', 'Try again')}</button></div>`;
  }
  if (!list.length) return html`<p class="dd-note">${t('dex.entriesNone', 'No game has an entry for this Pokémon in your language.')}</p>`;
  return html`<select value=${at} onChange=${(ev) => setPick(Number(ev.target.value))} aria-label=${t('dex.entryGame', 'Game of the entry')}>
      ${list.map((x, i) => html`<option value=${i}>${x.versions.map((v) => versionName(data, v, currentLang())).join(', ')}${own(x) ? ` (${t('dex.caughtHere', 'caught here')})` : ''}</option>`)}
    </select>
    <p class="ds-entry" aria-live="polite">${list[at]?.text}</p>`;
}

function Facts({ sheet }) {
  const names = pokeapi()?.abilities;
  const ability = (a) => names?.[currentLang()]?.[a] || names?.en?.[a] || '';
  const female = sheet.gender * 12.5;
  const growth = { 1: t('dex.growSlow', 'Slow'), 2: t('dex.growMedium', 'Medium'), 3: t('dex.growFast', 'Fast'), 4: t('dex.growMediumSlow', 'Medium slow'),
    5: t('dex.growErratic', 'Erratic'), 6: t('dex.growFluctuating', 'Fluctuating') }[sheet.growth];
  const rows = [
    [t('dex.category', 'Category'), sheet.genus],
    [t('dex.height', 'Height'), `${num(sheet.height)} m`],
    [t('dex.weight', 'Weight'), `${num(sheet.weight)} kg`],
    [t('dex.abilities', 'Abilities'), [...sheet.abilities.map(ability), ...sheet.hidden.map((a) => t('dex.hiddenAbility', '{name} (hidden)', { name: ability(a) }))]],
    [t('dex.gender', 'Gender'), sheet.gender < 0 ? t('dex.genderless', 'Genderless')
      : [t('dex.malePct', '{n}% male', { n: num(100 - female) }), t('dex.femalePct', '{n}% female', { n: num(female) })]],
    [t('dex.eggGroups', 'Egg groups'), sheet.eggs],
    [t('dex.hatch', 'Egg cycles'), sheet.hatch],
    [t('dex.catchRate', 'Catch rate'), t('dex.catchRateOf', '{n} of 255', { n: sheet.capture })],
    [t('dex.growth', 'Levels up'), growth],
  ];
  return html`<dl class="ds-facts">${rows.map(([k, v]) => html`<dt>${k}</dt><dd>${[].concat(v).map((x) => html`<span>${x}</span>`)}</dd>`)}</dl>`;
}

function Stats({ id }) {
  const s = pokeapi()?.baseStats?.[id];
  if (!s?.length) return null;
  const names = [t('dex.statHp', 'HP'), t('dex.statAtk', 'Attack'), t('dex.statDef', 'Defense'), t('dex.statSpa', 'Sp. Atk'), t('dex.statSpd', 'Sp. Def'), t('dex.statSpe', 'Speed')];
  return html`<dl class="ds-stats">
    ${s.map((v, i) => html`<dt>${names[i]}</dt><dd><b>${v}</b><i aria-hidden="true"><i style=${`width:${Math.min(100, v / 2)}%;background:hsl(${Math.min(160, v * 1.15)} 50% 60%)`}></i></i></dd>`)}
    <dt>${t('dex.statTotal', 'Total')}</dt><dd><b>${s.reduce((a, b) => a + b, 0)}</b></dd>
  </dl>`;
}

function howText(how) {
  if (!how) return t('dex.evoBase', 'First stage');
  if (how.by === 'level') return t('dex.lv', 'Lv. {lv}', { lv: how.level });
  if (how.by === 'item') return how.item || t('dex.evoOther', 'Special');
  if (how.by === 'trade') return how.item ? t('dex.evoTradeItem', 'Trade with {item}', { item: how.item }) : t('dex.evoTrade', 'Trade');
  if (how.by === 'happiness') {
    return how.time === 'day' ? t('dex.evoHappyDay', 'Friendship, by day') : how.time === 'night' ? t('dex.evoHappyNight', 'Friendship, by night') : t('dex.evoHappy', 'Friendship');
  }
  return t('dex.evoOther', 'Special');
}

function Evolutions({ id, data, dex, open }) {
  const line = evolutionLine(data, pokeapi()?.evolvesFrom, id, currentLang());
  if (line.length < 2) return html`<p class="dd-note">${t('dex.evoNone', 'It doesn’t evolve.')}</p>`;
  return html`<div class="ds-tiles">${line.map((x) => {
    const st = stateOf(dex[x.id], x.id);
    const name = known(st) ? speciesName(x.id) : UNKNOWN;
    return html`<button type="button" key=${x.id} class=${`ds-tile ${st} ${x.id === id ? 'on' : ''}`} aria-current=${x.id === id ? 'true' : undefined} onClick=${() => open(x.id)}>
      <span class="dex-art"><${Mon} key=${`${x.id}${st}`} srcs=${sprites(x.id, { animated: st === 'caught' })} box=${68} /></span>
      <b>${name}</b><small>${howText(x.how)}</small></button>`;
  })}</div>`;
}

/** Recorta los márgenes transparentes de un sprite para que su altura sea la del Pokémon. */
function trimmed(img) {
  const c = document.createElement('canvas');
  c.width = img.naturalWidth;
  c.height = img.naturalHeight;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, 0, 0);
  const { data: px } = g.getImageData(0, 0, c.width, c.height);
  let [x0, y0, x1, y1] = [c.width, c.height, -1, -1];
  for (let y = 0; y < c.height; y++) {
    for (let x = 0; x < c.width; x++) {
      if (!px[(y * c.width + x) * 4 + 3]) continue;
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    }
  }
  if (x1 < 0) return null;
  const out = document.createElement('canvas');
  out.width = x1 - x0 + 1;
  out.height = y1 - y0 + 1;
  out.getContext('2d').drawImage(c, -x0, -y0);
  return out.toDataURL();
}

function SizeCompare({ id, height }) {
  const [src, setSrc] = useState(null);
  useEffect(() => {
    let on = true;
    const img = new Image();
    img.onload = () => on && setSrc(trimmed(img));
    img.src = `/sprites/default/${id}.png`;
    return () => { on = false; };
  }, [id]);
  const k = 120 / Math.max(PERSON_M, height);
  const text = t('dex.sizeText', 'A person of {person} m next to {name}, {height} m', { person: num(PERSON_M), name: speciesName(id), height: num(height) });
  return html`<div class="ds-size" role="img" aria-label=${text}>
      <svg viewBox="0 0 40 100" style=${`height:${Math.max(3, PERSON_M * k)}px`}><circle cx="20" cy="9" r="9" /><path d="M8 21h24v35h-4v44h-7V62h-2v38h-7V56H8z" /></svg>
      ${src && html`<img class="pixel" src=${src} alt="" style=${`height:${Math.max(3, height * k)}px`} />`}
    </div><p class="ds-size-text">${text}</p>`;
}

/** Dónde lo has capturado: un bloque por juego con sus partidas. */
function CaughtIn({ e, data, runs, navigate }) {
  const live = new Set((runs || []).filter((r) => !r.archived).map((r) => r.id));
  const openRun = (h) => live.has(h.runId) && navigate(h.mode === 'nuzlocke' ? 'nuzlocke' : 'soullink', { run: h.runId });
  const n = e.games.length;
  return html`<section class="ds-games">
    <h3>${n ? t('dex.inGames', 'Caught in {n} game|Caught in {n} games', { n, count: n }) : t('dex.caughtTimes', 'Caught {n}×', { n: e.caught })}</h3>
    ${(n ? e.games : [undefined]).map((g) => html`<div class="ds-game" key=${g}>
      ${g && html`<div class="ds-game-head"><${Cover} gameId=${g} /><b>${gameName(data, g)}</b></div>`}
      <div class="dd-history"><ol>${e.history.filter((h) => !g || h.gameId === g).map((h) => html`<li class=${h.dead ? 'dead' : ''}>
        <button type="button" class="dd-run" onClick=${() => openRun(h)} disabled=${!live.has(h.runId)} title=${live.has(h.runId) ? t('dex.openRun', 'Open this run') : t('dex.runGone', 'This run was deleted')}>
          <b>${h.nickname || speciesName(h.as)}</b>
          <span>${[h.area === 'starter' ? t('area.starter', 'Starter') : h.areaName, h.level ? t('dex.lv', 'Lv. {lv}', { lv: h.level }) : '', h.evolved ? t('dex.evolvedFrom', 'evolved from {name}', { name: speciesName(h.as) }) : '', h.runName].filter(Boolean).join(', ')}</span>
        </button>
        <span class="dd-when">${h.dead ? html`<${Icon} name="grave" size=${12} />` : h.shiny ? html`<${Icon} name="star" size=${12} />` : ''}${day(h.at)}</span>
      </li>`)}</ol></div>
    </div>`)}
  </section>`;
}

function DexSheet({ id, dex, level, data, runs, navigate, open, back, ids }) {
  const e = dex[id];
  const st = stateOf(e, id);
  const lang = currentLang();
  const sheet = useMemo(() => (data ? dexSheet(data, id, lang) : null), [data, id, lang]);
  const [shiny, setShiny] = useState(false);
  const [form, setForm] = useState(null);
  const [cry, setCry] = useState('');
  const title = useRef(null);
  const audio = useRef(null);
  useEffect(() => {
    document.querySelector('.main')?.scrollTo(0, 0);
    globalThis.scrollTo?.(0, 0);
    title.current?.focus({ preventScroll: true });
    return () => audio.current?.pause();
  }, []);
  const gen = genOf(id);
  const name = known(st) ? speciesName(id) : UNKNOWN;
  const caught = st === 'caught';
  // dentro de lo filtrado; si se ha llegado desde fuera (una evolución de otra región), por número
  const i = ids.indexOf(id);
  const near = (d) => (i < 0 ? (id + d >= 1 && id + d <= MAX_SPECIES ? id + d : null) : ids[i + d] || null);
  const step = (d) => near(d) && open(near(d), true);
  const onKey = (ev) => {
    if (ev.altKey || ev.ctrlKey || ev.metaKey || /^(SELECT|INPUT)$/.test(ev.target.tagName)) return;
    if (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight') {
      ev.preventDefault();
      step(ev.key === 'ArrowLeft' ? -1 : 1);
    } else if (ev.key === 'Escape') back();
  };
  const playCry = () => {
    audio.current?.pause();
    const a = new Audio(`/cries/${id}.ogg`);
    a.volume = 0.35;
    audio.current = a;
    setCry('');
    a.play().catch((err) => { if (err?.name !== 'AbortError') setCry(t('dex.cryFailed', 'The cry couldn’t be fetched. It needs internet the first time.')); });
  };
  const note = {
    unknown: t('dex.unknownSheet', 'You haven’t met it yet. Once you see it, its name and types show up; once you catch it, everything else.'),
    seen: t('dex.seenSheet', 'You’ve met it, but it never joined your team. Catch it to open the whole entry.'),
    locked: t('dex.lockedText', 'Gen {gen} isn’t in any game souldew plays yet (it plays Gen 1–7). This Pokémon is listed for completeness – it becomes catchable once souldew supports its generation.', { gen: ROMAN[gen?.gen || 0] }),
  }[st];
  return html`<div class="ds" onKeyDown=${onKey}>
    <div class="ds-bar">
      <button type="button" class="btn" onClick=${back}>${t('dex.backToGrid', 'Back to the Pokédex')}</button>
      <span class="spacer"></span>
      <button type="button" class="btn" disabled=${!near(-1)} onClick=${() => step(-1)}>${t('dex.prev', 'Previous')}</button>
      <button type="button" class="btn" disabled=${!near(1)} onClick=${() => step(1)}>${t('dex.next', 'Next')}</button>
    </div>
    <article class=${`dex-detail ds-page screen ${st}`} style=${`--rg:${REGION_COLOR[gen?.gen || 0]}`}>
      <div class="ds-col">
        <div class="dd-head">
          <span class="dd-no">${pad(id)}</span>
          <h2 class="dd-name" ref=${title} tabindex="-1">${name}</h2>
          <span class="dd-gen">${t('dex.genRegion', 'Gen {gen} · {region}', { gen: ROMAN[gen?.gen || 0], region: regionName(gen) })}</span>
        </div>
        <div class="dd-stage">
          ${caught && hasReward(level, 'region') && html`<${RegionScene} gen=${gen?.gen} />`}
          <${Mon} key=${`${form || id}${shiny}${st}`} srcs=${sprites(form || id, { shiny, animated: caught })} box=${220} scale=${3} alt=${name} />
          ${caught && html`<button type="button" class=${`dd-shiny ${shiny ? 'on' : ''}`} onClick=${() => setShiny(!shiny)} aria-pressed=${shiny}
            aria-label=${t('dex.showShiny', 'Show the shiny colours')} title=${t('dex.showShiny', 'Show the shiny colours')}><${Icon} name="star" size=${14} /></button>`}
        </div>
        ${known(st) && html`<div class="dd-types"><${Types} types=${baseTypes(id, 9)} /></div>`}
        ${caught && html`<div class="ds-cry"><button type="button" class="btn small" onClick=${playCry}><${Icon} name="sound" size=${14} />${t('dex.cry', 'Hear its cry')}</button>
          ${cry && html`<p class="dd-note" role="status">${cry}</p>`}</div>`}
        ${caught && html`<${CaughtIn} e=${e} data=${data} runs=${runs} navigate=${navigate} />`}
      </div>
      ${!caught ? html`<div class="ds-col ds-closed"><p>${note}</p></div>`
        : !sheet ? html`<div class="ds-col"><p class="ds-wait">${t('common.loading', 'Loading …')}</p></div>` : html`
      <div class="ds-col">
        <section><h3>${t('dex.entry', 'Pokédex entry')}</h3><${Entries} key=${id} id=${id} data=${data} games=${e.games} /></section>
        <section><h3>${t('dex.facts', 'Details')}</h3><${Facts} sheet=${sheet} /></section>
      </div>
      <div class="ds-col">
        <section><h3>${t('dex.baseStats', 'Base stats')}</h3><${Stats} id=${id} /></section>
        <section><h3>${t('dex.evolution', 'Evolution')}</h3><${Evolutions} id=${id} data=${data} dex=${dex} open=${open} /></section>
        <section><h3>${t('dex.size', 'Size')}</h3><${SizeCompare} id=${id} height=${sheet.height} /></section>
        ${sheet.forms.length > 0 && html`<${Forms} id=${id} e=${e} sheet=${sheet} form=${form} setForm=${setForm} />`}
      </div>`}
    </article>
  </div>`;
}

// ---- la vista ------------------------------------------------------------------------

export function Pokedex({ tr }) {
  const { route, navigate } = useApp();
  const data = useDexData();
  const [q, setQ] = useState('');
  const [show, setShow] = useState('all');
  const [gen, setGen] = useState(0);
  const [type, setType] = useState('');
  const dex = tr.dex || {};
  const per = Object.fromEntries((tr.totals?.perGen || []).map((g) => [g.gen, g]));
  const mon = /^\d{1,4}$/.test(route.params.mon || '') && Number(route.params.mon) >= 1 && Number(route.params.mon) <= MAX_SPECIES ? Number(route.params.mon) : null;
  const last = useRef(null);
  const ids = useMemo(() => {
    const s = q.trim().toLowerCase();
    const n = Number(s.replace('#', ''));
    const out = [];
    for (let id = 1; id <= MAX_SPECIES; id++) {
      const st = stateOf(dex[id], id);
      if (gen && !(id >= GENERATIONS[gen - 1].from && id <= GENERATIONS[gen - 1].to)) continue;
      if (show === 'caught' && st !== 'caught') continue;
      if (show === 'seen' && st !== 'seen') continue;
      if (show === 'missing' && (st === 'caught' || st === 'locked')) continue;
      if (type && !baseTypes(id, 9).includes(type)) continue;
      if (s && !(n && n === id) && !speciesName(id).toLowerCase().includes(s)) continue;
      out.push(id);
    }
    return out;
  }, [dex, q, show, gen, type, currentLang()]);
  const groups = GENERATIONS.map((g) => ({ ...g, ids: ids.filter((id) => id >= g.from && id <= g.to) })).filter((g) => g.ids.length);
  const gridRef = useRef(null);

  const open = (id, replace = false) => {
    if (replace) location.replace(`#/trophies?tab=dex&mon=${id}`); // anterior / siguiente: un solo paso «atrás»
    else navigate('trophies', { tab: 'dex', mon: id });
  };
  const back = () => navigate('trophies', { tab: 'dex' });
  // al volver de una ficha, la cuadrícula sigue donde estaba ese Pokémon
  useEffect(() => {
    if (mon) {
      last.current = mon;
      return;
    }
    const cell = last.current && gridRef.current?.querySelector(`.dex-cell[data-id="${last.current}"]`);
    if (!cell) return;
    cell.scrollIntoView({ block: 'center' });
    cell.focus({ preventScroll: true });
  }, [mon]);

  if (mon) return html`<${DexSheet} key=${mon} id=${mon} dex=${dex} level=${tr.level?.level || 1} data=${data} runs=${tr.runs} navigate=${navigate} open=${open} back=${back} ids=${ids} />`;

  // las flechas recorren la cuadrícula
  const onKey = (ev) => {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(ev.key) || !ev.target.closest?.('.dex-cell')) return;
    const cells = [...gridRef.current.querySelectorAll('.dex-cell')];
    const at = cells.indexOf(ev.target.closest('.dex-cell'));
    const cols = Math.max(1, Math.round(gridRef.current.querySelector('.dex-grid')?.clientWidth / (cells[0]?.offsetWidth + 8)) || 1);
    const next = cells[at + ({ ArrowLeft: -1, ArrowRight: 1, ArrowUp: -cols, ArrowDown: cols }[ev.key])];
    if (!next) return;
    ev.preventDefault();
    next.focus();
  };
  return html`<div class="dex-wrap">
    <${DexCard} lv=${tr.level} totals=${tr.totals} dex=${dex}
      mon=${(id, box, scale = 1) => html`<${Mon} key=${`${id}-${box}`} srcs=${sprites(id)} box=${box} scale=${scale} alt=${speciesName(id)} />`} />
    <div class="dex-tools">
      <input type="search" placeholder=${t('dex.search', 'Search name or number')} value=${q} onInput=${(ev) => setQ(ev.target.value)} aria-label=${t('dex.search', 'Search name or number')} />
      <div class="seg" role="group" aria-label=${t('dex.filter', 'Show')}>
        ${[['all', t('dex.fAll', 'All')], ['caught', t('dex.fCaught', 'Caught')], ['seen', t('dex.fSeen', 'Seen')], ['missing', t('dex.fMissing', 'Missing')]].map(([k, l]) => html`<button type="button" class=${show === k ? 'on' : ''} aria-pressed=${show === k} onClick=${() => setShow(k)}>${l}</button>`)}
      </div>
      <select value=${type} onChange=${(ev) => setType(ev.target.value)} aria-label=${t('dex.type', 'Type')}>
        <option value="">${t('dex.allTypes', 'All types')}</option>
        ${TYPES.map((ty) => html`<option value=${ty}>${typeLabel(ty)}</option>`)}
      </select>
    </div>
    <div class="dex-layout">
      <${GenRail} tr=${tr} gen=${gen} setGen=${setGen} />
      <div class="dex-list" ref=${gridRef} onKeyDown=${onKey}>
        ${groups.length === 0 && html`<div class="empty-state"><${Icon} name="search" size=${64} /><p class="muted">${t('dex.none', 'No Pokémon match these filters.')}</p></div>`}
        ${groups.map((g) => {
          const p = per[g.gen];
          return html`<section class=${`dex-sec ${p?.supported ? '' : 'locked'}`} key=${g.gen}>
            <header class="dex-sec-head">
              <h3><span class="dex-roman">${ROMAN[g.gen]}</span>${regionName(g)}</h3>
              <span class="faint tiny">#${g.from}–#${g.to}</span>
              <span class="spacer"></span>
              ${p?.supported ? html`<span class="dex-count"><b>${p.caught}</b>/${p.total}</span>`
                : html`<span class="chip"><${Icon} name="lock" size=${11} />${t('dex.genSoon', 'Not in souldew’s games yet')}</span>`}
            </header>
            <div class="dex-grid">${g.ids.map((id) => html`<${DexCell} key=${id} id=${id} e=${dex[id]} data=${data} on=${last.current === id} onPick=${open} />`)}</div>
          </section>`;
        })}
      </div>
    </div>
  </div>`;
}
