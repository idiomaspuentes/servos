# Relevo: el encargado de Servos (2 dic 2026)

Sigue al relevo del 26 de noviembre (`2026-11-26-encargado-de-servos.md`). Lo que dice ese archivo sobre qué es el
encargado y cómo se trabaja sigue valiendo. Aquí va lo que cambió desde entonces y el estado de hoy.

## Lo que se hizo (26 nov – 2 dic)

Todo está fusionado en `main` y no hay PRs abiertos.

| PR | Qué | Issue |
|---|---|---|
| #50 | El relevo del 26 de noviembre, más las notas de mapas, logo y paleta | |
| #51 | Los catálogos `zxx-*` no cuentan como idiomas | cierra #45 |
| #52 | «Otro aparato» en lugar de «otra computadora», la opción de Door43 que no cabía a 375 px y cuatro claves sin uso | cierra #49 |
| #54 | El mapa de un lugar en la tarjeta de la palabra; `bt-synergy.ref` = `3cb4fc75` | cierra #46 |
| #55 | El recorrido en el mapa grande: tocar lugares en orden y ver los km y los días a pie, a caballo y en barco | |
| #56 | Una versión de prueba puede empezar en Door43 QA (`VITE_SERVOS_DOOR43=qa`) | para #48 |
| #58 | Ofrecer en formato 3 los libros que el aparato tenía en el formato anterior | cierra #57 |

También se borraron en GitHub las 27 ramas que ya estaban fusionadas, con el OK de Abel.

Los diseños y planes están en `docs/superpowers/specs/2026-11-26-*` y `docs/superpowers/plans/2026-11-26-*`.

## Decisiones de Abel en estos días

- **Frases sobre pasar trabajo entre aparatos:** dicen «otro aparato» (pt «outro aparelho», en «another device»).
  Antes decían «otra computadora» también en el teléfono.
- **Mapas e imágenes:** primero el mapa de un lugar. Las imágenes de animales y plantas esperan a la clase `images`
  del formato 3, que todavía no tiene fase (#53).
- **Recorrido en el mapa grande:** se hizo con línea recta, diciendo que es aproximado. Los caminos reales los
  construye el encargado del formato 3 (ver abajo) y la misma hoja los seguirá.
- Abel aprobó el diseño del mapa y el del recorrido.

## Lo que espera de otros

- **Caminos antiguos:** [unfoldingWord/tc-study#115](https://github.com/unfoldingWord/tc-study/issues/115).
  - El diseño está en `bt-servant-workspace/handoff/mini-servant/diseno-caminos.md`. El encargado de Servos contestó
    sus 6 preguntas el 2 de diciembre:
    - un complemento `roads` aparte del mapa base, que se baja con el libro si pesa 2 MB o menos;
    - la función pura `roadTrip(roads, PlaceRef[])`;
    - Servos dice «por caminos de la época romana» en cada tramo que sigue un camino;
    - en `drawMap`, Servos solo usa la capa de caminos y sigue dibujando su propia línea del recorrido.
  - Cuando el complemento esté en staging, avisa el encargado del formato 3. Servos entonces sube `bt-synergy.ref` y
    conecta la hoja del recorrido.
- **Imágenes de animales y plantas (#53):** no están planeadas en el formato 3. La fase la decide Abel.

## Los demás encargados

- **El encargado de Mini, del formato 3, de tc-study, de translation-helps-mcp y de tc-language-packs cambió dos veces
  estos días.** Desde el 2 de diciembre es la sesión «Coordinador de Mini (2 dic): caminos antiguos»,
  `local_2859c450-5020-4d21-890b-1d6de39dc2fb`.
- Cuando cambie de nuevo, la anterior avisa cuál es la siguiente. Si no contesta, busca su relevo en
  `bt-servant-workspace/handoff/`.
- **Ese encargado solo acepta un OK de Abel escrito en su propia sesión.** Un OK que le cuenta otra sesión no le
  vale, así que para algo que necesite el OK de Abel, pídeselo a Abel allí.

## #48 (pruebas en aparatos reales), en curso

- **Versiones de prueba del 2 de diciembre** (staging y Door43 QA), con la guía, en
  `C:/Users/LENOVO/Git/Github/servos-pruebas/48/`:
  - `GUIA.md`;
  - `Servos-prueba-48-b.apk`, que ya incluye el arreglo de #57;
  - `Servos-prueba-48-setup.exe`, que no incluye ese arreglo.
- **La b está instalada en el teléfono de Abel** (Samsung A56). Desde la computadora se maneja con `adb`: el ayudante
  `servos-pruebas/48/tel.sh` toma capturas y toca la pantalla. La versión firmada no deja ver la WebView por CDP.
- **Paso 0, probado en ese teléfono:** el mapa, el recorrido y el modo avión. Ahí apareció #57, que ya está arreglado
  y fusionado.
- **Faltan los pasos 1 a 3.** Necesitan la computadora y dos cuentas de Door43 QA, cuyas contraseñas escribe Abel:
  - las dos respuestas elegidas por separado;
  - no subir sin juntar;
  - el manifiesto que conserva los libros de otros.
- **Al terminar,** abrir un issue por cada falla y cerrar #48.
- **Si se rehace el instalador de Windows,** hacerlo desde `main` con `VITE_SERVOS_PACKS=staging VITE_SERVOS_DOOR43=qa`.
  Construir el APK y el instalador uno después del otro, y después de `cap sync` volver a los dos archivos de gradle
  (memoria `servos-android-build`).

## Lo pendiente

Issues abiertos:

- del #20 al #42;
- #47, el formato 3 en producción;
- #48, las pruebas en aparatos reales;
- #53, las imágenes de animales y plantas.

`#42` reúne lo que Abel tiene que decidir. Pregúntale a Abel qué va primero.

## Avisos para la próxima sesión

- **El servidor de desarrollo de Vite en Windows a veces no ve los cambios.** Si la app sigue igual después de editar,
  reinícialo. Para staging, usa `.claude/dev.mjs` (sin commit), que pone `VITE_SERVOS_PACKS=staging`.
- **`main` pasa 941 pruebas.** Si `onlineV3.test.ts` falla por tiempo con la máquina cargada, corre la suite con
  `--maxWorkers=4`.
- **En la hoja del recorrido, en el teléfono,** los primeros toques en la lista de lugares a veces no hacen nada,
  quizá mientras la hoja carga. Si alguien lo vuelve a ver, revisarlo.
