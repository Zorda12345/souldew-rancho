# souldew + Rancho

Fork de [souldew](https://github.com/souldewapp/souldew) (GPL-3.0-or-later) al que se le añade el Rancho Pokémon.
El remoto `upstream` apunta al original para traer sus versiones nuevas.

## Cómo trabajar
- Responder en español. El usuario es principiante: explicar brevemente cada concepto nuevo.
- Trabajar por fases, PARAR al final de cada una y esperar aprobación. Un commit por fase. Sin subagentes.
- Tocar lo mínimo del código de souldew (para poder fusionar sus versiones nuevas): nada de reordenar
  archivos como `web/i18n/*.json`; añadir al final.
- Normas de souldew: todo texto visible pasa por `t('area.clave', 'Texto en inglés')` y se traduce a de/fr/es/it;
  `node scripts/extract-i18n.mjs` debe acabar en "0 missing, 0 stale". `npm run lint` y `npm test` en verde.

## Comandos
- `npm start` — servidor + interfaz en el navegador (http://localhost:7373); `npm run app` — app de escritorio
- `npm test`, `npm run lint` — tests y lint de souldew
- `npm run rancho:build` — compila `rancho/` a `web/rancho/` (hay que hacerlo tras cambiar el rancho; lo compilado va en git)
- `npm run rancho:dev` — servidor de desarrollo solo del rancho (http://localhost:5173/rancho/)
- `npm run rancho:test` — tests del rancho (Vitest); `npx tsc -p rancho` — tipos
- `npm run rancho:species` — regenera la tabla de 649 especies desde PokeAPI
- `npm run rancho:sprites` / `npm run rancho:mock` — descarga sprites a `web/rancho/sprites/` / regenera el mock

## Rancho dentro de souldew
- Código fuente en `rancho/` (Vite + TypeScript + PixiJS, Zod, Vitest), copiado de pokemon-rancho sin el login ni el Soul Link propio.
  `rancho/src/main.ts` arranca solo el rancho; importa `pixi.js/unsafe-eval` porque la CSP de souldew prohíbe eval.
- Se compila a `web/rancho/` (base `/rancho/`); los sprites viven en `web/rancho/sprites/` y no se copian
  (`rancho/vite.config.ts`: `publicDir: false`, y en desarrollo un middleware los sirve).
- Vista `web/views/rancho.mjs` (`RanchView`): `iframe` a `/rancho/index.html`. Ruta `#/rancho`, entrada «Rancho»
  en el menú (`web/app.mjs`), icono `ranch` en `web/lib/icons.mjs`, estilos `.rancho-view` al final de `web/styles.css`.
- Textos nuevos: `nav.rancho`, `rancho.title`, `rancho.intro`, `rancho.frame`.
- Licencias: sprites CC BY-NC 4.0 (autores en `rancho/CREDITS.md`), anotado en `THIRD_PARTY_NOTICES.md`.

## Estado
- Fase 1 (clonar y arrancar) y fase 2 (rancho como vista) hechas.
- Mejoras del rancho (orden acordado, parar tras cada una): 1) aspecto de souldew HECHA (tokens de la app en `rancho/src/tokens.css`, fuentes de `/assets/fonts/fonts.css`, sigue `data-theme` del padre); 2) 3 escenarios por caja HECHA (`rancho/src/ranch/scenery.ts`: prado, playa, nieve; misma geometría WATER/SPOT, cada uno con `homes` por tipo; selector en el letrero, localStorage `rancho.escenarios`); 3) peleas HECHA (`rancho/src/battle/motion.ts`: `moveSpeed` por Velocidad base, `DASH` {multiplier, seconds, cooldown 3.6, recovery}, `knockback`, `hitstop`, `shake`, `friction`; arena: dash para acercarse/alejarse/esquivar, golpe esquivado si se apartó, retroceso con `Critter.hit`, pausa de impacto y temblor con el hook `shake`); 4) IA y animaciones HECHA (`rancho/src/battle/ai.ts`: `expectedDamage`, `bestAttack`, `scoreTarget`/`pickTarget` (daño relativo, rematar ×1,6, amenaza, menos si está lejos o ya tiene cazadores), `chooseMove` (rematar con prioridad > curarse < 40 % > subida útil si va bien y la pelea es larga > mejor ataque, a veces el segundo); fx: `shot`/`hitFx`/`wave` por familia de tipo (burst, splash, bolt, leaf, shard, ring, rock, slash), embestida `Critter.nudge` en los físicos); 5) datos de la run de souldew HECHA (opción A, solo la API de stream `/api/v1/runs/current?lang=es`, mismo origen): `rancho/src/data/source.ts` (`loadSource`: run o mock si 404/error; jugador elegido en localStorage `rancho.jugador`, cambiar recarga), `data/souldew.ts` (`StateSchema`, `toPokemon`, `saveFromState`: equipo; cajas «Caja», «Parejas», «Caídos»), Pokémon con `estimated: true` (sin naturaleza/IVs/EVs/movimientos: la ficha solo muestra lo real y «Estadísticas estimadas»; en peleas `basicMoves` = un ataque de potencia 60 por tipo; afinidad fija 0,5), especies 1-649 generadas (`npm run rancho:species`, `species-data.json`), sprites de Mundo Misterioso para cualquier especie: si no están en `web/rancho/sprites/`, el rancho los pide a `/rancho/pmd/<n>[/shiny]/<archivo>` y el servidor los baja de SpriteCollab con caché (`server/lib/pmd.mjs`, test `test/pmd.test.mjs`); solo si SpriteCollab no la tiene o no hay red, sprite fijo de souldew (`/api/v1/sprites/gen{N}/front[-shiny]/{id}.png`, reducido a la mitad); reyes y escenarios guardados por run.
- RetroAchievements (3 fases, parar tras cada una): 1) servidor HECHA: `server/lib/retroach.mjs` (API web
  `https://retroachievements.org/API/*.php`, parámetros `u` usuario e `y` clave; imágenes de `media.retroachievements.org`).
  La clave vive solo en `retroachievements.json` de la carpeta de datos (en desarrollo `runs/`), nunca en la página,
  registros ni errores; sin redirecciones. Rutas: `GET /api/retroach` (`{linked,user}`), `POST`/`DELETE /api/retroach/link`
  (comprueba con `API_GetUserProfile` antes de guardar), `GET /api/retroach/summary` (perfil, logros de 7 días, progreso del
  último juego con `mainPokemon`; caché 60 s, los fallos no se guardan; errores `notLinked|input|key|user|offline|rate|server`),
  imágenes con caché en `/retroach/(UserPic|Badge|Images)/x.png`. `SOULDEW_RA_URL` = API falsa de los tests
  (`test/retroach.test.mjs`). La web de RetroAchievements tiene Cloudflare; la API y `media.` no.
  Juegos principales de DS con logros: Diamante, Platino, HG/SS, Negro, Blanco, Negro 2 (y Blanco 2).
  2) vista HECHA: `web/views/retro.mjs` (`RetroView`, ruta `#/retro`, menú «Logros retro» `nav.retro` tras Trofeos, icono
  `retro` en NAV_ICONS, estilos `.ra-*` al final de `web/styles.css`): formulario para conectar (usuario + clave, pasos
  para sacarla), cuenta (avatar, Rich Presence, puntos, Perfil/Actualizar/Desconectar), juego actual (barra LCD y pared de
  insignias: conseguidas a color, el resto apagadas) y «Esta semana»; se refresca cada 60 s con la pestaña visible.
  Textos `retro.*` en los 5 idiomas. 3) avisos HECHA: `createWatcher` en retroach.mjs (cada 60 s, solo con páginas
  abiertas en /api/events y tareas de fondo activas; misma caché que el resumen; `newUnlocks`: la 1ª vez con una cuenta
  es el punto de partida, ids conocidos en `seen` del json, máx. 300) emite SSE `retroach` {user, unlocks}; `web/app.mjs`
  lo convierte en `RetroToasts` (placa de los trofeos en azul, 8 s, clic -> #/retro) y lanza `window` 'retroach' para
  que la vista se refresque. RetroAchievements TERMINADO.
- Versiones españolas de DS en `shared/data/catalog.json` (`pokemon-<juego>-es`, tras la alemana; códigos ADAS, APAS, CPUS,
  IPKS, IPGS, IRBS, IRAS, IRES, IRDS; sin crc32 porque no está comprobado: se reconocen por código) con portadas en
  `web/assets/covers/` y `titleEs` (usado en `gameTitle` de web/lib/data.mjs y `gameName` de server/app.mjs). UPR las admite.
  El catálogo original solo traía inglés y alemán.
- Jefes de la run (2 fases, parar tras cada una): 1) puente HECHA: `exportBosses` en `tools/upr-bridge/SoulLinkBridge.java`
  añade `bosses` a `pN.data.json` al aleatorizar; `bosses <rom> <out.json>` los saca de una ROM ya hecha. Etiquetas de UPR
  `RIVALn-v` (v = inicial que eligió el JUGADOR, 0-2), `GYMn-LEADER` (n ≤ 8), `ELITEn`, `CHAMPION`; por etiqueta el de menor
  nivel máximo (fuera revanchas y modo Desafío), nada por encima del campeón; orden por nivel y rival < líder < Alto Mando <
  campeón. Cada Pokémon: `id`, `forme`, `name`, `level`, `item`, `moves` (nombres de la ROM; si no trae, los 4 últimos
  aprendidos por nivel, `defaultMoves: true`). Negro 2: 37 jefes; Platino: 34 (test en `test/randomizer.test.mjs`, necesita
  la ROM en `library/`). Compilar: `javac --release 8 -encoding UTF-8 -cp "tools/upr/PokeRandoZX.jar;tools/upr-bridge" -d tools/upr-bridge tools/upr-bridge/SoulLinkBridge.java`.
  El comando `bosses` también escribe `starters`.
  2) interfaz HECHA: regla `bosses` (apagada si no está; casilla en el asistente de creación junto a la ayuda de tipos y en
  Reglas › Ayuda en combate, `BossRule`). Servidor `server/lib/bosses.mjs` + `GET /api/runs/:id/bosses/:slot`: de
  `data.json` o, en runs antiguas/sin randomizer, lee la ROM de la run con el puente y lo guarda en `<slot>.bosses.json`
  (no 3DS). Web `web/lib/bosses.mjs` (claves del doc compartido `rbosses:<slot>` {starters, list}, `rbwin:<slot>:<clave>`,
  `rbstarter:<slot>`; variante del rival por la familia de la captura del área `starter` o elección manual; `defeatBoss`
  escribe en el registro tipo `boss` «X ha derrotado a Y») y `web/views/bosses.mjs` (`PlayBoss` en la pantalla de juego bajo
  el tope de nivel, `BossStrip` en «En directo», pestaña «Jefes» `BossesTab` con `<details>` como spoiler y oculto en modo
  streamer; «Derrotado» con confirmación y deshacer, solo en el ordenador de ese jugador). Estilos `.boss-*` al final de
  `web/styles.css`, textos `bosses.*` y `feed.bossDefeated*`, test `test/bosses.test.mjs`. Jefes TERMINADO.
- Pokédex nueva (dentro de Trofeos > Pokédex; diseño elegido por el usuario: cuadrícula A + nivel en «Carné» + ficha a «Página completa»;
  maquetas en `C:\dev\pokemon-rancho\docs\pokedex-ficha-nivel.html`). 4 fases, parar tras cada una:
  1) datos HECHA: `shared/data/dex.json` (lo genera `node scripts/build-dex-data.mjs` desde los CSV de PokeAPI: medidas, categoría, huevos,
  habilidades, evoluciones, 436 formas con el nombre de su sprite, ediciones, `noGif` = especies sin GIF 2D), `shared/dex.mjs`
  (`dexSheet`, `evolutionLine`, `versionOfGame`, `versionName`), descripciones por juego en `server/lib/dextext.mjs`
  (`GET /api/dex/texts/<id>?lang=es` -> `{ ok, texts: [{ versions, text }] }` o `{ ok: false, error: 'offline' }`; se bajan una vez a
  la caché, NO van en git porque son textos de los juegos), sprites `/sprites/gen5anim[shiny]/<id o forma>.gif` y `showdown[shiny]`,
  y `buildDex` da `games` (juegos distintos) y `gameId` en cada captura. Tests en `test/dex.test.mjs`.
  2) cuadrícula animada y ficha a página completa HECHA: `web/views/pokedex.mjs` (`Pokedex`, lo importa `trophies.mjs`; ficha en
  `#/trophies?tab=dex&mon=390`; `sprites()` = lista de reserva gen5anim -> showdown -> PNG fijo, con movimiento reducido solo el fijo; `Mon`
  escala entera; no visto = «?????», visto = nombre y tipos, capturado = ficha entera; `SizeCompare`, `Entries`, `CaughtIn`) y
  `web/pokedex.css` (sobre los `.dex-*`/`.dd-*` de trophies.css), gritos en `/cries/<id>.ogg` con caché, textos `dex.*`. 3) nivel HECHA: 100 puntos por especie nueva, 25 por cada juego más, 150 por
  el primer variocolor de una especie, regiones al 25/50/75/100 % = 250/500/1000/2000; nivel n = 10·n·(n−1) puntos, máx. 100; rangos en
  1, 10, 20, 35, 50, 65, 80 y 100. Reglas en `shared/dexlevel.mjs` (`dexLevel`, `rankOf`, `nextRank`; tests en `test/dexlevel.test.mjs`); los puntos se
  calculan de las capturas y no se guardan. `syncTrophies` devuelve `level` y `levelUp` ({from, to}); en trophies.json solo se guarda `dexLevel` (el más
  alto ya avisado; la primera vez se apunta sin aviso). `web/views/dexcard.mjs`: `DexCard` (carné; el compañero es la primera captura), desglose de
  puntos en un modal y `LevelToast` (lo pinta `TrophyToasts`). En inglés el rango es «Pathfinder»: `test/linux.test.mjs` reserva «Explorer». 4) premios y formas capturadas HECHA.
  Formas: `shared/dexforms.mjs` (número de forma del juego -> nombre de su sprite; `formOf(mon, gen, juego)`, `catchableForms`, 238 formas
  capturables de 2.ª a 7.ª gen; la normal es el número de la especie; megas y formas de combate fuera). `shared/live/parse.mjs` lee `form` (Unown
  sale de los DV o la personalidad), `applySnapshot` (web/lib/run.mjs) las suma en `enc.forms` y `buildDex` las reparte por especie
  (`dex[id].forms`, `totals.forms`; `DIGEST_VERSION` 3). Las capturas viejas se completan al volver a abrir su partida. No dan puntos.
  Premios: campo `reward` de `RANKS` (10 elegir Pokémon del carné, 20 paisaje de región en la ficha, 35 hasta 3 Pokémon, 50 marco de plata,
  65 escenario Cueva, 80 marco de oro, 100 escenario Laboratorio); `web/views/dexrewards.mjs` (`usePals`, localStorage `pokedex.carne`;
  `PalPicker`, `RegionScene`). El rancho lee el nivel de localStorage `pokedex.nivel` (lo escribe web/lib/trophies.mjs en cada sincronización) y
  compara con `level` de `SCENES` (`rancho/src/ranch/scenery.ts`). Tests en `test/dexforms.test.mjs`. Pokédex TERMINADA.
