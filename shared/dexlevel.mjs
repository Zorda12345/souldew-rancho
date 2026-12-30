// Fork: el nivel de la Pokédex. Todo se calcula de las capturas (buildDex y dexTotals de shared/trophies.mjs): no se
// guardan puntos, así que cambiar una regla recalcula el nivel de todas las partidas.

export const DEX_POINTS = { species: 100, game: 25, shiny: 150 };
/** Al completar esta parte de una región, estos puntos (cada tramo se suma al anterior). */
export const REGION_STEPS = [[0.25, 250], [0.5, 500], [0.75, 1000], [1, 2000]];
export const MAX_LEVEL = 100;
/** Rangos: el nivel en el que se consigue cada uno y su premio (web/views/dexrewards.mjs). */
export const RANKS = [
  { id: 'beginner', level: 1 },
  { id: 'explorer', level: 10, reward: 'pal' },
  { id: 'tracker', level: 20, reward: 'region' },
  { id: 'researcher', level: 35, reward: 'pals' },
  { id: 'expert', level: 50, reward: 'silver' },
  { id: 'master', level: 65, reward: 'cave' },
  { id: 'elite', level: 80, reward: 'gold' },
  { id: 'professor', level: 100, reward: 'lab' },
];

/** Puntos con los que se alcanza un nivel: 0, 20, 60, 120 … 99 000 en el 100. */
export const pointsAt = (level) => 10 * level * (level - 1);

export function levelOf(points) {
  let level = 1;
  while (level < MAX_LEVEL && pointsAt(level + 1) <= points) level++;
  return level;
}

export const rankOf = (level) => RANKS.findLast((r) => r.level <= level) || RANKS[0];
export const hasReward = (level, id) => RANKS.some((r) => r.reward === id && r.level <= level);
/** Cuántos Pokémon se pueden elegir para el carné. */
export const palLimit = (level) => (hasReward(level, 'pals') ? 3 : hasReward(level, 'pal') ? 1 : 0);
export const nextRank = (level) => RANKS.find((r) => r.level > level) || null;

/**
 * El nivel de una Pokédex: { points, level, start, next, parts }. start / next = puntos del nivel actual y del
 * siguiente (null en el máximo); parts = de dónde salen: { species | games | shiny | regions: { n, points } }.
 * Las regiones cuentan sin los Pokémon de evento (`goal`), para que se puedan completar.
 */
export function dexLevel(dex, totals) {
  const caught = Object.values(dex || {}).filter((e) => e.caught > 0);
  const extra = caught.reduce((n, e) => n + Math.max(0, (e.games?.length || 0) - 1), 0);
  const shiny = caught.filter((e) => e.shiny > 0).length;
  const steps = (totals?.perGen || []).filter((g) => g.supported && g.goal > 0)
    .flatMap((g) => REGION_STEPS.filter(([part]) => g.caughtGoal >= Math.ceil(g.goal * part)));
  const parts = {
    species: { n: caught.length, points: caught.length * DEX_POINTS.species },
    games: { n: extra, points: extra * DEX_POINTS.game },
    shiny: { n: shiny, points: shiny * DEX_POINTS.shiny },
    regions: { n: steps.length, points: steps.reduce((a, [, p]) => a + p, 0) },
  };
  const points = Object.values(parts).reduce((a, p) => a + p.points, 0);
  const level = levelOf(points);
  return { points, level, start: pointsAt(level), next: level < MAX_LEVEL ? pointsAt(level + 1) : null, parts };
}
