// Fork: reglas del nivel de la Pokédex (shared/dexlevel.mjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dexLevel, levelOf, pointsAt, rankOf, nextRank, RANKS, MAX_LEVEL } from '../shared/dexlevel.mjs';
import { dexTotals, EVENT_ONLY, GENERATIONS, SUPPORTED_MAX } from '../shared/trophies.mjs';

const entry = (games = ['a'], shiny = 0) => ({ caught: games.length, shiny, games, seenAt: 1 });
const range = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
const dexOf = (ids) => Object.fromEntries(ids.map((id) => [id, entry()]));
const level = (dex) => dexLevel(dex, dexTotals(dex));

test('levelOf: empieza en 1, sube justo en su puntuación y se detiene en el máximo', () => {
  assert.equal(levelOf(0), 1);
  for (const l of [2, 13, 50, 99, 100]) {
    assert.equal(levelOf(pointsAt(l)), l);
    assert.equal(levelOf(pointsAt(l) - 1), l - 1);
  }
  assert.equal(levelOf(1e9), MAX_LEVEL);
  assert.equal(level({}).level, 1);
});

test('dexLevel: especie, otro juego y variocolor', () => {
  const dex = { 1: entry(['a', 'b', 'c']), 4: entry(['a'], 3), 7: { caught: 0, shiny: 0, games: [], seenAt: 1 }, 25: { caught: 1, shiny: 0 } };
  const r = level(dex);
  assert.deepEqual(r.parts, { species: { n: 3, points: 300 }, games: { n: 2, points: 50 }, shiny: { n: 1, points: 150 }, regions: { n: 0, points: 0 } });
  assert.equal(r.points, 500);
  assert.ok(r.start <= r.points && r.points < r.next);
});

test('dexLevel: los tramos de una región se suman y no exigen los Pokémon de evento', () => {
  const kanto = range(1, 151).filter((id) => !EVENT_ONLY.has(id));
  const part = (n) => level(dexOf(kanto.slice(0, n))).parts.regions;
  assert.deepEqual(part(Math.ceil(kanto.length / 4) - 1), { n: 0, points: 0 });
  assert.deepEqual(part(Math.ceil(kanto.length / 4)), { n: 1, points: 250 });
  assert.deepEqual(part(kanto.length - 1), { n: 3, points: 1750 });
  assert.deepEqual(part(kanto.length), { n: 4, points: 3750 });
});

test('dexLevel: el nivel 100 se alcanza con lo que se puede capturar, pero no con la mitad', () => {
  const all = range(1, SUPPORTED_MAX).filter((id) => !EVENT_ONLY.has(id));
  const top = level(dexOf(all));
  assert.deepEqual([top.level, top.next, top.parts.regions.n], [100, null, 4 * GENERATIONS.filter((g) => g.to <= SUPPORTED_MAX).length]);
  assert.ok(level(dexOf(all.filter((_, i) => i % 2))).level < 80);
});

test('rangos: en orden, desde el nivel 1 hasta el último', () => {
  assert.deepEqual([rankOf(1).id, rankOf(9).id, rankOf(10).id, rankOf(100).id], ['beginner', 'beginner', 'explorer', 'professor']);
  assert.equal(nextRank(13).id, 'tracker');
  assert.equal(nextRank(100), null);
  assert.ok(RANKS.every((r, i) => !i || r.level > RANKS[i - 1].level));
});
