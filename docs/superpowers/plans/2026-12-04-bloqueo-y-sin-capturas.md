# El bloqueo de la app y «Sin capturas» — plan de construcción

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Servos pide la credencial del propio aparato (huella, cara o PIN en Android; Windows Hello en Windows) al
abrirse y al volver, y puede no dejarse capturar (#37).

**Architecture:** Una regla pura (`src/app/frame/lock.ts`) guarda lo elegido y decide; una capa de React
(`LockGate`) tapa toda la app mientras está bloqueada; un adaptador por plataforma habla con lo nativo: un plugin de
Capacitor propio en Android (que en el teléfono decide cuándo bloquear y tapa la WebView) y comandos de Tauri en
Windows (Windows Hello, bloqueo de sesión, `content_protected`). En el navegador no hay bloqueo.

**Tech Stack:** React 19 + TypeScript + Vitest; Capacitor 8 (Java, `androidx.biometric`); Tauri 2 (Rust, crate
`windows`).

**Spec:** [`docs/superpowers/specs/2026-12-04-bloqueo-y-sin-capturas-design.md`](../specs/2026-12-04-bloqueo-y-sin-capturas-design.md).
Léelo entero antes de empezar: dice el porqué, los textos de la tarjeta y de la hoja, y las 8 decisiones del
constructor, que este plan sigue.

## Global Constraints

- Ningún texto de interfaz suelto en un componente: todas las frases en `src/app/i18n/es.json`, `pt.json` y `en.json`
  (claves planas, como `"copias.sugerencia"`), con las frases de la sección 4 de `docs/PROPUESTA_NO_EXPONER.md` tal
  como están. Nunca «seguro» ni «protegido» a secas.
- Comentarios y commits en inglés; título corto y cuerpo que explique el porqué.
- Márgenes al salir: exactamente tres, `0` («Al salir»), `60_000` ms («Después de 1 minuto», el de entrada) y
  `300_000` ms («Después de 5 minutos»). En la computadora, 5 minutos (`300_000` ms) sin teclado ni ratón.
- Lo guardado es del aparato: `localStorage`, clave `servos.bloqueo` (un JSON), y en Android también
  `SharedPreferences` `servos.bloqueo`, con las mismas tres llaves (`on`, `margin`, `secure`).
- `minSdkVersion` sigue en 24. Nada de dependencias nuevas en JS; en Android solo `androidx.biometric:biometric`; en
  Rust solo el crate `windows` con las funciones que haga falta.
- Móvil primero; la lista de comprobación a 375 px de `docs/FILOSOFIA_DE_DISENO.md` antes de dar por hecha una
  pantalla.
- `npm test` y `npm run typecheck` pasan al final de cada tarea. `cargo test` en `src-tauri` pasa al final de la
  tarea 5.

## Decisiones del plan (después de una lectura en frío, 4 de diciembre)

Estas reglas valen por encima de lo que diga cada tarea, donde choquen.

1. **En el teléfono la verdad es nativa.** El plugin tiene `state() → { locked, on, margin, secure }`. Al montar,
   `LockGate` en el teléfono llama `state()`: copia `on`, `margin` y `secure` a `localStorage` (lo nativo gana; la
   página **no** empuja `setSettings` al arrancar en el teléfono) y, si `locked`, pinta la tapa y llama `painted()`.
   Vuelve a llamar `state()` en cada `visibilitychange` a visible, por si un aviso `'bloquear'` se perdió con la
   WebView en pausa. `lockedAtStart()` en el teléfono es `false`: espera a `state()`, y la tapa nativa cubre mientras
   tanto. En el teléfono `locksOn` y `trackLeaving` no se usan: decide el plugin. En la computadora la verdad es la
   página.
2. **Al arrancar en frío**, el plugin bloquea en `load()` siempre que `on` y haya bloqueo propio (no hay hora de
   salida que comparar), y el primer `handleOnStart` después de `load()` no cuenta como «volver».
3. **Atrás con la app bloqueada** manda Servos al fondo y no toca la historia: `keepBackButton` (`phone.ts`) mira
   `isLocked()` (lo exporta `LockGate.tsx`, tarea 3) y llama `App.minimizeApp()` de `@capacitor/app`. Lo cambia la
   tarea 4.
4. **Los cuadros de Servos no cuentan como salir.** En `LockPlatform`, `dialog(open: boolean): void` reemplaza a
   `askStarted`/`askEnded` (los `LockEvent` se llaman `dialogOpened` y `dialogClosed`). Se llama alrededor de `ask`,
   de `saveOnDesktop` (`desktop.ts`) y de compartir en el teléfono (`share`/`shareText` de `phone.ts`). En Android el
   plugin tiene `dialog({ open })`, y con un cuadro abierto ignora `onStop`; en Android 7 a 10 la credencial abre otra
   actividad, y por eso la marca dura hasta que vuelve la respuesta de `ask`.
5. **`onLock` en el teléfono** envuelve el `addListener` de Capacitor (que da una promesa) y devuelve una función
   síncrona para dejar de escuchar.
6. **El color de la tapa nativa:** `WindowPlugin.setBackground` guarda además el color en `SharedPreferences`
   `servos.ventana` (llave `ground`); `LockPlugin` lo lee de ahí, y si no hay, usa negro.
7. **En la computadora, «salir»** empieza con lo primero que pase entre `blur` de la ventana y `visibilitychange` a
   oculto, y termina con lo primero entre `focus` y visible. Abrir Servos otra vez cuando ya está abierto lo enfoca:
   si estaba bloqueado, sigue igual (la tapa no depende del foco).
8. **«Sin capturas» desde el primer cuadro en Windows:** `lock_secure(on)` escribe además `bloqueo.json`
   (`{ "secure": bool }`) en la carpeta de datos de la app (`app.path().app_data_dir()`), y `setup` lo lee para crear
   la ventana con `.content_protected(secure)`.
9. **`offered` es solo de la página**; lo nativo guarda `on`, `margin` y `secure`.
10. **La tarjeta en `Home`** va después del aviso de Door43, del de copias fallidas y de la oferta de textos nuevos, y
    antes de la sugerencia de copias: un aviso de falla o una oferta pesa más. `Home` pide `available()` al montar
    (estado asíncrono, como `cardInPhone()`) para elegir entre la tarjeta normal y la de «sin PIN».
11. **Las frases nuevas** respetan `wording.test.ts` (sin «riesgo», «peligr», «prohib» ni las demás palabras que
    veda).
12. **La capa** va con `z-index: 50`, por encima de la barra del modo de prueba (40) y de las hojas (10).
13. **El pie de cada commit** es el que la sesión indique para atribuir a Claude.

## Review Focus

1. **Volver a Servos con el bloqueo encendido nunca muestra el texto, ni un instante** (también al arrancar en frío y
   después de que Android cerró la app en el fondo). Prueba: tarea 4, paso de emulador con `screencap` inmediato tras
   volver; tarea 3, `LockGate` pinta la tapa en el primer render cuando `lockedAtStart()` es verdadero.
2. **El aparato perdió su PIN después de encender el bloqueo:** Servos se abre, no queda nadie fuera. Prueba: tarea 1,
   `no bloquea si el aparato no tiene bloqueo propio`; tarea 3, `LockGate` no tapa cuando `available()` da `false`.
3. **Cerrar el cuadro del sistema sin pasar** (Atrás, «Cancelar»): queda la pantalla de bloqueo con «Abrir», y no
   cuenta como salir de la app. Prueba: tarea 1, `el cuadro del sistema no cuenta como salir`; tarea 3, `ask` que da
   `false` deja la tapa.
4. **Un archivo `.servos` abierto con Servos bloqueado** espera y abre «Recibir» al pasar. Prueba: tarea 2.
5. **Apagar el bloqueo desde la hoja con Servos abierto en manos de otro** exige pasar la credencial. Prueba: tarea 6,
   `apagar pide la credencial y no cambia si no pasa`.

---

### Task 1: La regla del bloqueo (`lock.ts`)

**Files:**
- Create: `src/app/frame/lock.ts`
- Test: `src/app/frame/lock.test.ts`

**Interfaces:**
- Produces:
  ```ts
  export type Margin = 0 | 60_000 | 300_000
  export const MARGINS: Margin[] = [0, 60_000, 300_000]
  export const IDLE_MS = 300_000
  export interface LockSettings { on: boolean; margin: Margin; secure: boolean; offered: boolean }
  export function lockSettings(): LockSettings            // de entrada {on:false, margin:60_000, secure:false, offered:false}
  export function saveLockSettings(change: Partial<LockSettings>): void   // guarda, avisa a onLockSettings y a la plataforma (setSettings)
  export function onLockSettings(fn: () => void): () => void
  export type LockEvent =
    | { kind: 'start' } | { kind: 'screenOff' } | { kind: 'sessionLocked' } | { kind: 'closeNow' }
    | { kind: 'left'; at: number } | { kind: 'back'; at: number }
    | { kind: 'idle'; since: number; now: number }
    | { kind: 'dialogOpened' } | { kind: 'dialogClosed' }
  /** Pure: whether this event locks, given the settings, whether the device has its own lock, and when Servos was left (null if it was not, or if the leaving was the system's own dialog). */
  export function locksOn(e: LockEvent, s: LockSettings, deviceHasLock: boolean, leftAt: number | null): boolean
  export interface LockPlatform {
    kind: 'phone' | 'desktop' | 'web'
    available(): Promise<boolean>
    ask(reason: string): Promise<boolean>
    setSettings(s: LockSettings): Promise<void>
    /** Phone: the native side tells when to lock; desktop: Windows locked. */
    onLock(fn: () => void): () => void
    /** Phone: the page drew its lock screen, the native cover may go. Desktop and web: nothing. */
    painted(): Promise<void>
    /** A dialog of Servos (the credential, saving, sharing) is open: leaving for it does not count. */
    dialog(open: boolean): void
  }
  export function setLockPlatform(p: LockPlatform): void
  export function lockPlatform(): LockPlatform      // de entrada, el de la web: kind 'web', available() false
  ```

- [ ] **Step 1: Escribe las pruebas** en `lock.test.ts`, con `vi.useFakeTimers()` y un `localStorage` limpio en
  `beforeEach`. Nombres y lo que afirman:
  - `de entrada está apagado, con un minuto de margen` → `lockSettings()` igual a
    `{ on: false, margin: 60_000, secure: false, offered: false }`.
  - `guarda y avisa` → `saveLockSettings({ on: true })` cambia `lockSettings().on` y llama una vez al oyente de
    `onLockSettings`.
  - `apagado no bloquea nunca` → para cada `LockEvent` de la lista, `locksOn(e, {…on:false}, true, null)` es `false`.
  - `no bloquea si el aparato no tiene bloqueo propio` → con `on: true` y `deviceHasLock` `false`, todo `false`.
  - `bloquea al abrir, al apagarse la pantalla, al bloquearse Windows y al cerrar ahora` → `start`, `screenOff`,
    `sessionLocked`, `closeNow` con `on: true` dan `true`.
  - `al volver, según el margen` → `margin: 60_000`, `leftAt: 1_000`: `back` en `61_000` da `false`, en `61_001` da
    `true`; `margin: 0`: `back` en `1_001` da `true`; `margin: 300_000`: `back` en `300_999` da `false`.
  - `volver sin haber salido no bloquea` → `back` con `leftAt` `null` da `false`.
  - `cinco minutos sin uso` → `idle` con `since: 0`, `now: 300_000` da `true`; `now: 299_999` da `false`.
  - `el cuadro del sistema no cuenta como salir` → probado sobre `trackLeaving()` (paso 3): entre `dialogOpened` y
    `dialogClosed`, un `left` no deja `leftAt`.
- [ ] **Step 2:** `npx vitest run src/app/frame/lock.test.ts` → FAIL (no existe el módulo).
- [ ] **Step 3: Implementa** `lock.ts` con las firmas de arriba, más
  `export function trackLeaving(): { see(e: LockEvent): void; leftAt(): number | null }`, que recuerda la hora del
  último `left` fuera de un cuadro del sistema y la olvida en `back`. `saveLockSettings` llama
  `lockPlatform().setSettings(lockSettings())` sin esperar. La plataforma web: `available` → `false`, `ask` → `false`,
  el resto no hace nada.
- [ ] **Step 4:** la misma orden → PASS. `npm run typecheck` → sin errores.
- [ ] **Step 5: Commit** `Add the lock rule: what was chosen and when to ask again`.

### Task 2: Los archivos que llegan esperan al bloqueo

**Files:**
- Modify: `src/app/frame/arriving.ts`
- Test: `src/app/frame/arriving.test.ts` (existe; agrega)

**Interfaces:**
- Produces: `export function holdArrivals(on: boolean): void`: con `true`, `arrive` guarda el archivo (el más nuevo,
  como hoy cuando nadie escucha) en lugar de darlo; con `false`, lo guardado va a los que escuchan.

- [ ] **Step 1: Pruebas** `un archivo que llega bloqueado espera` (con un oyente de `onArrived`, `holdArrivals(true)`,
  `arrive(a)` → el oyente no se llamó; `holdArrivals(false)` → se llamó una vez con `a`) y
  `al desbloquear sin nada guardado no pasa nada`. Deja `holdArrivals(false)` en `afterEach`.
- [ ] **Step 2:** `npx vitest run src/app/frame/arriving.test.ts` → FAIL.
- [ ] **Step 3: Implementa** `holdArrivals`.
- [ ] **Step 4:** → PASS.
- [ ] **Step 5: Commit** `Keep a file that arrives while Servos is locked until it opens`.

### Task 3: La pantalla de bloqueo (`LockGate`)

**Files:**
- Create: `src/app/frame/LockGate.tsx`, `src/app/frame/LockGate.test.tsx`
- Modify: `src/app/main.tsx` (envolver `<App />` dentro de `I18nProvider`: `<LockGate><KeepGoing><App/></KeepGoing></LockGate>`),
  `src/app/styles.css` (la capa), `src/app/i18n/{es,pt,en}.json` (`bloqueo.abrir`, `bloqueo.motivo`)

**Interfaces:**
- Consumes: de la tarea 1 `lockSettings`, `locksOn`, `trackLeaving`, `lockPlatform`, `IDLE_MS`; de la tarea 2
  `holdArrivals`.
- Produces:
  - `export function lockedAtStart(): boolean` — `lockSettings().on` (la credencial se comprueba después; sin
    bloqueo propio, la tapa sale al resolver `available()`).
  - `export function lockNow(): void` — bloquea ya (lo usa «Cerrar Servos ahora», tarea 6).
  - `export function LockView({ onOpen }: { onOpen(): void }): JSX.Element` — la vista: la marca (`BrandMark`) y un
    botón «Abrir» (`bloqueo.abrir`), nada más.
  - `export function LockGate({ children }: { children: ReactNode }): JSX.Element`.

Lo que hace `LockGate`:
- Empieza bloqueado si `lockedAtStart()`; al montar pregunta `available()` y, si da `false`, se desbloquea solo.
  Si da `true`, pide `ask(t('bloqueo.motivo'))` una vez, sin tocar nada.
- Bloqueado: pinta `LockView` encima, pone `inert` y `aria-hidden="true"` en el contenedor de `children`, llama
  `holdArrivals(true)` y, después del primer cuadro pintado (`requestAnimationFrame` doble), `painted()`.
  Desbloqueado: lo contrario.
- Escucha `lockPlatform().onLock` y, solo en `desktop`, también `visibilitychange`/`blur`/`focus` (salir y volver) y
  teclado, ratón y toques para el reloj de `IDLE_MS` (revisa cada 15 s). Cada evento pasa por `locksOn`.
- Antes y después de `ask` y de los demás cuadros de Servos, `dialog(true)` / `dialog(false)` (decisión 4).

- [ ] **Step 1: Pruebas** con `renderToStaticMarkup`, como `RouteSheet.test.tsx`:
  `la vista solo tiene la marca y Abrir` (el HTML de `LockView` contiene el texto de `bloqueo.abrir` y no contiene
  «Servos» ni ningún nombre de proyecto) y `bloqueada al arrancar tapa y deja la app inerte` (con
  `saveLockSettings({ on: true })` antes, el HTML de `<LockGate><p>Jonás</p></LockGate>` contiene la capa y
  `inert` en el contenedor de `<p>`); `apagada no tapa`.
- [ ] **Step 2:** `npx vitest run src/app/frame/LockGate.test.tsx` → FAIL.
- [ ] **Step 3: Implementa** `LockGate.tsx`, los textos y la capa en `styles.css` (posición fija sobre todo, el fondo
  del tema `var(--ground)` o el que usen las demás hojas, `z-index` por encima de las hojas; el botón como el botón
  lleno de la app).
- [ ] **Step 4:** → PASS; `npm test` y `npm run typecheck` pasan. En el navegador (`npm run dev`) nada cambia: la web
  no bloquea.
- [ ] **Step 5: Commit** `Cover the whole app while it is locked`.

### Task 4: Android: `LockPlugin`

**Files:**
- Create: `android/app/src/main/java/org/idiomaspuentes/servos/LockPlugin.java`, `src/app/frame/lockPhone.ts`
- Modify: `android/app/build.gradle` (`implementation "androidx.biometric:biometric:1.1.0"`),
  `MainActivity.java` (`registerPlugin(LockPlugin.class)`; `FLAG_SECURE` en `onCreate` antes de `super.onCreate` si
  `secure` está en las preferencias), `src/app/main.tsx` (`setLockPlatform(phoneLock())` si `onPhone()`, antes del
  render)

**Interfaces:**
- Consumes: `LockPlatform`, `LockSettings` (tarea 1).
- Produces: `export function phoneLock(): LockPlatform` en `lockPhone.ts`, con `registerPlugin('ServosLock')` como
  en `phone.ts` (devuelto dentro de un objeto, por el `then`). Métodos del plugin: `available() → {available}`,
  `ask({reason}) → {passed}`, `setSettings({on, margin, secure})`, `painted()`, evento `'bloquear'`.

Lo que hace el plugin (diseño, «Las piezas» 3 y decisiones 1, 2, 6, 8):
- `setSettings` guarda en `SharedPreferences` `servos.bloqueo` y aplica `FLAG_SECURE` en el hilo de la interfaz.
- `load()`: registra un receptor de `ACTION_SCREEN_OFF`; si `on` y `canAuthenticate(BIOMETRIC_WEAK | DEVICE_CREDENTIAL)
  == BIOMETRIC_SUCCESS`, pone la tapa (una `View` del color de fondo de la ventana, encima de la WebView en el
  `decorView`) y marca «bloqueada».
- `handleOnStop`: guarda la hora, salvo si el cuadro de `ask` está abierto. `handleOnStart`: si pasó más que `margin`,
  o si la pantalla se apagó mientras tanto, pone la tapa **antes** de que se vea y avisa `'bloquear'` a la página.
  Pantalla apagada: tapa y aviso, sin esperar.
- `painted()`: si la app está bloqueada, la tapa sale cuando la página ya pintó su pantalla de bloqueo.
- `ask`: `BiometricPrompt` con `setAllowedAuthenticators(BIOMETRIC_WEAK | DEVICE_CREDENTIAL)`, título `reason`, sobre
  `getActivity()` (es `FragmentActivity`). Pasa → `{passed:true}` y deja de estar bloqueada; error o cancelar →
  `{passed:false}`.

- [ ] **Step 1:** Implementa `lockPhone.ts`; su prueba `lockPhone.test.ts`: `fuera del teléfono no se usa` (con
  `onPhone()` falso, `main.tsx` deja la plataforma web; prueba sobre una función `platformFor(env)` que `main.tsx`
  usa: `'phone'` → `phoneLock`, si no web; la tarea 5 le agrega `'desktop'` → `desktopLock`).
- [ ] **Step 2:** Implementa `LockPlugin.java` y los cambios de `MainActivity` y `build.gradle`.
- [ ] **Step 3: Construye y prueba en el emulador** (receta en la memoria `servos-android-build`; después de
  `npx cap sync android`, vuelve a los dos archivos de gradle que cambia):
  - Pon un PIN al emulador. Enciende el bloqueo desde la consola de la página por CDP
    (`saveLockSettings({on:true})`) hasta que exista la hoja de la tarea 6.
  - Cierra y abre Servos: el cuadro del sistema sale solo; `adb -e emu finger touch 1` con huella registrada, o el PIN.
  - Apaga la pantalla (`adb shell input keyevent 26`) y préndela: bloqueada. Toma `adb exec-out screencap -p` en el
    primer segundo después de volver: **no se ve texto**.
  - Sal a otra app 30 s y vuelve: no pide; 70 s: pide.
  - Cierra el cuadro con Atrás: queda «Abrir».
  - `secure: true`: `screencap` sale negro; recientes, vacío.
  - Quítale el PIN al emulador: Servos se abre sin pedir.
- [ ] **Step 4:** `npm test`, `npm run typecheck`.
- [ ] **Step 5: Commit** `Ask for the phone's own lock, and keep Servos out of screenshots on Android`.

### Task 5: Windows: Windows Hello, el bloqueo de sesión y `content_protected`

**Files:**
- Modify: `src-tauri/Cargo.toml` (crate `windows` **en la versión que ya está en `Cargo.lock`, 0.62**, para no
  duplicarlo, con `Security_Credentials_UI`, `Win32_System_WinRT`, `Win32_System_RemoteDesktop`,
  `Win32_UI_WindowsAndMessaging`, `Win32_UI_Shell`, `Win32_Foundation`, `Foundation`, solo en
  `[target.'cfg(windows)'.dependencies]`). Las llamadas de WinRT van en `tauri::async_runtime::spawn_blocking`,
  esperando con `.get()`; el subclasificado de la ventana (`SetWindowSubclass`, con `DefSubclassProc` al final) se
  hace en `setup`, en el hilo principal,
  `src-tauri/src/lib.rs`, `src-tauri/capabilities/*` si los comandos lo piden, `src/app/main.tsx`
- Create: `src-tauri/src/lock.rs`, `src/app/frame/lockDesktop.ts`

**Interfaces:**
- Consumes: `LockPlatform` (tarea 1).
- Produces: comandos `lock_available() -> bool`, `lock_ask(reason: String) -> bool`, `lock_secure(on: bool)`; evento
  `'servos-bloquear'` cuando Windows se bloquea. `export function desktopLock(): LockPlatform` en `lockDesktop.ts`
  (con `invoke` y `listen`, como `desktop.ts`); `painted` no hace nada.

Lo que hace:
- `lock_available`: `UserConsentVerifier::CheckAvailabilityAsync()` = `Available`.
- `lock_ask`: `IUserConsentVerifierInterop::RequestVerificationForWindowAsync(hwnd de "main", reason)` para que el
  cuadro salga con Servos como dueña; `Verified` → `true`.
- Bloqueo de sesión: `WTSRegisterSessionNotification(hwnd, NOTIFY_FOR_THIS_SESSION)` en `setup` y un hook de mensajes
  de la ventana (`WM_WTSSESSIONCHANGE` con `WTS_SESSION_LOCK`) que emite `'servos-bloquear'`. Si Tauri no da acceso a
  los mensajes, subclasifica la ventana con `SetWindowSubclass`.
- `lock_secure(on)`: `window.set_content_protected(on)`. Al crear la ventana en `setup`, nada: la página llama
  `setSettings` al arrancar, antes de pintar algo de un proyecto.
- En `lockDesktop.ts`, `setSettings(s)` llama `lock_secure(s.secure)`.
- Fuera de Windows (`cfg(not(windows))`): `lock_available` da `false`.

- [ ] **Step 1: Prueba de Rust** en `lock.rs`: una función pura `verified(result: i32) -> bool` con su prueba
  `solo verificado pasa`, y `secure_from(json: &str) -> bool` (lo de `bloqueo.json`, `false` si no se entiende) con
  `lee sin capturas y se equivoca hacia apagado`.
- [ ] **Step 2:** `cargo test` en `src-tauri` → FAIL; implementa; → PASS.
- [ ] **Step 3: Prueba en Windows** (`npm run escritorio`; memoria `servos-tauri-build`): encender, cerrar y abrir
  (pide Hello), Win+L y volver (pide), minimizar 70 s y volver (pide), 30 s (no), cerrar el cuadro de Hello (queda
  «Abrir»), `secure` y una captura con Recortes (sale negra). Para los 5 minutos sin uso, una versión con
  `IDLE_MS` acortado solo en la prueba manual, sin commit.
- [ ] **Step 4:** `npm test`, `npm run typecheck`.
- [ ] **Step 5: Commit** `Ask for Windows Hello, lock with Windows, and keep Servos out of captures`.

### Task 6: Dónde se elige: la tarjeta, «Al abrir Servos» y «Cerrar Servos ahora»

**Files:**
- Create: `src/app/screens/LockSheet.tsx`, `src/app/screens/LockSheet.test.tsx`
- Modify: `src/app/screens/PersonMenu.tsx` (dos filas), `src/app/App.tsx` (abre la hoja; pasa `onLockNow`),
  `src/app/screens/Home.tsx` (la tarjeta), `src/app/frame/Actions.tsx` (`Suggestion` con un `extra?: ReactNode`
  opcional debajo del texto, para la fila de capturas), `src/app/i18n/{es,pt,en}.json`

**Interfaces:**
- Consumes: `lockSettings`, `saveLockSettings`, `MARGINS`, `lockPlatform` (tarea 1); `lockNow` (tarea 3).
- Produces:
  - `PersonMenu` recibe `onLockSheet()` y `onLockNow()`; `App.tsx` guarda si la hoja está abierta, como hace con
    `personMenu`. `Home` recibe `onLockSheet()`.
  - `export function LockSheet({ onClose }: { onClose(): void })`, con `Switch` de `Actions.tsx` y las opciones de
    radio como las de `PersonMenu`.
  - `export async function switchLock(on: boolean): Promise<boolean>` en `LockSheet.tsx`: pide `ask` y solo si pasa
    guarda `on`; si `available()` es `false`, apagar no pide nada y encender no se puede (da `false`).
  - `export function lockCardShows(projectPrivacy: Privacy, s: LockSettings, kind: LockPlatform['kind']): boolean`:
    `equipo`, `!s.on`, `!s.offered` y no `web`.

Lo que va (textos del diseño, «Cómo se ve», y propuesta §4):
- **Menú de la persona**: fila de dos líneas «Al abrir Servos» / «Pedir la huella o el PIN, capturas» (en la
  computadora «Pedir Windows Hello, capturas»); y, con el bloqueo encendido y no en la web, la fila «Cerrar Servos
  ahora», que cierra el menú y llama `lockNow()`.
- **La hoja**: el interruptor del bloqueo con sus dos frases; los tres márgenes (solo con el bloqueo encendido) como
  tres opciones de radio; el interruptor «Sin capturas» con su frase. En la web, solo la línea «En el navegador,
  Servos no puede pedir su huella. Para eso, use la app». Sin bloqueo propio: «Este teléfono se abre sin PIN. Para
  que Servos lo pida, primero póngale un PIN al teléfono» (computadora: la de Windows Hello de la decisión 7).
- **La tarjeta** en `Home`, en el lugar de las sugerencias, antes de la de copias, cuando
  `lockCardShows(privacyOf(proyecto a la vista), …)`: «Pedir al abrir» llama `switchLock(true)`; «Ahora no» y la
  acción guardan `offered: true`; la fila `extra` «Que no se puedan hacer capturas de Servos ›» abre la hoja. Sin
  bloqueo propio, la frase del PIN con «Entendido».

- [ ] **Step 1: Pruebas**: `la tarjeta sale solo para Solo el equipo, una vez, fuera de la web` (las combinaciones de
  `lockCardShows`); `apagar pide la credencial y no cambia si no pasa` (plataforma falsa con `ask` → `false`:
  `switchLock(false)` da `false` y `on` sigue `true`); `sin bloqueo propio, apagar no pide`; `en la web la hoja solo
  dice usar la app` (HTML de `LockSheet` con plataforma web); y que las claves nuevas existen en los tres idiomas (si
  `wording.test.ts` no lo cubre ya).
- [ ] **Step 2:** → FAIL. **Step 3:** implementa. **Step 4:** → PASS, `npm test`, `npm run typecheck`.
- [ ] **Step 5:** Mira la tarjeta, el menú y la hoja a 375 px y en ancho (`npm run dev` con un proyecto «Solo el
  equipo»; la plataforma web oculta la tarjeta, así que para verla pon `setLockPlatform` falso desde la consola), con
  la lista de `FILOSOFIA_DE_DISENO.md`.
- [ ] **Step 6: Commit** `Offer the lock once, and choose it in the person menu`.

### Task 7: En aparatos reales y en los documentos

**Files:**
- Modify: `docs/PROPUESTA_NO_EXPONER.md` (§5: G y H «Hecho», con la fecha y la rama), `docs/DISENO.md` (§5, una línea
  que remita al bloqueo hecho), `CLAUDE.md` no cambia.

- [ ] **Step 1:** Repite en el emulador lo de la tarea 4, ahora desde la tarjeta y la hoja, en es, pt y en.
- [ ] **Step 2:** En el teléfono de Abel (Samsung A56, `servos-pruebas/48/tel.sh`), con un APK de prueba firmado:
  huella real, pantalla apagada, volver sin ver el texto, «Cerrar Servos ahora», «Sin capturas». Abel tiene que
  poner su huella: avísale antes.
- [ ] **Step 3:** En Windows, lo de la tarea 5 desde la hoja.
- [ ] **Step 4:** Actualiza los documentos. `npm test`, `npm run typecheck`.
- [ ] **Step 5: Commit** `Mark the lock and no-screenshots done in the proposal`.
