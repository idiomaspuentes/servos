# El bloqueo de la app y «Sin capturas» (#37)

Diseño del 4 de diciembre de 2026. Sigue a [`PROPUESTA_NO_EXPONER.md`](../../PROPUESTA_NO_EXPONER.md), puntos G y H y
secciones 4 y 6, que Abel aprobó el 18 de octubre. Aquí se dice cómo se construye y lo que quedó por decidir desde entonces.

## Para qué

Algunos equipos traducen donde hacerlo es riesgoso. Si otra persona toma su teléfono o su computadora, no debería
poder abrir Servos ni ver lo que se traduce. La pantalla de Servos tampoco debería quedar en capturas, en grabaciones
ni al compartir la pantalla.

- **G, el bloqueo:** al abrir Servos y al volver a él, se pide la huella, la cara o el PIN **del propio aparato**. En
  Windows, Windows Hello. No hay ninguna clave nueva que recordar ni que perder.
- **H, «Sin capturas»:** la pantalla de Servos sale negra en capturas, grabaciones, pantalla compartida y apps
  recientes.

## Metas

- El bloqueo se ofrece una vez, en una tarjeta neutra, la primera vez que se abre un proyecto «Solo el equipo» en ese
  aparato. Se enciende o se apaga en el menú de la persona.
- Se vuelve a pedir según lo decidido el 18 de octubre (abajo, «Cuándo se pide»).
- «Cerrar Servos ahora» bloquea de un toque.
- «Sin capturas» lo elige cada quien para su aparato. Vale para todo Servos, no por proyecto.
- Android y Windows, en es, pt y en. Probado en el emulador, en un teléfono y en Windows.

## Fuera de esto

- **El nombre y el ícono discretos** (I, #39). La tarjeta de la propuesta tenía una fila para eso; se agrega con #39.
- **La versión web** (decidido con Abel el 4 de diciembre): en el navegador no hay huella ni Windows Hello, y no se
  pone un PIN propio de Servos, por la misma razón por la que no hay PIN por persona (DISENO.md §5): sería una clave
  que se olvida sin forma de recuperarla. La fila «Al abrir Servos» dice en el navegador, en una línea:
  «En el navegador, Servos no puede pedir tu huella. Para eso, usa la app». En la web no aparece ni la tarjeta ni
  «Cerrar Servos ahora».
- Cifrar lo guardado en el aparato (la propuesta lo deja para después).
- iPhone, Mac y Linux (#41). El diseño deja un lugar para ellos, pero no se construyen.

## Lo que sería un fracaso aunque funcione

- Que alguien quede fuera de su propio trabajo. El bloqueo usa la credencial del aparato, que su dueño ya sabe; si el
  aparato deja de tener bloqueo propio (le quitaron el PIN), Servos no puede pedir nada y **se abre**, y la fila lo dice.
- Que asuste o que prometa de más. Nunca «seguro» ni «protegido» a secas: una frase dice qué evita y otra qué no
  (propuesta, sección 4).
- Que el contenido se vea un instante antes de que aparezca la pantalla de bloqueo, al volver a Servos.
- Que la huella haya que ponerla a cada rato: por mirar el diccionario, por una llamada.

## Cómo se construye (la forma elegida)

Un plugin nativo propio en cada plataforma, como los que Servos ya tiene (`WindowPlugin`, `CopiesPlugin`,
`Door43Plugin` en Android; comandos de Tauri en `src-tauri/src/lib.rs`), y una sola capa en React que tapa la app.

Se descartaron:

- **Plugins de terceros** (por ejemplo `@aparajita/capacitor-biometric-auth`): no hay uno de Tauri que pida Windows
  Hello, y el de Capacitor no sabe cuándo se apaga la pantalla. Habría que escribir la parte nativa igual, y Servos
  dependería de un paquete más.
- **Bloquear solo desde la página** (con `visibilitychange`): en Android la WebView deja de dibujar cuando la app va al
  fondo, y al volver se vería un instante lo que había antes de que React pinte el bloqueo. La parte nativa tiene que
  tapar antes.

### Las piezas

1. **`src/app/frame/lock.ts`**, la regla, sin pantalla y con pruebas: guarda lo que eligió la persona y decide si hay
   que bloquear. Lo guardado es del aparato, no de la persona ni del proyecto (en `localStorage`, como lo demás del
   aparato): si está encendido, cuánto margen hay al salir, si «Sin capturas» está encendido y si la tarjeta ya se
   ofreció. Expone una pequeña interfaz por plataforma: `available()` (si el aparato tiene bloqueo propio),
   `ask(reason)` (pide la credencial y dice si pasó), `setSecure(on)` y los avisos de «se fue», «volvió», «se apagó la
   pantalla» y «se bloqueó Windows».
2. **`LockScreen`** (en `src/app/frame/`), la capa que tapa toda la app mientras está bloqueada. Es neutra: el fondo del
   tema, la marca pequeña y un solo botón, «Abrir». Se toca el botón y aparece el cuadro del sistema. **No muestra**
   nombres de proyectos, de personas ni de libros. Al abrir Servos, el cuadro del sistema aparece solo, sin tocar
   nada; si la persona lo cierra, queda el botón.
3. **Android, `LockPlugin.java`:**
   - `androidx.biometric` `BiometricPrompt` con `BIOMETRIC_WEAK | DEVICE_CREDENTIAL` (huella, cara o el PIN, patrón o
     contraseña del teléfono), desde Android 7 (ver «Decisiones del constructor», 6). `available()` usa `BiometricManager.canAuthenticate` con los mismos autenticadores.
   - **Pantalla apagada:** un receptor de `ACTION_SCREEN_OFF` registrado desde la app. Bloquea sin espera.
   - **Salir a otra app:** la hora de `onStop`; al volver (`onStart`), se compara con el margen elegido.
   - **Que no se vea nada al volver:** cuando hay que bloquear, el plugin tapa la WebView con una vista nativa del
     color del fondo **antes** de que la app vuelva a verse. La destapa cuando la página avisa que ya pintó su
     `LockScreen`. Así no hay un instante con el texto a la vista.
   - **«Sin capturas»:** `FLAG_SECURE` en la ventana, desde el primer momento si está encendido. Lo lee también en
     `onCreate` (de las preferencias nativas), para que la primera pantalla ya salga protegida.
4. **Windows (Tauri), comandos en `lib.rs`:**
   - Windows Hello con `Windows.Security.Credentials.UI.UserConsentVerifier` (crate `windows`):
     `CheckAvailabilityAsync` para `available()` y `RequestVerificationAsync` para `ask`. El cuadro tiene que salir
     delante de la ventana de Servos.
   - **Windows se bloquea:** el aviso de sesión de Windows (`WTSRegisterSessionNotification`, `WTS_SESSION_LOCK`) sobre la
     ventana de Servos.
   - **5 minutos sin teclado ni ratón:** se cuenta en la página (teclas, ratón, toques dentro de Servos). Con Servos
     minimizado o detrás de otra ventana, cuenta como «salir a otra app».
   - **«Sin capturas»:** `set_content_protected(true)` en la ventana, y `contentProtected` al crearla si está encendido.
   - **Que no se vea nada al volver:** al bloquear, la página pinta `LockScreen` de inmediato, porque en la
     computadora la página sigue dibujando con Servos detrás. Basta con eso.

### Cuándo se pide (decidido el 18 de octubre)

| Qué pasa | Teléfono | Computadora |
|---|---|---|
| Se abre Servos | Siempre | Siempre |
| Se apaga la pantalla | Siempre, sin espera | — |
| Windows se bloquea | — | Siempre, sin espera |
| Se sale a otra app y se vuelve | Si pasó más del margen: «Al salir», «Después de 1 minuto» (de entrada) o «Después de 5 minutos» | Igual, con Servos minimizado o detrás |
| Servos delante, sin uso | — | Tras 5 minutos sin teclado ni ratón |
| «Cerrar Servos ahora» | Al tocarlo | Al tocarlo |

Mientras el cuadro del sistema está abierto, Servos queda «afuera» para Android. Esa salida no cuenta.

## Cómo se ve

**La tarjeta** sale una sola vez, la primera vez que se abre un proyecto «Solo el equipo» en un aparato donde el
bloqueo está apagado y nunca se ofreció. Va arriba en la pantalla del proyecto (principio 12: su acción y «Ahora no»):

```
┌──────────────────────────────────────────┐
│ Solo el equipo puede ver este proyecto.  │
│ ¿Quieres que Servos pida la huella o el  │
│ PIN de este teléfono al abrirse?         │
│                                          │
│ [ Pedir al abrir ]          Ahora no     │
│ Que no se puedan hacer capturas de     › │
│ Servos                                   │
└──────────────────────────────────────────┘
```

- «Pedir al abrir» pide la credencial una vez: así se comprueba que funciona antes de encenderlo. Si pasa, queda
  encendido; si no, no cambia nada.
- La fila de capturas lleva a «Al abrir Servos».
- Si el aparato no tiene bloqueo propio, la tarjeta dice en su lugar: «Este teléfono se abre sin PIN. Para que Servos
  lo pida, primero ponle un PIN al teléfono», con «Entendido».
- En la computadora dice «esta computadora» y «Windows Hello».
- Tocar cualquiera de las dos opciones cuenta como «ya se ofreció»; no vuelve a salir en ningún proyecto.

**En el menú de la persona**, una fila de dos líneas, **«Al abrir Servos»**, con «Pedir la huella o el PIN, capturas».
Abre una hoja:

```
Al abrir Servos
──────────────────────────────────────────
Pedir la huella o el PIN               [ ● ]
  Con esto, quien tome el teléfono no puede abrir
  Servos sin tu huella o tu PIN. No sirve si Servos
  ya está abierto.

Volver a pedirlo al salir de Servos
  ○ Al salir   ● Después de 1 minuto   ○ Después de 5 minutos

Sin capturas                           [   ]
  Si lo enciendes, nadie puede hacer capturas ni
  grabar la pantalla de Servos en este teléfono,
  tampoco tú.
```

- Las opciones del margen se ven solo con el bloqueo encendido.
- **Para apagar el bloqueo hay que pasarlo:** se pide la credencial. Si no, quien tome el teléfono abierto lo
  apagaría.
- **Al encenderlo** también se pide, como en la tarjeta.
- En la computadora, «Windows Hello» en lugar de «la huella o el PIN».
- En el navegador, solo la línea de «Fuera de esto».

**«Cerrar Servos ahora»**, una fila en el menú de la persona, visible solo con el bloqueo encendido.

**La pantalla de bloqueo:**

```
            (marca pequeña)

              [ Abrir ]
```

Sin texto que diga Servos ni qué hay detrás: con #39 la marca podrá cambiar por la del nombre discreto.

## Los textos

Todos en `es.json`, `pt.json` y `en.json`. Los de la propuesta, sección 4, tal como están, más los de las tablas de
arriba. Hablan de quién puede ver, nunca de amenazas. Ningún texto suelto en un componente.

## Decisiones del constructor (Claude, 4 de diciembre)

Salieron de leer este diseño sin la conversación. Ninguna cambia lo que Abel pidió; Abel puede corregirlas.

1. **Quién decide cuándo bloquear.** Lo que eligió la persona se guarda en `lock.ts` y, en el teléfono, se copia al
   lado nativo (`SharedPreferences`) cada vez que cambia. **En Android decide el plugin**: sabe de la pantalla apagada,
   de `onStop` y `onStart` y del margen aunque la página no esté corriendo, y avisa a la página que bloquee. **En
   Windows decide la página**, que sigue viva con Servos detrás; Rust solo avisa del bloqueo de Windows y pide Windows
   Hello. Si lo nativo y la página no coinciden (se borró `localStorage`), vale lo nativo: es lo que protege.
2. **También al arrancar.** Con el bloqueo encendido, la tapa nativa de Android se pone en `onCreate`, antes de que
   cargue la WebView, y sale solo cuando la página avisa que pintó su `LockScreen`. Lo mismo después de que Android
   cerró la app en el fondo.
3. **La capa tapa, no reemplaza.** La app sigue viva debajo, para que una subida a Door43 o una copia en curso
   terminen, pero queda `inert` y `aria-hidden`: ni TalkBack, ni Tab, ni el botón Atrás llegan a ella. Atrás, con la
   app bloqueada, manda Servos al fondo.
4. **Un archivo que llega con la app bloqueada** (abierto con Servos o compartido a él) espera hasta que se pase el
   bloqueo, y entonces se abre «Recibir» como hoy. En Windows, abrir Servos otra vez cuando ya está abierto solo lo trae
   al frente: si estaba bloqueado, sigue bloqueado; si no, no se pide de nuevo.
5. **«Salir a otra app» en Windows** empieza cuando la ventana de Servos pierde el foco y termina cuando lo recupera.
   No cuentan el cuadro de Windows Hello ni el de guardar un archivo de Servos. El cuadro de Windows Hello sale con la
   ventana de Servos como dueña.
6. **Android 7 y 8 también.** `BIOMETRIC_WEAK | DEVICE_CREDENTIAL` funciona en todas las versiones desde la 7 con
   `androidx.biometric`, que en las viejas usa la pantalla de bloqueo del teléfono. Nada queda fuera por versión.
7. **Windows sin Windows Hello** (solo contraseña): no se ofrece, como un teléfono sin PIN. La tarjeta y la fila dicen:
   «Esta computadora no tiene Windows Hello. Para que Servos lo pida, configúralo en Configuración › Cuentas». Windows
   11 pide un PIN de Hello al instalarse, así que es raro.
8. **Si el aparato perdió su bloqueo propio**, el bloqueo de Servos no puede pedir nada: Servos se abre, la fila
   dice que el aparato ya no tiene PIN, y apagarlo no pide nada. Encenderlo de nuevo espera a que el aparato tenga
   PIN otra vez.

## Lo que se prueba

- **Con pruebas** (vitest), en `lock.ts`: cada fila de «Cuándo se pide», con el reloj simulado; que apagar pida la
  credencial; que sin bloqueo propio no se bloquee nunca; que la tarjeta salga una sola vez.
- **En el emulador:** bloqueo con PIN del emulador y con huella simulada (`adb -e emu finger touch 1`); apagar y prender
  la pantalla; salir y volver antes y después del margen; «Sin capturas» con `adb shell screencap` (sale negro);
  apps recientes.
- **En el teléfono de Abel** (Samsung A56, por `adb`): huella real, pantalla apagada, que no se vea el texto al volver.
- **En Windows:** Windows Hello, Win+L, minimizar y volver, 5 minutos sin uso (con el tiempo acortado en una versión de
  prueba), una captura con la herramienta de recortes.
- A 375 px, según la lista de [`FILOSOFIA_DE_DISENO.md`](../../FILOSOFIA_DE_DISENO.md).

## Lo que queda al constructor

- Los nombres exactos de las claves de traducción y de lo guardado.
- Cómo se avisan la página y el plugin de Android (eventos de Capacitor, como en `MainActivity.tellOnline`).
- La versión de `androidx.biometric` y del crate `windows`, y las funciones de este último que hay que encender.
