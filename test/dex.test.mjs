// Fork: datos de la ficha de la Pokédex (shared/dex.mjs, shared/data/dex.json) y sus descripciones (server/lib/dextext.mjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { dexSheet, evolutionLine, versionOfGame, versionName, DEX_LANGS } from '../shared/dex.mjs';
import { csvRows, cleanText, splitTexts, createDexTexts } from '../server/lib/dextext.mjs';
import { buildDex } from '../shared/trophies.mjs';

const json = (f) => JSON.parse(readFileSync(new URL(`../shared/data/${f}`, import.meta.url), 'utf8'));
const data = json('dex.json');
const { evolvesFrom, abilities } = json('pokeapi.json');

test('dex.json: las 1025 especies tienen ficha completa en todos los idiomas', () => {
  for (let id = 1; id <= 1025; id++) {
    for (const lang of Object.keys(DEX_LANGS)) {
      const s = dexSheet(data, id, lang);
      assert.ok(s.height > 0 && s.weight >= 0 && s.capture > 0 && s.growth > 0, `medidas ${id}`);
      assert.ok(s.genus && s.eggs.length && s.eggs.every(Boolean), `textos ${id} ${lang}`);
      assert.ok(s.abilities.length && [...s.abilities, ...s.hidden].every((a) => abilities[lang][a]), `habilidades ${id} ${lang}`);
      assert.ok(s.forms.every((f) => f.name && /^\d{1,5}(-[a-z0-9-]{1,40})?$/.test(f.sprite)), `formas ${id}`);
    }
  }
  assert.equal(dexSheet(data, 0), null);
  assert.equal(dexSheet(data, 1026), null);
});

test('dexSheet: valores conocidos', () => {
  const s = dexSheet(data, 390, 'es');
  assert.deepEqual([s.height, s.weight, s.gender, s.capture, s.eggs], [0.5, 6.2, 1, 45, ['Campo', 'Humanoide']]);
  assert.ok(dexSheet(data, 201, 'es').forms.some((f) => f.sprite === '201-b'));
  assert.ok(dexSheet(data, 157, 'es').forms.some((f) => f.name === 'Forma de Hisui'));
  assert.ok(dexSheet(data, 149, 'es').forms.some((f) => f.name === 'Mega-Dragonite'));
});

test('evolutionLine: la misma línea desde cualquier etapa, con ramas', () => {
  const line = evolutionLine(data, evolvesFrom, 391, 'es');
  assert.deepEqual(line, [{ id: 390, from: null, how: null }, { id: 391, from: 390, how: { by: 'level', level: 14 } }, { id: 392, from: 391, how: { by: 'level', level: 36 } }]);
  assert.deepEqual(evolutionLine(data, evolvesFrom, 392, 'es'), line);
  const eevee = evolutionLine(data, evolvesFrom, 133, 'es');
  assert.equal(eevee.length, 9);
  assert.deepEqual(eevee.find((e) => e.id === 134).how, { by: 'item', item: 'Piedra Agua' });
  assert.deepEqual(eevee.find((e) => e.id === 197).how, { by: 'happiness', time: 'night' });
  assert.equal(evolutionLine(data, evolvesFrom, 128).length, 1);
  assert.deepEqual(evolutionLine(data, evolvesFrom, 5000), []);
});

test('versionOfGame: cada juego del catálogo tiene su edición; un hack no', () => {
  assert.equal(versionName(data, versionOfGame(data, 'pokemon-platinum-es'), 'es'), 'Platino');
  assert.equal(versionName(data, versionOfGame(data, 'pokemon-black-2'), 'es'), 'Negra 2');
  assert.equal(versionOfGame(data, 'pokemon-black-2'), versionOfGame(data, 'pokemon-black-2-de'));
  for (const g of json('catalog.json').games) {
    if (g.id !== 'pokemon-green-jp') assert.ok(versionOfGame(data, g.id), g.id);
  }
  assert.equal(versionOfGame(data, 'radical-red'), null);
  assert.equal(versionOfGame(data, null), null);
});

const CSV = 'species_id,version_id,language_id,flavor_text\n1,12,7,"Uno, ""dos""\ny tres\u00ad\ncuatro"\n1,13,7,Uno\r\n1,14,7,"Uno, ""dos"" y trescuatro"\n1,12,9,One\n1,12,5,Un\n1,12,6,Eins\n1,12,8,Uno it\n1,12,1,\u4e00\n2,12,7,Otro';

test('csvRows, cleanText y splitTexts', () => {
  assert.deepEqual([...csvRows('a,"b,""c""\nd",\n1,,3')], [['a', 'b,"c"\nd', ''], ['1', '', '3']]);
  assert.equal(cleanText('Fue\u00ad\ngo  en\fla\ncola '), 'Fuego en la cola');
  const t = splitTexts(CSV);
  assert.deepEqual(Object.keys(t).sort(), ['de', 'en', 'es', 'fr', 'it']);
  assert.deepEqual(t.es[1], [{ versions: [12, 14], text: 'Uno, "dos" y trescuatro' }, { versions: [13], text: 'Uno' }]);
});

test('createDexTexts: una sola descarga, caché en disco y reintento tras un fallo', async (ctx) => {
  const dir = mkdtempSync(join(tmpdir(), 'souldew-dex-'));
  ctx.after(() => rmSync(dir, { recursive: true, force: true }));
  let calls = 0;
  let up = false;
  const fetchImpl = async () => {
    calls++;
    if (!up) throw new Error('sin red');
    return { ok: true, text: async () => CSV };
  };
  const texts = createDexTexts({ dir, fetchImpl });
  assert.deepEqual(await texts(1, 'es'), { ok: false, error: 'offline' });
  assert.equal(readdirSync(dir).length, 0);
  up = true;
  const [a, b] = await Promise.all([texts(1, 'es'), texts(2, 'fr')]);
  assert.equal(calls, 2);
  assert.equal(a.texts.length, 2);
  assert.deepEqual(b, { ok: true, texts: [] });
  assert.equal((await texts(1, '../x')).texts[0].text, 'One');
  // otro arranque sin red: sale de la caché
  const again = createDexTexts({ dir, fetchImpl: async () => { throw new Error('no debería'); } });
  assert.deepEqual((await again(2, 'es')).texts, [{ versions: [12], text: 'Otro' }]);
});

test('buildDex: cuenta en cuántos juegos distintos se ha capturado', () => {
  const run = (id, gameId) => ({ id, name: id, mode: 'nuzlocke', gameId, evolutions: [], missed: [], partners: [],
    catches: [{ area: 'a', species: 25, first: 25, at: 1 }] });
  const dex = buildDex([run('r1', 'pokemon-platinum'), run('r2', 'pokemon-platinum'), run('r3', 'pokemon-black-2')]);
  assert.equal(dex[25].caught, 3);
  assert.deepEqual(dex[25].games, ['pokemon-platinum', 'pokemon-black-2']);
  assert.equal(dex[25].history[0].gameId, 'pokemon-platinum');
});
