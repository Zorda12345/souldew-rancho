// Fork: las descripciones de la Pokédex de cada juego, en el idioma de la app. Son textos de los juegos, así que no
// van en el repositorio: el servidor baja una vez la tabla de PokeAPI (14 MB, todos los idiomas), la reparte en un
// archivo por idioma en la caché y a partir de ahí funciona sin internet.
import { readFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { writeFileAtomic } from './fsutil.mjs';
import { DEX_LANGS } from '../../shared/dex.mjs';

export const TEXTS_URL = 'https://raw.githubusercontent.com/PokeAPI/pokeapi/master/data/v2/csv/pokemon_species_flavor_text.csv';
const TIMEOUT_MS = 60000;

/** Filas de un CSV (comillas, comas, saltos de línea y "" dentro de un campo). */
export function* csvRows(text) {
  let row = [];
  let i = 0;
  while (i < text.length) {
    let field;
    if (text[i] === '"') {
      let end = i + 1;
      while ((end = text.indexOf('"', end)) !== -1 && text[end + 1] === '"') end += 2;
      if (end === -1) end = text.length;
      field = text.slice(i + 1, end).replaceAll('""', '"');
      i = end + 1;
    } else {
      const start = i;
      while (i < text.length && text[i] !== ',' && text[i] !== '\n') i++;
      field = text.slice(start, i).replace(/\r$/, '');
    }
    row.push(field);
    if (text[i] === '\r') i++;
    if (text[i] === ',') {
      i++;
      if (i === text.length) row.push('');
      continue;
    }
    i++; // salto de línea o final
    yield row;
    row = [];
  }
}

/** Un texto de los juegos en una sola línea: quita los cortes de su cuadro de texto y los guiones de final de línea. */
export const cleanText = (s) => s.replace(/\u00ad\s*/g, '').replace(/\s+/g, ' ').trim();

/** La tabla de PokeAPI -> { es: { 390: [{ versions: [12, 14], text }] } }: el mismo texto en varios juegos, una vez. */
export function splitTexts(csv) {
  const langOf = Object.fromEntries(Object.entries(DEX_LANGS).map(([k, n]) => [n, k]));
  const out = Object.fromEntries(Object.keys(DEX_LANGS).map((l) => [l, {}]));
  for (const [species, version, language, raw] of csvRows(csv)) {
    const lang = langOf[language];
    const text = lang && cleanText(raw || '');
    if (!text) continue;
    const list = (out[lang][species] ||= []);
    const same = list.find((x) => x.text === text);
    if (same) same.versions.push(Number(version));
    else list.push({ versions: [Number(version)], text });
  }
  for (const byId of Object.values(out)) {
    for (const list of Object.values(byId)) {
      for (const x of list) x.versions.sort((a, b) => a - b);
      list.sort((a, b) => a.versions[0] - b.versions[0]);
    }
  }
  return out;
}

/**
 * Lector de descripciones con caché en `dir`. texts(id, lang) -> { ok: true, texts } o { ok: false, error: 'offline' };
 * un fallo no se guarda, así que se reintenta la próxima vez.
 */
export function createDexTexts({ dir, fetchImpl = fetch }) {
  const memo = new Map();
  let loading = null;
  const file = (lang) => join(dir, `texts-${lang}.json`);

  const cached = (lang) => {
    if (memo.has(lang)) return memo.get(lang);
    try {
      const d = JSON.parse(readFileSync(file(lang), 'utf8'));
      memo.set(lang, d);
      return d;
    } catch {
      return null;
    }
  };

  async function download() {
    const r = await fetchImpl(TEXTS_URL, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!r.ok) throw new Error(String(r.status));
    const all = splitTexts(await r.text());
    if (Object.values(all).some((byId) => !Object.keys(byId).length)) throw new Error('unexpected table');
    mkdirSync(dir, { recursive: true });
    for (const [lang, byId] of Object.entries(all)) writeFileAtomic(file(lang), JSON.stringify(byId));
  }

  return async function texts(id, lang) {
    const l = Object.hasOwn(DEX_LANGS, lang) ? lang : 'en';
    let data = cached(l);
    if (!data) {
      try {
        // varias fichas a la vez comparten una sola descarga
        await (loading ||= download().finally(() => { loading = null; }));
      } catch {
        return { ok: false, error: 'offline' };
      }
      data = cached(l);
    }
    return data ? { ok: true, texts: data[id] || [] } : { ok: false, error: 'offline' };
  };
}
