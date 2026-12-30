// Fork: datos de la ficha de la Pokédex (shared/data/dex.json, generado por scripts/build-dex-data.mjs) sin
// dependencias de servidor ni de página: leer una ficha, su línea evolutiva y a qué edición corresponde un juego.

/** Idiomas de la app -> número de idioma en PokeAPI. */
export const DEX_LANGS = { en: 9, de: 6, fr: 5, es: 7, it: 8 };

/** Campos de cada fila de dex.json `species`, en orden. */
export const SPECIES_FIELDS = ['height', 'weight', 'gender', 'capture', 'hatch', 'happiness', 'growth', 'eggs', 'abilities', 'hidden'];

const pick = (byLang, lang, id) => byLang?.[lang]?.[id] || byLang?.en?.[id] || '';

/**
 * La ficha de una especie en un idioma, o null si no existe. height en metros, weight en kilos, gender = octavos de
 * hembra (-1 sin sexo), abilities/hidden = números de habilidad (nombres en pokeapi.json).
 */
export function dexSheet(data, id, lang = 'en') {
  const row = data?.species?.[id];
  if (!Array.isArray(row)) return null;
  const s = Object.fromEntries(SPECIES_FIELDS.map((k, i) => [k, row[i]]));
  return {
    ...s,
    id,
    height: s.height / 10,
    weight: s.weight / 10,
    genus: pick(data.genera, lang, id),
    eggs: s.eggs.map((e) => pick(data.eggGroups, lang, e)),
    forms: (data.forms?.[id] || []).map(([sprite, names]) => ({ sprite, name: names[lang] || names.en || '' })),
  };
}

/**
 * La línea evolutiva completa de una especie, de la primera etapa a la última:
 * [{ id, from, how }], how = { by: 'level'|'item'|'trade'|'happiness'|'other', level?, item?, time? } (null en la base).
 */
export function evolutionLine(data, evolvesFrom, id, lang = 'en') {
  if (!evolvesFrom || !data?.species?.[id]) return [];
  let root = id;
  while (evolvesFrom[root]) root = evolvesFrom[root];
  const out = [];
  let step = [root];
  while (step.length) {
    for (const x of step) {
      const from = evolvesFrom[x] || null;
      const e = data.evo?.[x];
      const how = from ? { by: e?.by || 'other', ...(e?.level && { level: e.level }), ...(e?.item && { item: pick(data.items, lang, e.item) }), ...(e?.time && { time: e.time }) } : null;
      out.push({ id: x, from, how });
    }
    step = evolvesFrom.flatMap((f, x) => (step.includes(f) && x !== f ? [x] : []));
  }
  return out;
}

/** El número de edición de PokeAPI de un juego del catálogo ('pokemon-black-2-es' -> Negra 2), o null (un hack). */
export function versionOfGame(data, gameId) {
  const key = String(gameId || '').replace(/^pokemon-/, '').replace(/-(de|es|eu|jp)$/, '');
  const v = Object.entries(data?.versions || {}).find(([, x]) => x.key === key);
  return v ? Number(v[0]) : null;
}

/** El nombre de una edición ('Platino'). */
export const versionName = (data, version, lang = 'en') => {
  const v = data?.versions?.[version];
  return v?.names?.[lang] || v?.names?.en || v?.key || '';
};
