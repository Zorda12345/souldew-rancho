// Fork: qué forma de un Pokémon se ha capturado (las letras de Unown, Burmy de arena, Alola…). Los juegos guardan un
// número de forma; aquí se traduce al nombre de su sprite, el mismo de `forms` en shared/data/dex.json. La forma normal
// es el número de la especie ('412'). Solo están las que un Pokémon guardado puede tener de la 2.ª a la 7.ª
// generación: las megaevoluciones y las formas que solo existen en combate no se capturan.
// El orden es el de los juegos (contrastado con `formeOrder` de Pokémon Showdown).

const names = (id, list) => [String(id), ...list.split(' ').map((n) => `${id}-${n}`)];
const TYPES = 'fighting flying poison ground rock bug ghost steel fire water grass electric psychic ice dragon dark fairy';
const COLORS = 'yellow orange blue white';

/** Especie → sprites por número de forma (el 0 es la normal). */
const FORMS = {
  172: names(172, 'spiky-eared'),
  201: names(201, 'b c d e f g h i j k l m n o p q r s t u v w x y z exclamation question'),
  386: ['386', '10001', '10002', '10003'],
  412: names(412, 'sandy trash'),
  413: ['413', '10004', '10005'],
  422: names(422, 'east'),
  423: names(423, 'east'),
  479: ['479', '10008', '10009', '10010', '10011', '10012'],
  487: ['487', '10007'],
  492: ['492', '10006'],
  493: names(493, TYPES),
  550: ['550', '10016'],
  585: names(585, 'summer autumn winter'),
  586: names(586, 'summer autumn winter'),
  592: names(592, 'female'),
  593: names(593, 'female'),
  641: ['641', '10019'],
  642: ['642', '10020'],
  645: ['645', '10021'],
  646: ['646', '10023', '10022'],
  647: ['647', '10024'],
  649: names(649, 'douse shock burn chill'),
  666: ['icy-snow', 'polar', 'tundra', 'continental', 'garden', 'elegant', '', 'modern', 'marine', 'archipelago', 'high-plains', 'sandstorm', 'river', 'monsoon', 'savanna', 'sun', 'ocean', 'jungle', 'fancy', 'poke-ball']
    .map((n) => (n ? `666-${n}` : '666')),
  668: names(668, 'female'),
  669: names(669, COLORS),
  670: names(670, COLORS),
  671: names(671, COLORS),
  676: names(676, 'heart star diamond debutante matron dandy la-reine kabuki pharaoh'),
  678: ['678', '10025'],
  710: ['710', '10027', '10028', '10029'],
  711: ['711', '10030', '10031', '10032'],
  718: ['718', '10181'],
  720: ['720', '10086'],
  741: ['741', '10123', '10124', '10125'],
  744: ['744', '10151'],
  745: ['745', '10126', '10152'],
  773: names(773, TYPES),
  774: ['10136', '10137', '10138', '10139', '10140', '10141', '10142'],
  800: ['800', '10155', '10156'],
  801: ['801', '10147'],
};
const ALOLA = [19, 20, 26, 27, 28, 37, 38, 50, 51, 52, 53, 74, 75, 76, 88, 89, 103, 105];
ALOLA.forEach((id, i) => { FORMS[id] = [String(id), String([10091, 10092, 10100, 10101, 10102, 10103, 10104, 10105, 10106, 10107, 10108, 10109, 10110, 10111, 10112, 10113, 10114, 10115][i])]; });

const SPECIES_OF = new Map(Object.entries(FORMS).flatMap(([id, list]) => list.map((key) => [key, Number(id)])));

/** Las formas que se pueden capturar de una especie, con la normal; [] si solo tiene una. */
export const catchableForms = (species) => FORMS[species] || [];
/** La especie de una forma ('10004' → 413), o null. */
export const speciesOfForm = (key) => SPECIES_OF.get(key) || null;
/** Todas las formas que se pueden capturar. */
export const FORM_TOTAL = SPECIES_OF.size;

/** La letra de Unown (0 = A … 27 = ?): en 2.ª gen. sale de los DV (16 bits: ataque, defensa, velocidad, especial). */
export const unownFromDvs = (dv) => Math.floor((((dv >> 13) & 3) << 6 | ((dv >> 9) & 3) << 4 | ((dv >> 5) & 3) << 2 | ((dv >> 1) & 3)) / 10);
/** …y en 3.ª, del valor de personalidad. */
export const unownFromPid = (pid) => (((pid >>> 24) & 3) << 6 | ((pid >>> 16) & 3) << 4 | ((pid >>> 8) & 3) << 2 | (pid & 3)) % 28;

/** Deoxys en 3.ª gen. no guarda su forma: es la del juego. */
const DEOXYS3 = { 'pokemon-firered': 1, 'pokemon-leafgreen': 2, 'pokemon-emerald': 3 };

/**
 * La forma de un Pokémon leído del juego ({ species, form, gender }), o null si su especie solo tiene una o no se sabe.
 */
export function formOf(mon, gen, gameId = '') {
  const list = FORMS[mon?.species];
  if (!list) return null;
  const id = mon.species;
  if (id === 592 || id === 593 || id === 668) return mon.gender === 'F' ? list[1] : mon.gender === 'M' ? list[0] : null;
  if (gen === 3 && id === 386) return list[DEOXYS3[gameId] || 0];
  if (ALOLA.includes(id) && gen < 7) return list[0]; // en 6.ª el 1 puede ser una mega
  let n = mon.form;
  if (!Number.isInteger(n)) return null;
  if (id === 493 && gen === 4) { // la 4.ª gen. tiene el tipo ??? en medio
    if (n === 9) return null;
    if (n > 9) n--;
  }
  if (id === 718) n = n === 1 || n === 2 ? 1 : n === 3 ? 0 : n; // 10 % y 50 %, con cualquiera de sus habilidades
  if (id === 774) n %= 7; // con el caparazón o sin él, el color del núcleo
  return list[n] || null;
}

/** Limpia una lista de formas guardada. */
export const cleanForms = (list) => (Array.isArray(list) ? [...new Set(list.filter((k) => SPECIES_OF.has(k)))] : []);
