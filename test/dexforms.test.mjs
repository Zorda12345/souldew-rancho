// Fork: formas capturadas (shared/dexforms.mjs), del juego a la Pokédex, y los premios por rango.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import * as F from '../shared/dexforms.mjs';
import { buildDex, digestRun, dexTotals, SUPPORTED_MAX } from '../shared/trophies.mjs';
import { RANKS, hasReward, palLimit } from '../shared/dexlevel.mjs';

// web/lib/run.mjs importa rutas del navegador (/shared/…): se llevan a la carpeta del proyecto
const ROOT = new URL('../', import.meta.url).href;
registerHooks({ resolve: (spec, ctx, next) => (spec.startsWith('/shared/') ? next(ROOT + spec.slice(1), ctx) : next(spec, ctx)) });

const dexData = JSON.parse(readFileSync(new URL('../shared/data/dex.json', import.meta.url), 'utf8'));
const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

test('formas: cada una tiene nombre y sprite en dex.json, sin repetirse', () => {
  const all = [];
  for (let id = 1; id <= SUPPORTED_MAX; id++) {
    const known = new Set([String(id), ...(dexData.forms[id] || []).map(([key]) => key)]);
    for (const key of F.catchableForms(id)) {
      assert.ok(known.has(key), `${id}: ${key}`);
      assert.equal(F.speciesOfForm(key), id);
      all.push(key);
    }
  }
  assert.equal(new Set(all).size, all.length);
  assert.equal(all.length, F.FORM_TOTAL);
  // las de Alola apuntan a la forma de Alola de su especie
  for (const id of [19, 26, 52, 105]) assert.equal(dexData.forms[id].find(([k]) => k === F.catchableForms(id)[1])[1].en, 'Alolan Form');
});

test('formOf: número de forma, sexo, generación y juego', () => {
  const of = (species, form, gen, extra = {}, game) => F.formOf({ species, form, ...extra }, gen, game);
  assert.equal(of(16, 0, 4), null, 'una sola forma');
  assert.deepEqual([of(412, 0, 4), of(412, 1, 4), of(413, 2, 4)], ['412', '412-sandy', '10005']);
  assert.deepEqual([of(201, 0, 4), of(201, 25, 4), of(201, 27, 4), of(201, 28, 4)], ['201', '201-z', '201-question', null]);
  // Arceus: en 4.ª gen. el tipo ??? ocupa el 9
  assert.deepEqual([of(493, 8, 4), of(493, 9, 4), of(493, 10, 4), of(493, 9, 5), of(493, 17, 6)], ['493-steel', null, '493-fire', '493-fire', '493-fairy']);
  assert.deepEqual([of(26, 1, 7), of(26, 1, 6)], ['10100', '26']);
  assert.deepEqual([of(592, 0, 5, { gender: 'F' }), of(592, 0, 5, { gender: 'M' }), of(592, 0, 5)], ['592-female', '592', null]);
  assert.deepEqual([of(386, undefined, 3, {}, 'pokemon-emerald'), of(386, undefined, 3, {}, 'pokemon-ruby'), of(386, 1, 4)], ['10003', '386', '10001']);
  assert.deepEqual([of(666, 6, 6), of(666, 0, 6)], ['666', '666-icy-snow']);
  assert.deepEqual([of(774, 0, 7), of(774, 9, 7)], ['10136', '10138']);
  assert.deepEqual([of(718, 0, 7), of(718, 2, 7), of(718, 3, 7), of(718, 4, 7)], ['718', '10181', '718', null]);
  assert.equal(of(201, undefined, 4), null, 'sin leer: no se inventa');
});

test('la letra de Unown sale de los DV (2.ª gen.) o de la personalidad (3.ª)', () => {
  assert.equal(F.unownFromDvs(0x0000), 0);
  assert.equal(F.unownFromDvs(0xffff), 25); // 255 / 10
  assert.equal(F.unownFromDvs(0x6000), 19); // solo los dos bits del medio del ataque: 192 / 10
  assert.equal(F.unownFromPid(0), 0);
  assert.equal(F.unownFromPid(0x00000003), 3);
  assert.equal(F.unownFromPid(0x03030303), 255 % 28);
});

test('de la partida a la Pokédex: cada forma en su especie, también las de antes de evolucionar', async () => {
  const { RunDoc } = await import('../web/lib/doc.mjs');
  const { applySnapshot } = await import('../web/lib/run.mjs');
  const doc = new RunDoc('t');
  doc._persistSoon = () => {};
  const m = { id: 'abcd1234', mode: 'nuzlocke', players: { p1: { name: 'Lou' } }, game: { id: 'pokemon-platinum', system: 'nds' } };
  const mon = (x) => ({ key: 'k1', species: 412, form: 0, nickname: 'B', level: 9, hp: 20, maxHp: 20, metLocation: 16, metLevel: 9, gender: 'F', ...x });
  const see = (x) => applySnapshot(doc, m, 4, 'p1', { source: 'live', party: [mon(x)] });
  const enc = () => doc.scan('enc:');
  see();
  see({ form: 1 });
  see({ form: 1 });
  see({ species: 413, form: 1 });
  const saved = Object.values(enc())[0];
  assert.deepEqual(saved.forms, ['412', '412-sandy', '10004']);
  const d = digestRun(m, Object.fromEntries(Object.entries(enc()).map(([k, v]) => [k.startsWith('enc:') ? k : `enc:${k}`, { v, t: 1 }])), 'p1');
  assert.deepEqual(d.catches[0].forms, ['412', '412-sandy', '10004']);
  const dex = buildDex([{ ...d, evolutions: [{ area: d.catches[0].area, from: 412, to: 413 }], catches: [{ ...d.catches[0], first: 412, species: 413 }] }]);
  assert.deepEqual([dex[412].forms, dex[413].forms], [['412', '412-sandy'], ['10004']]);
  assert.deepEqual(dexTotals(dex).forms, { caught: 3, total: F.FORM_TOTAL });
  // una lista estropeada o de otra especie no cuenta
  assert.deepEqual(F.cleanForms(['412', '412', 'x', 7]), ['412']);
  assert.equal(buildDex([{ ...d, evolutions: [], catches: [{ ...d.catches[0], first: 16, species: 16 }] }])[16].forms, undefined);
});

test('premios: uno por rango desde el segundo, y el rancho abre sus escenarios en el mismo nivel', () => {
  assert.ok(RANKS.slice(1).every((r) => r.reward));
  assert.deepEqual([palLimit(9), palLimit(10), palLimit(34), palLimit(35)], [0, 1, 1, 3]);
  assert.deepEqual([hasReward(49, 'silver'), hasReward(50, 'silver')], [false, true]);
  for (const lang of ['en', 'es', 'de', 'fr', 'it']) { // solo el de 3 Pokémon lleva un número
    const tr = JSON.parse(read(`web/i18n/${lang}.json`));
    const withNumber = ['Pal', 'Region', 'Pals', 'Silver', 'Cave', 'Gold', 'Lab'].filter((k) => /\d/.test(tr[`dex.rw${k}`]));
    assert.deepEqual(withNumber, ['Pals'], lang);
  }
  const at = (id) => RANKS.find((r) => r.reward === id).level;
  const scenery = read('rancho/src/ranch/scenery.ts');
  assert.match(scenery, new RegExp(`id: "cueva", name: "Cueva", level: ${at('cave')} `));
  assert.match(scenery, new RegExp(`id: "laboratorio", name: "Laboratorio", level: ${at('lab')} `));
});
