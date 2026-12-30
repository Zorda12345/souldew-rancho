// Fork: genera shared/data/dex.json (medidas, categoría, huevos, habilidades, evoluciones, formas y ediciones) desde los
// CSV de PokeAPI. Sin descripciones: esas las baja el servidor al usarse (server/lib/dextext.mjs).
//   node scripts/build-dex-data.mjs
import { writeFileSync } from 'node:fs';
import { csvRows } from '../server/lib/dextext.mjs';
import { DEX_LANGS } from '../shared/dex.mjs';

const CSV = 'https://raw.githubusercontent.com/PokeAPI/pokeapi/master/data/v2/csv';
const GIFS = 'https://api.github.com/repos/PokeAPI/sprites/git/trees/master:sprites/pokemon/versions/generation-v/black-white/animated';
const MAX = 1025;
const langOf = Object.fromEntries(Object.entries(DEX_LANGS).map(([k, n]) => [n, k]));

async function get(url) {
  const r = await fetch(url, { headers: { 'User-Agent': 'node' }, signal: AbortSignal.timeout(60000) });
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return r;
}
async function table(name) {
  const [head, ...rows] = csvRows(await (await get(`${CSV}/${name}.csv`)).text());
  return rows.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i]])));
}
const names = ['pokemon', 'pokemon_species', 'pokemon_species_names', 'pokemon_abilities', 'pokemon_egg_groups', 'egg_group_prose',
  'pokemon_evolution', 'pokemon_forms', 'pokemon_form_names', 'versions', 'version_names', 'item_names'];
const [T, tree] = await Promise.all([
  Promise.all(names.map(table)).then((l) => Object.fromEntries(names.map((n, i) => [n, l[i]]))),
  get(GIFS).then((r) => r.json()),
]);
if (tree.truncated) throw new Error('lista de GIF incompleta');
const gifs = new Set(tree.tree.filter((f) => f.path.endsWith('.gif')).map((f) => f.path.slice(0, -4)));

/** { es: { id: nombre } } de una tabla de nombres. */
const byLang = (rows, idKey, field, keep = () => true) => {
  const out = Object.fromEntries(Object.keys(DEX_LANGS).map((l) => [l, {}]));
  for (const r of rows) {
    const l = langOf[r.local_language_id];
    if (l && r[field] && keep(Number(r[idKey]))) out[l][r[idKey]] = r[field];
  }
  return out;
};
const group = (rows, key) => {
  const m = {};
  for (const r of rows) (m[r[key]] ||= []).push(r);
  return m;
};

const pokemon = Object.fromEntries(T.pokemon.map((p) => [p.id, p]));
const eggs = group(T.pokemon_egg_groups, 'species_id');
const abilities = group(T.pokemon_abilities, 'pokemon_id');
const species = [null];
for (const s of T.pokemon_species) {
  const id = Number(s.id);
  if (id > MAX) continue;
  const p = pokemon[id];
  const ab = (abilities[id] || []).sort((a, b) => a.slot - b.slot);
  species[id] = [Number(p.height), Number(p.weight), Number(s.gender_rate), Number(s.capture_rate), Number(s.hatch_counter),
    Number(s.base_happiness), Number(s.growth_rate_id), (eggs[id] || []).map((e) => Number(e.egg_group_id)),
    ab.filter((a) => a.is_hidden === '0').map((a) => Number(a.ability_id)), ab.filter((a) => a.is_hidden === '1').map((a) => Number(a.ability_id))];
}

// cómo evoluciona cada especie: la forma normal del primer juego que la tiene
const evo = {};
const items = new Set();
const ofForm = (r) => Number(r.region_id || 0) || (Number(r.version_group_id) >= 17 && r.required_pokemon_form_id ? 1 : 0);
for (const [id, rows] of Object.entries(group(T.pokemon_evolution, 'evolved_species_id'))) {
  const r = rows.sort((a, b) => ofForm(a) - ofForm(b) || b.is_default - a.is_default || a.version_group_id - b.version_group_id)[0];
  const item = r.trigger_item_id || r.held_item_id;
  const by = r.evolution_trigger_id === '2' ? 'trade' : r.evolution_trigger_id === '3' ? 'item'
    : r.minimum_happiness ? 'happiness' : r.evolution_trigger_id === '1' && r.minimum_level ? 'level' : 'other';
  if (item) items.add(Number(item));
  evo[id] = { by, ...(r.minimum_level && { level: Number(r.minimum_level) }), ...(item && { item: Number(item) }), ...(r.time_of_day && { time: r.time_of_day }) };
}

// formas distintas de la normal, con el nombre de su sprite (10034 = otra ficha de PokeAPI, '201-b' = solo cambia el dibujo)
// nombres que PokeAPI aún no traduce, por tipo de forma ({n} = especie, {x} = X, Y o Z)
const OWN_NAMES = [
  [/^gmax$/, { de: 'Gigadynamax', es: 'Gigamax', it: 'Gigamax' }],
  [/^hisui$/, { de: 'Hisui-Form', es: 'Forma de Hisui', it: 'Forma di Hisui' }],
  [/^paldea/, { de: 'Paldea-Form', es: 'Forma de Paldea', it: 'Forma di Paldea' }],
  [/^origin$/, { de: 'Urform', es: 'Forma Origen', it: 'Forma Originale' }],
  [/^female$/, { de: 'Weiblich', es: 'Hembra', it: 'Femmina' }],
  [/(?:^|-)mega(?:-([xyz]))?$/, { de: 'Mega-{n}{x}', es: 'Mega-{n}{x}', it: 'Mega{n}{x}' }],
];
const speciesNames = byLang(T.pokemon_species_names, 'pokemon_species_id', 'name');
const SWEETS = /-(berry|love|star|clover|flower|ribbon)-sweet$/; // los adornos de Alcremie: basta uno por crema

const formNames = group(T.pokemon_form_names, 'pokemon_form_id');
const forms = {};
for (const f of T.pokemon_forms.sort((a, b) => a.order - b.order)) {
  const p = pokemon[f.pokemon_id];
  const id = Number(p.species_id);
  if (id > MAX || !f.form_identifier || /totem|starter/.test(f.form_identifier) || SWEETS.test(f.form_identifier) || (p.is_default === '1' && f.is_default === '1')) continue;
  const sprite = f.is_default === '1' ? f.pokemon_id : `${id}-${f.form_identifier}`;
  if (!gifs.has(sprite)) continue; // sin animación 2D no hay nada distinto que enseñar
  const n = {};
  for (const r of formNames[f.id] || []) if (langOf[r.local_language_id]) n[langOf[r.local_language_id]] = r.form_name || r.pokemon_name;
  if (!n.en) n.en = f.form_identifier;
  const own = OWN_NAMES.map(([re, names]) => [f.form_identifier.match(re), names]).find(([m]) => m);
  if (own) {
    const x = own[0][1] ? ` ${own[0][1].toUpperCase()}` : '';
    for (const [l, text] of Object.entries(own[1])) n[l] ||= text.replace('{n}', speciesNames[l][id]).replace('{x}', x);
  }
  (forms[id] ||= []).push([sprite, n]);
}

const vNames = byLang(T.version_names, 'version_id', 'name');
// las ediciones de Negro y Blanco se llaman en femenino en España
for (const [en, es] of [['Black', 'Negra'], ['White', 'Blanca'], ['Black 2', 'Negra 2'], ['White 2', 'Blanca 2']]) {
  vNames.es[Object.keys(vNames.en).find((k) => vNames.en[k] === en)] = es;
}
const versions = Object.fromEntries(T.versions.map((v) => [v.id, { key: v.identifier,
  names: Object.fromEntries(Object.keys(DEX_LANGS).filter((l) => vNames[l][v.id]).map((l) => [l, vNames[l][v.id]])) }]));

const data = {
  meta: { source: 'PokeAPI (github.com/PokeAPI/pokeapi data/v2/csv)', built: new Date().toISOString().slice(0, 10), script: 'scripts/build-dex-data.mjs' },
  species,
  genera: byLang(T.pokemon_species_names, 'pokemon_species_id', 'genus', (id) => id <= MAX),
  eggGroups: byLang(T.egg_group_prose, 'egg_group_id', 'name'),
  evo,
  items: byLang(T.item_names, 'item_id', 'name', (id) => items.has(id)),
  forms,
  versions,
  // especies sin GIF 2D de estilo Negro/Blanco: usan el de Showdown
  noGif: species.flatMap((s, id) => (s && !gifs.has(String(id)) ? [id] : [])),
};
const json = JSON.stringify(data);
writeFileSync(new URL('../shared/data/dex.json', import.meta.url), `${json}\n`);
console.log(`dex.json: ${species.length - 1} especies, ${Object.values(forms).flat().length} formas, ${Math.round(json.length / 1024)} KB, sin GIF 2D: ${data.noGif.join(', ')}`);
