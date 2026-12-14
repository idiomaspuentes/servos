# Servos: diseño

Primera versión, 14 de octubre de 2026. Es un documento para conversar: lo que está marcado **Por decidir** todavía
no se decidió, y lo demás puede cambiar si al construirlo aparece algo mejor.

## 1. Para quién y para qué

Servos es la app con la que los traductores de Otras Lenguas traducen un libro de la Biblia usando los recursos que
el equipo produce en Taller: los textos puente (TPL y TPS), las notas, las preguntas, las palabras clave y la
academia.

Quienes la usan están en la selva o en zonas rurales, con poca o ninguna conexión. De ahí salen tres exigencias que
mandan sobre todo lo demás:

1. **Funciona sin internet, siempre.** Internet es un extra para subir a Door43, nunca una condición para trabajar.
2. **Teléfono y computadora por igual.** Android y Windows, y posiblemente iPhone. Una misma base de código.
3. **Los paquetes viajan en la mano.** Tarjeta SD, USB, Bluetooth o compartir cercano: lo que el aparato ya sabe
   hacer con un archivo.

## 2. Principios

- **Un archivo es la unidad de intercambio.** La app importa y exporta archivos; moverlos lo hace el sistema
  (menú de compartir, explorador de archivos). Servos no programa Bluetooth.
- **Nada se pierde.** Cada cambio queda en un diario con quién lo hizo; mezclar nunca borra trabajo en silencio.
- **Solo los choques reales llegan a una persona.** Lo que se puede unir solo, se une solo (sección 6).
- **Una decisión de mezcla se toma una vez.** Queda registrada y no vuelve a preguntarse (sección 6.4).
- **Una sola cosa obvia por pantalla.** Pensada primero para el teléfono, para gente poco habituada a la
  tecnología. La misma regla que Taller. Cómo se diseña cada pantalla: [`FILOSOFIA_DE_DISENO.md`](FILOSOFIA_DE_DISENO.md).
- **Preparada para lo que viene sin construirlo antes de tiempo:** traducción oral (sección 10), más idiomas de
  interfaz, más mini apps.

## 3. Cómo se usa

```
Personas de este aparato → Proyectos → Libro → Catálogo de mini apps → Mini app
```

1. **Elegir quién soy.** Cada instalación tiene varias personas. Cada una entra con su nombre, sin contraseña ni
   internet, y se cambia de persona como de perfil (sección 5).
2. **Elegir el proyecto.** Un proyecto es la traducción de un idioma. Puede ser de una persona o compartido por
   varias en el mismo aparato.
3. **Elegir el libro.**
4. **Elegir qué hacer con ese libro**, de un catálogo de mini apps. El flujo se parece al de `usfm-editor` (en
   `usfm-ast`): proyecto, libro, herramientas. La diferencia es que aquí cada herramienta es una mini app
   independiente que se suma al catálogo.

Las fases del trabajo existen, pero no son las de Taller ni van en el mismo orden. **Decidido (3 de diciembre de
2026):** cada libro tiene cinco pasos en un orden fijo: Estudio, Traducción, Revisión, Lectura con la comunidad y
Publicación (`PHASES` en `src/app/projects/model.ts`). El orden se sugiere pero no obliga: cualquier paso se abre
cuando se quiera. Los equipos no reordenan, quitan ni agregan pasos; quien coordina elige qué mini apps usa cada paso,
en Ajustes del proyecto. Reordenar costaría pantallas y conceptos, y ningún equipo lo ha pedido.

## 4. El catálogo de mini apps

Cada mini app recibe el libro, los recursos y la persona, y devuelve cambios al diario. Así se pueden agregar
nuevas sin tocar las demás.

| Mini app | Qué hace | Lo que reusa de Taller o de `usfm-ast` |
|---|---|---|
| **Estudio** | Leer el libro con sus recursos antes de traducir: textos puente, notas, preguntas, palabras, academia. Después de la introducción del libro, «Lo difícil de este libro»: los artículos de la Academia que usan sus notas, del más usado al menos, cada uno con sus notas en el libro; cada sección dice, plegado, cuáles tiene ([diseño](superpowers/specs/2026-11-11-lo-dificil-del-libro-design.md)) | La lectura de ayudas pegadas al versículo de Taller |
| **Traducción escrita** (el editor) | Escribir el borrador, por sección o por versículo, con los textos puente al lado | El editor de USFM de `usfm-ast`; las reglas de escritura del USFM de Taller (poesía, notas) |
| **Revisar con las notas** | Comprobar que cada frase difícil (las notas que enlazan a la Academia) quedó traducida como explica su nota y se entiende bien. Cuatro pasos por nota, uno a la vez: leer el versículo en el TPL o el TPS con la frase resaltada (la sección, plegada); entender la nota y su artículo de la Academia; marcar en el borrador las palabras que lo dicen; confirmar que dicen bien el sentido (sí, mejorarla ahora en el editor, dejarla para después). Por versículo, o por categoría y figura | La revisión de translationCore 3 y 4 y la Afinación de Taller (texto de referencia cambiable, marcar palabras con el dedo) |
| **Revisar con las palabras** | Comprobar cada uso de una palabra (términos clave, otros términos, nombres) con los mismos cuatro pasos. En el segundo, el artículo entero se despliega antes de seguir, para ver todos los sentidos de la palabra; el cuarto es comparar: si está bien aquí y cómo se tradujo en los demás lugares del libro (también los que faltan revisar), donde significa lo mismo, igual; donde significa otra cosa, según su sentido. Palabra por palabra, o por versículo | «Revisar palabras clave» de Taller; los dos revisores comparten `miniapps/checking` |
| **Revisar el pasaje** | Leer cada sección entera y pesarla con cuatro preguntas, una a la vez: ¿es fiel (dice lo mismo que la fuente), clara (se entiende a la primera), natural (suena como habla la gente), precisa (nombres, números, lugares, términos)? «Sí» pasa a la siguiente; «hay algo que mejorar» marca las palabras con el dedo y abre el editor o lo anota para después: la nota se ve bajo su versículo en el editor hasta que alguien la da por mejorada. Una respuesta vale mientras el texto no cambie | Los pasos y el marcado con el dedo de los otros revisores |
| **Alinear la traducción** | Unir cada palabra del borrador con la palabra de la fuente que traduce: el TPL por omisión, o el TPS, o el original (con las palabras del TPL debajo de cada palabra hebrea o griega). Cada fuente guarda su propia alineación, y los enlaces siguen a las palabras cuando el texto cambia | Las cajas y el banco de palabras de Taller, sobre el modelo de cajas de `usfm-ast` (`@usfm-ast/alignment-box-model`) |
| **Publicar** | Preparar una publicación, aunque sea parcial, sin internet | Sección 8 |

En el revisor de desafíos de Taller el propósito es que el TPL o el TPS se mantenga dentro de sus propias reglas.
Aquí el propósito es otro: que la traducción a la lengua del pueblo resolvió bien el desafío. La pantalla es casi
la misma; las preguntas no.

## 5. Personas y sesiones sin internet

- Cada persona se identifica con **su nombre más un identificador del aparato**, que la app crea sola la primera
  vez. Se muestra solo el nombre. Así, dos «Juan» en dos aldeas no se confunden cuando sus libros se juntan.
- No hay contraseña ni PIN por persona. **Decidido (3 de diciembre de 2026):** a quien toma el teléfono lo detiene el
  bloqueo de la app, que pide la huella, la cara o el PIN del propio teléfono ([`PROPUESTA_NO_EXPONER.md`](PROPUESTA_NO_EXPONER.md),
  G; #37). Un PIN por persona sería otra clave que olvidar, y sin internet no habría cómo recuperarla. Entre compañeros
  del mismo aparato basta el nombre que lleva cada cambio. **Hecho (4 de diciembre de 2026, #37):** el bloqueo y «Sin
  capturas», en [`superpowers/specs/2026-12-04-bloqueo-y-sin-capturas-design.md`](superpowers/specs/2026-12-04-bloqueo-y-sin-capturas-design.md).
- Un proyecto compartido en el mismo aparato tiene un solo libro y un solo diario; cada cambio lleva el nombre de
  quien lo hizo.
- Cuando haya internet, una persona puede vincular su nombre con su cuenta de Door43 para subir su trabajo
  (sección 8).
- **La primera vez** que se abre la app pregunta solo lo necesario: el idioma de la app y «¿Cómo se llama?», con un
  botón, «Empezar». Quien solo quiere conocerla entra al ejemplo. Otras personas que usan el mismo teléfono se
  agregan desde el menú de la persona. Quién usa el teléfono y quién trabaja ahora se guardan (en el prototipo:
  `servos.prototipo.personas`), para que cada cambio lleve el nombre correcto también después de cerrar la app.

## 6. Versiones y choques

Esta es la parte central del diseño. Hay que conversarla con ejemplos antes de construirla.

### 6.1 Por qué no basta con git

Sin internet, dos proyectos no parten del mismo punto. Git mezcla por líneas a partir de un ancestro común, y eso
da dos clases de choques falsos:

- **Dos cambios en la misma línea que son versículos distintos.** Un archivo tiene el versículo 1 en la línea 1 y
  el otro tiene el versículo 2 en la línea 1: git los ve como el mismo lugar y choca.
- **Dos proyectos que empezaron por separado** no tienen ancestro común; git ve todo el libro como un choque.

Los sistemas de choques de `usfm-ast` no resuelven bien estos casos. Servos tiene el suyo propio, construido
sobre lo que ya funciona en Taller.

### 6.2 La unidad es el versículo, no la línea

Lo tomamos de Taller (`src/domain/usfmVerseMerge.ts`, `usfmTrunkPatch.ts`, documentado en
`docs/PLAN_RAMAS_Y_COLISIONES.md` de Taller, con sus casos P1–P9 probados en `scripts/verify-usfm-merge.mts`):

- El libro se parte en **lugares**: `(capítulo, desde, hasta)`. Un versículo `\v 3` es `(c, 3, 3)`; un puente
  `\v 3-4` ocupa el 3 y el 4 como una sola unidad. Se parte por cada `\v`, no por línea: dos versículos en una
  línea son dos lugares.
- Lo que se compara es **el texto que se lee**: sin la alineación, con las notas como anclas, con los saltos de
  párrafo y de poesía como espacios. Cambiar solo el formato o solo la alineación no es un choque.
- Lo que no cambió se queda **byte por byte**; solo se reemplazan los versículos que cambiaron.

| Caso | Resultado |
|---|---|
| Versículos distintos, aunque estén en la misma línea | Se unen los dos, en orden |
| Un lado vacío y el otro escrito | Queda el escrito |
| Los dos con el mismo texto (sin contar espacios) | Queda ese, sin choque |
| Solo cambió el formato o la alineación | No es un choque de traducción |
| Solo un lado cambió el versículo desde lo que ya se tenía | Entra ese cambio |
| Los dos cambiaron el mismo versículo, distinto | **Choque real**: decide una persona |
| Un puente contra versículos sueltos, con texto en los dos | **Choque de estructura**: decide una persona |

**Unidos de otra manera** (en el prototipo): si aquí los versículos están separados (1, 2) y la otra copia los trae
unidos (1–2), o al revés, con texto en los dos lados, no se compara versículo por versículo (un texto dicho para 1–2
no es una versión del 1): se guarda un choque de estructura para el tramo entero, y la persona elige cuál forma
queda, con su texto, en «Dos versiones» o en el editor, donde la elección ocupa el lugar de las cajas. Si aquí no hay
nada escrito en el tramo, entra la forma recibida sin preguntar.

**Cómo decide la persona** (en el prototipo): las dos versiones, enteras, una debajo de la otra, cada una con lo
que la otra no tiene resaltado (palabra por palabra; una coma también cuenta); se toca la que se queda y el único
botón lleno la guarda. La que queda se corrige después como cualquier otra, en el editor. Se llega por tres lados:
al terminar de recibir («Elegir entre las dos versiones»), desde el libro (una tarjeta dice cuántos versículos
esperan) y en el editor, donde la elección ocupa el lugar de la caja hasta que se decide. Un versículo se puede dejar
para después; sigue esperando y el libro lo sigue contando.

### 6.3 El diario: qué cambió, quién, desde dónde

Cada proyecto lleva un diario de cambios por versículo, además del libro:

- quién (nombre + aparato), su número de orden, el lugar `(capítulo, desde, hasta)`;
- la **huella del texto del que partió** y el texto nuevo;
- cuándo.

Y cada proyecto recuerda **hasta dónde incorporó a cada persona**: «de Juan@aldea1, hasta su cambio 57». Al traer
el libro de alguien solo se miran sus cambios nuevos.

Con la huella de partida, la regla de la tabla anterior («solo un lado cambió desde lo que ya se tenía») se aplica
versículo por versículo, aunque los dos proyectos no compartan historia.

### 6.4 Las decisiones de mezcla se registran

Cuando hay un choque real y una persona decide («queda la de Juan», «queda la mía», o escribe una tercera versión),
la decisión entra al diario como un cambio más: qué versiones se compararon (sus huellas), cuál quedó y quién lo
decidió.

La próxima vez que se traiga el libro de esa persona:

- sus cambios ya incorporados no se vuelven a mirar (sección 6.3);
- y si llega otra vez el mismo par de versiones, la decisión ya está: no se pregunta de nuevo.

Solo vuelve a haber choque si alguien cambió ese versículo **después** de la decisión.

### 6.5 Dos proyectos que empezaron por separado

La primera vez que se juntan no hay historia común:

1. Se compara el libro versículo por versículo con las reglas de 6.2. Lo igual y lo que solo tiene un lado se une
   solo.
2. Lo distinto se presenta una vez, versículo por versículo, en el solucionador.
3. Cada decisión queda registrada (6.4), y desde ahí los proyectos se siguen juntando: la segunda vez solo se miran
   los cambios nuevos.

**Siguen siendo proyectos distintos que se alimentan entre sí** (decidido el 14 de octubre). Nadie pierde su
proyecto al juntarse: cada persona sigue trabajando en el suyo, y cada mezcla le trae lo de los demás.

### 6.6 Un caso: la reunión

Tres traductores de la misma etnia, Ana, Beto y Carla, trabajan en comunidades distintas, cada uno en su teléfono.
Para verse viajan horas a un lugar donde probablemente tampoco hay internet. Carla no puede viajar, pero manda su
traducción en una tarjeta SD.

1. **En la reunión**, alguien toma el papel de quien mezcla: uno de ellos o una persona de fuera (6.7). Importa los
   paquetes de trabajo de Ana, Beto y Carla.
2. **Se mezcla.** Lo que no choca se une solo. Los choques reales se deciden ahí, entre los presentes, versículo por
   versículo; cada decisión queda en el diario con quién la tomó.
3. **Cada uno se lleva la mezcla**: Ana y Beto la importan en sus teléfonos. A Carla se le devuelve en la misma
   tarjeta, como un paquete de trabajo más.
4. **Mientras tanto Carla siguió trabajando.** Cuando importa la mezcla:
   - lo suyo que ya estaba en la mezcla no se vuelve a mirar;
   - lo que cambió después de mandar la tarjeta entra solo si nadie tocó esos versículos en la reunión;
   - solo choca si cambió un versículo que la reunión resolvió de otra manera. Es un choque verdadero (los dos lados
     cambiaron desde el mismo texto), y lo decide ella, o se deja para la próxima reunión.
5. **La próxima vez** que alguien traiga la tarjeta de Carla, las decisiones de la reunión ya están: no se vuelven a
   preguntar.

Lo que hace falta para que esto funcione es lo de 6.3 y 6.4: cada cambio sabe de qué texto partió, cada proyecto
sabe hasta dónde incorporó a cada persona, y las decisiones viajan dentro de los paquetes.

### 6.7 Quién mezcla y quién decide

- **Cualquiera del proyecto** puede mezclar y decidir un choque.
- En una reunión, uno de ellos o alguien de fuera toma el papel de quien coordina y hace las mezclas. Entre ellos
  deciden también quién publica en Door43.
- Sin internet no hay cómo comprobar permisos, y no hace falta: la app confía en el grupo y **deja constancia**.
  Cada decisión dice quién la tomó y dónde (en qué aparato, en qué mezcla).

### 6.8 La alineación

- Se alinea por defecto con **la versión de referencia principal**: el TPL o su análogo en otro idioma (por
  ejemplo, el ULT en inglés). Se puede alinear también con otras.
- La alineación es una capa aparte, guardada por versículo y por texto de referencia, con la huella del texto del
  versículo al que pertenece. Puede viajar sola o junto con el libro.
- **En una mezcla, la alineación sigue a su texto:** si gana la versión de Ana de un versículo, gana con ella su
  alineación, porque se hizo sobre ese mismo texto. Si el texto que queda no es exactamente aquel sobre el que se
  alineó (porque alguien lo reescribió al decidir), la alineación de ese versículo queda **por revisar**, no se
  borra en silencio. Taller hace lo mismo con su huella de alineación.
- Dos alineaciones distintas del mismo texto con la misma referencia, hechas por separado (ninguna sabiendo de la
  otra): es un choque de alineación y se decide como los de texto. **Decidido con Abel el 19 de octubre**, en lugar
  de lo acordado el 14: el mismo nombre en dos aparatos puede ser otra persona (una Ana en un aparato y otra Ana en
  otro), así que no se da por hecho que es la misma; y **la fecha no decide un choque, lo decide la elección que
  hace una persona** (el reloj de un aparato sin internet puede estar mal). Lo mismo cuando ninguna de las dos se
  hizo sobre el texto que quedó: se elige, y la elegida queda por revisar.
- **Hecho** (16 de octubre de 2026): la capa está en el corazón (`src/core/alignment.ts`) y dentro de cada libro; el
  choque de alineación se elige en el alineador («Bea alineó este versículo de otra manera. ¿Cuál queda?»).
- **La alineación alimenta el glosario** (idea del 15 de octubre, para la mini app de revisión «Alineación»): al
  alinear un versículo con el original, la palabra con que se tradujo cada palabra del hebreo o del griego se anota
  en el glosario del proyecto (en el archivo de esa palabra, sección 7), con el versículo como ejemplo. Lo que el
  equipo decidió a mano queda como está; lo que sale de alinear se agrega como otra forma usada, para que el revisor
  vea de un vistazo si una palabra se tradujo siempre igual o de varias maneras.

### 6.9 Dónde se guarda

- El libro en USFM, como en Door43, para que sea legible fuera de la app.
- El diario y el registro de lo incorporado, en archivos propios junto al libro.
- **Git (`isomorphic-git`)** como respaldo y como formato para subir a Door43. Git guarda; la mezcla la decide
  Servos. **Hoy no se usa:** Publicar sube por la API de Door43, archivo por archivo con su `sha` (sección 8), y el
  respaldo son las copias en la tarjeta y Compartir. **Decidido (3 de diciembre de 2026):** git sigue en el plan como
  trabajo futuro (#60).

### 6.10 Todos traducen lo mismo: juntar las versiones

Acordado el 16 de octubre. Algunos equipos no se reparten el trabajo: todos traducen lo mismo (el capítulo 1, por
ejemplo) y después juntan lo mejor de cada uno, eligiendo una versión o haciendo una mezcla de todas.

- **Un solo formato, varias vías.** El trabajo de cada quien llega como el paquete de siempre: por USB, tarjeta o
  Bluetooth, o por Door43, que es un buzón más (cada quien sube su paquete al repositorio del proyecto). Git no junta
  el USFM: lo junta Servos, versículo por versículo, venga de donde venga.
- **Donde sea.** Se puede juntar entre todos frente a una computadora, una persona que recibe el trabajo de todos, o
  cada quien en la suya. Una decisión es una línea del diario: viaja con el libro y cierra la elección en todos los
  aparatos. Si dos personas juntan por separado el mismo versículo y dejan textos distintos, no gana una en silencio:
  se vuelve a elegir entre lo que dejó cada una. Una decisión tomada sabiendo de otra la reemplaza.
- **Todas a la vez, una decisión.** De un versículo se ven todas sus versiones juntas, cada una con quienes la
  escribieron (dos que escribieron lo mismo son una versión, «Ana y Dani»). Una sola decisión, sea una versión o una
  mezcla, cierra todas y no se vuelve a preguntar a nadie.
- **La pantalla va por sección; los datos, por versículo.** Se traduce por secciones y la fluidez se juzga leyendo el
  pasaje entero; guardado por versículo, la mezcla puede ser fina y lo demás se sigue juntando solo. La pantalla
  «Juntar»: (1) leer la sección de cada uno de corrido, con lo que cambia resaltado; (2) quedarse con la de alguien
  para toda la sección, de un toque; (3) bajar versículo por versículo, solo donde difieren, para elegir uno o hacer
  una mezcla.
- **En el teléfono, se elige tocando.** Elegir una versión o armar la mezcla no pide teclado: se tocan las frases de
  cada versión que se quedan. El teclado es solo para retocar la mezcla ya armada, y mientras está arriba se ve solo
  la mezcla, como en el editor.
- **El equipo dice cómo trabaja**, por libro o capítulo: «repartido» (cada quien su parte) o «todos traducen lo
  mismo». En el segundo, las versiones distintas no son choques: al recibir se dice «llegó la versión de Bea del
  capítulo 1», el libro muestra lo que falta juntar, y una sección cuenta como hecha cuando se juntó.

Hecho: el corazón (`decideAll`, `versionsAt`, `gather`), las dos decisiones por separado y la pantalla «Juntar»
(`GatherScreen`, sobre el boceto acordado): la sección de cada uno en pestañas, sin resaltar, y «Quedarse con la de
Bea en 1:1–3»; versículo por versículo, todas las versiones a la vez con lo que cambia resaltado; la mezcla en trozos
que se leen como su versículo (cortados en sus signos, y un tramo de más de siete palabras otra vez, en cualquier
idioma), con la propuesta de la app punteada; «Retocar» con solo la mezcla a la vista; y «Deshacer» lo último
mientras nada más se escribió. Y el modo de trabajo: en «Más» del libro, «Cómo trabaja el equipo» (Por partes ·
Todos lo mismo), que viaja con el libro; con «Todos lo mismo», al recibir se dice «Llegó la versión de Bea» y la
tarjeta del libro cuenta secciones para juntar y de quiénes llegaron versiones. En los dos modos, un versículo con
versiones esperando no cuenta como traducido hasta que se junta. Y Door43 como vía: en «Más» del libro, «El trabajo
del equipo en Door43» deja el paquete de cada uno, con el sonido de sus tomas, en un repositorio privado junto al
del proyecto (`{repo}-servos`, o `{repo}-trabajo` en los de «Solo el equipo»), como adjunto de su *release*
«trabajo» (uno por persona y teléfono, que se reemplaza sin dejar historia: git guardaría cada toma regrabada para siempre), y trae el de los demás para recibirlo como uno
que llegó por tarjeta: se ve antes qué trae cada uno, y traer lo mismo otra vez no trae nada nuevo. Probado contra
el mock y en QA. Las tomas se graban a 32 kbps.

### 6.11 Lo que espera internet

Acordado el 17 de octubre. Casi siempre se trabaja sin internet, así que lo que necesita Door43 se pide igual y
espera en el teléfono: subir el proyecto, marcar una versión, dejar el trabajo para el equipo y traer el de los demás.

- **Se pide sin internet.** Los botones lo dicen («Subir cuando haya internet», «Dejar mi trabajo cuando haya
  internet»), y la pantalla muestra lo que espera, con «Quitar» para no enviarlo. Si el teléfono dice que hay internet
  pero Door43 no responde (una red sin salida), lo intentado queda esperando igual, y se dice.
- **Una vez cada cosa.** Pedir lo mismo dos veces lo deja una vez. Marcar una versión sube antes, así que ocupa el
  lugar de una subida que esperaba; hecho después con internet desde su pantalla, lo que esperaba hacer lo mismo se
  quita.
- **Cuando vuelve internet, se pregunta.** Al volver la conexión, o al abrir la app con ella, sube una hoja, «Ya hay
  internet», con lo que espera de la persona que usa el teléfono: qué va, a dónde (el repositorio del proyecto o el
  del trabajo del equipo), con cuántas grabaciones, cuándo se pidió y si el libro cambió desde entonces. Un botón lo
  envía todo; cada cosa se puede quitar; «Ahora no» espera hasta la próxima vez que vuelva la conexión. No sube
  mientras se escribe: espera a que se suelte el campo.
- **Va como está al enviarse**, no como estaba al pedirse: se sube el trabajo más reciente, y la hoja avisa si
  cambió. El número de la versión lo dice Door43 al momento (si no responde, no se adivina).
- **Lo de cada persona va con su cuenta**, y solo a ella se le pregunta. Lo que no se pudo enviar sigue esperando con
  su problema; sin conexión a mitad de camino, lo demás no se intenta.
- **Traer** no envía nada: al decir que sí se abre el trabajo del equipo, que trae lo de los demás para verlo antes
  de recibirlo.

Hecho en el prototipo (`outbox.ts`, `WaitingSheet`), probado con un Door43 de mentira en la página y en las pruebas.

La copia en Door43 (sección 8) no espera aquí ni pregunta: el sí se dio una vez, al prenderla.

**Subir no pisa lo que subió otro** (acordado con Abel el 19 de octubre). Cada teléfono recuerda, de cada libro, la
última versión que vio en Door43 (la que subió o la que trajo), con su texto. Al subir, un libro se escribe solo si
Door43 todavía tiene esa versión, o una cuyos versículos este teléfono ya tiene todos (el trabajo llegó por otro lado:
una tarjeta, el trabajo del equipo). Si no, ese libro no se sube y se dice: «En Door43, Jonás tiene cambios de otra
persona que no están en este teléfono. Para no borrarlos, no se subió». El botón lleno pasa a «Traer lo de Door43»,
que abre «Recibir» con ese libro: qué trae y qué cambia, y nada se aplica antes del último paso. Se compara de a tres
con lo último visto: lo que cambió solo en Door43 entra, lo que cambió solo aquí queda, y solo lo que cambió en los dos
lados va a «Juntar». Después se sube otra vez. Una subida que esperaba internet hace lo mismo: no sube ese libro, sigue
esperando con su motivo, y la hoja «Ya hay internet» ofrece «Traer lo de Door43». Lo traído va firmado con quien lo
subió, como lo nombra Door43 (su nombre completo o su usuario; «Door43» si no lo dice). Y mientras un libro tiene
versiones traídas de Door43 esperando en «Juntar», no se sube: subirlo pondría la versión de aquí sobre la otra antes
de elegir. Se dice, con «Ir a juntar» (`publishing.ts`, `door43Copy`, `knowsAll`, `waitsFromDoor43`; probado en
`subirSinPisar.test.ts` y en la app con un Door43 de mentira).

## 7. Los paquetes

| Paquete | Qué lleva | Quién lo hace |
|---|---|---|
| **Paquete de Recursos de Traducción** | Los textos puente, notas, preguntas, palabras y academia de uno o varios libros, con su versión | Se arma desde lo publicado por Taller en Door43 |
| **Paquete de trabajo** | El libro de un proyecto, su diario y su registro de lo incorporado | Lo exporta una persona desde Servos |
| **Paquete de interfaz** | La traducción de la app a un idioma (sección 9) | Lo exporta quien tradujo la interfaz |
| **La app misma** | El instalador (APK, instalador de Windows) | Para instalar sin internet |

- Cada paquete es **un solo archivo** con un manifiesto que dice qué es, de qué versión y para qué libro.
- **Los instaladores traen los paquetes** (decidido el 19 de octubre, para el primer taller): las apps para Windows y
  para Android llevan dentro los paquetes del español y de los originales, y los abren solas la primera vez, sin
  preguntar. «Recibir textos y ayudas» sigue para otro idioma o un paquete más nuevo. La app web no los trae.
- **El Paquete de Recursos de Traducción es el «paquete de idioma» de tc-study** (decidido el 14 de octubre). Su
  formato está en `bt-synergy/apps/tc-study/docs/cache-data-structure.md`, sección 6, y lo hace y lo abre el paquete
  `@bt-synergy/language-pack` (en `master` de `bt-synergy`, en el commit que fija `bt-synergy.ref`). Lleva las filas del catálogo, los recibos,
  el texto fuente del idioma y el original griego o hebreo, y además lo ya construido: las vistas preparadas, las
  citas de cada nota resueltas en el original y en cada texto destino, y los títulos de los artículos. Así se abre
  sin internet y ya listo para leer. Servos guarda esas filas con las mismas claves de caché que tc-study.
  El formato, cómo se hace y viaja, cómo lo usan Servos, tc-study y translation-helps-mcp, y qué le falta para ser
  un formato compartido: [`PAQUETES_DE_IDIOMA.md`](PAQUETES_DE_IDIOMA.md). La siguiente versión, con enlaces entre
  libros (una palabra o un artículo en toda la Biblia): [`PAQUETES_ENLAZADOS.md`](PAQUETES_ENLAZADOS.md).
- **Decidido el 14 de octubre:**
  - Los paquetes se preparan con el mismo código en tres lugares: dentro de la app cuando hay internet, con un
    comando, y en un servidor que guarda la última versión de cada paquete, con la mayor compresión, para bajarla
    desde una página de la web oficial.
  - Un paquete puede ser un idioma entero o un solo libro. Los idiomas originales (griego y hebreo) van en paquetes
    aparte, porque sirven para todos los idiomas.
  - Los recursos de un idioma son los mismos que encuentra la página Read de tc-study: lo marcado `tc-ready` en
    Door43 para ese idioma, de cualquier dueño.
- El plan para sacar de tc-study la tubería que descubre, descarga y construye los recursos está en
  `bt-synergy/docs/LANGUAGE_PACKS_PLAN.md`.
- Falta sacar de la app tc-study a paquetes compartidos el código que construye y muestra las citas y los títulos
  (`apps/tc-study/src/features/helps`), para que Servos pueda reconstruirlos si un paquete viene sin ellos.
- **El léxico viaja en el paquete de idioma** (decidido el 15 de octubre): los léxicos que usa Taller en Door43
  (`es-419_uhl` para hebreo y arameo, `es-419_ugl` para griego; un archivo por número Strong, `content/7121.json`).
  Al tocar una palabra, el léxico es la última ayuda, con el sentido que da para ese versículo primero (la numeración
  hebrea de algunos versículos se convierte como en Taller).
- **El glosario del proyecto es un archivo por palabra** (decidido el 15 de octubre), como los léxicos: en Door43,
  el repositorio `<idioma>_tg` con `content/H7121.json` = `{ "strong", "entries" }`; una expresión vive en el archivo
  de su primera palabra. Cada capítulo lee solo los archivos de sus palabras, y dos traductores que agregan palabras
  distintas no tocan el mismo archivo. Entre computadoras viaja, por defecto, solo lo cambiado desde la última vez.
  Las entradas conservan las columnas del glosario de Taller, y se recibe su TSV; para que las dos apps compartan
  el repositorio, Taller tendría que pasar a este formato.
- **El paquete de trabajo** (decidido el 15 de octubre). En la app se llama **«Compartir»** y **«Recibir»**, sin
  nombre técnico; el archivo termina en `.servos`.
  - **Qué lleva:** un índice (qué proyecto, de quién, cuándo, qué libros) y, por cada libro, el texto (con los
    versículos unidos, como `\v 1-2`), su diario, y lo que va pegado a cada versículo con la huella del texto sobre
    el que se hizo: la alineación con cada fuente, las revisiones con notas y con palabras, las notas de estudio y las
    grabaciones. Del proyecto: el glosario, los ajustes y las mini apps de cada paso.
  - **El formato** (decidido el 16 de octubre, versión 2): un JSON con `format: "servos-compartir"`, `version: 2`,
    quién y cuándo, el proyecto, el glosario y, por libro, `state`: el USFM y el diario del corazón (`src/core`). Los
    choques sin decidir viajan también (desde el 16 de octubre): quien recibe el libro los ve donde tiene una de las
    dos versiones, desde su lado, y una decisión tomada en cualquier aparato los cierra en todos.
    Un archivo de la versión 1 (versículos sueltos) se sigue leyendo: se vuelve una copia del libro, cada versículo
    como cambio de quien lo escribió, y se junta igual; lo mismo un archivo USFM que se agrega.
  - **Va todo, sin preguntar** capa por capa. El diario hace que traer lo mismo dos veces no duplique nada.
  - **Compartir:** desde un libro («Más › Compartir este libro») o desde los ajustes del proyecto («Compartir el
    proyecto», con los libros marcados; todos de entrada). Se puede mandar parte de un libro («Jonás 1:1–10»).
    En un proyecto «Solo el equipo», el archivo va cerrado con la contraseña del equipo, que se elige la primera vez
    y el aparato recuerda, y se llama `copia-18-10.servos`, sin el proyecto, el libro ni la persona; al recibirlo se
    pide esa contraseña, salvo que el aparato ya la tenga (18 de octubre; `PROPUESTA_NO_EXPONER.md`).
  - **Recibir** («Agregar un proyecto › Recibir», o desde el libro), en tres pasos, sin aplicar nada antes del último:
    qué trae (de quién, cuándo, qué libros y el glosario); dónde va (si el proyecto ya está en el aparato, se junta
    con él; si no, se elige: **agregarlo como proyecto nuevo o juntarlo con uno propio del mismo idioma**, el caso de
    6.5); y qué libros, cada uno con lo que cambia aquí («12 versículos nuevos · 40 iguales · 3 escritos distinto,
    para elegir»; «libro nuevo para usted»).
  - **Al juntar, cada capa sigue a su texto** (6.2 y 6.8). El texto, con la mezcla del corazón: lo que solo tiene
    un lado entra; un cambio que este aparato ya había incorporado (o más viejo) no vuelve; una elección ya hecha se
    aplica sin preguntar; lo que dos personas cambiaron por separado desde el mismo texto queda como dos versiones
    para elegir (o, si unieron versículos de otra manera, como un tramo para elegir entero); la alineación entra si se hizo sobre el texto que queda, y si no
    queda por revisar, nunca borrada; de dos revisiones de una nota, de una palabra o de una pregunta de un pasaje
    queda la dada sobre el texto que queda; de dos sobre el mismo texto, la que se dio sabiendo de la otra, y dos
    dadas por separado que dicen cosas distintas quedan las dos: la de aquí sigue y la otra espera a su lado para que
    una persona elija (responder otra vez es elegir). En el revisor, esa nota o palabra queda «respondida de dos
    maneras», no como hecha; al abrirla se ven las dos respuestas, una debajo de la otra, con quién dio cada una, sus
    palabras marcadas y su comentario, y se toca la que queda («Quedarse con esta respuesta»). La fecha no decide (19 de octubre; sección 6.8). Un «sí» de un
    pasaje dice siempre lo mismo: dos sobre el mismo texto son una sola respuesta; lo visto para mejorar se junta, y
    lo marcado mejorado sigue mejorado; el glosario se junta palabra por palabra (una traducción
    distinta queda como otra forma); dos notas de estudio distintas sobre los mismos versículos quedan las dos, cada
    una con su autor; de las grabaciones, ninguna toma se pierde, y la que suena sigue a las elecciones: la elegida
    (o grabada) sabiendo de la otra cuenta, y dos elegidas por separado dejan sonar la de aquí mientras la otra
    espera; en «Traducción oral» se escuchan las dos y se toca la que queda (19 de octubre).
- Al importar, la app dice qué trae y qué cambia antes de aplicarlo.
- Un paquete de recursos más nuevo puede reemplazar a uno anterior; el trabajo hecho no se toca, pero la app avisa
  qué notas o textos cambiaron en los versículos ya traducidos.
- **Saber que hay recursos nuevos** (acordado con Abel el 19 de octubre). Cada recurso lleva su versión,
  `{etiqueta}#{publicado}`, y una sola comparación (`src/resources/freshness.ts`) dice, para otra copia, si es nueva
  aquí, más nueva, la misma, más vieja u otra que no se puede ordenar (entonces no se adivina). La usan tres lugares:
  - **Recibir textos y ayudas** (hecho): cada recurso del paquete lleva su etiqueta («Más nueva», «La misma», «Más
    vieja: queda la de aquí»). Solo se reemplaza lo más nuevo, nunca se vuelve a una versión anterior; el botón dice
    «Actualizar» cuando algo se reemplaza, y si el aparato ya tiene todo, igual o más nuevo, lo dice y deja «Abrir
    igual» con borde (completa lo que falte). Un paquete de algunos libros no reemplaza un recurso del que el aparato
    tiene más libros: un recurso es de una sola versión, y los otros libros quedarían con el texto viejo y sin las
    citas de sus notas; se dice qué paquete hace falta. Antes, un paquete más nuevo se saltaba sin decir nada.
  - **Compartir** llevará las versiones de las ayudas que usó quien manda el `.servos`, y Recibir dirá si un
    compañero tiene algo más nuevo y a quién pedírselo.
  - **Con internet** (hecho; plan 3, parte C1, en `src/resources/online/`): los textos y las ayudas bajan por partes
    del Worker de translation-helps, ya preparados, como en un paquete; ya no se mira Door43.
    - Un libro que no está en el aparato se baja al crearlo, o al abrirlo con el botón «Bajar sus textos y ayudas ·
      3,4 MB», con su tamaño a la vista. Mientras baja, se sigue usando la app.
    - Al abrir la app, al volver a ella y al volver la conexión, se busca si hay algo nuevo: a lo sumo cada tres
      horas, y nunca mientras se escribe. Lo nuevo de los libros que ya están se ofrece en Inicio con su tamaño,
      con «Bajar» y «Ahora no» (que vale hasta la versión siguiente). Lo bajado se aplica sin interrumpir, en una
      pausa de lo que se escribe, y después se dice qué cambió en lo ya traducido, como al recibir un paquete.
    - Los paquetes de archivo siguen igual (los que trae la app, «Recibir textos y ayudas», SD o USB). Lo que un
      paquete trae se olvida de las partes, y con internet se vuelve a ofrecer en Inicio para bajarlo por partes: cuesta
      bytes, pero el aparato nunca cree tener lo que ya no tiene.
    - El servidor es el de producción. Con `?packs=staging` en la dirección se usa el de prueba, para probar; queda
      elegido, y se cambia en «Acerca de Servos». Mientras producción no sirva partes, la app dice «No se pueden bajar
      ahora».
    - Más adelante (C2): bajar todo el idioma de una vez, bajar solo con wifi y saber cómo es la conexión.
  - **Qué cambió en lo ya traducido** (hecho): antes de abrir un paquete que reemplaza algo, para cada proyecto cuyo
    idioma de ayudas es el del paquete y cada libro suyo que el paquete trae, se leen sus versículos ya escritos (los
    de un tramo unido, cada uno): las notas de cada uno (id, texto y cita) y su TPL y TPS. Hay que leerlo antes,
    porque al reemplazar se escriben encima. Después de abrir se vuelven a leer y se comparan
    (`src/app/projects/helpsChanges.ts`): nota nueva, nota cambiada (con lo que decía), nota quitada (con lo que
    decía), y si cambió el TPL o el TPS. Lo que cambió se guarda por proyecto y libro (`servos.recursos.cambios`);
    si llega otro paquete antes de que se vea, se junta, y cada nota guarda lo que decía primero.
    - El último paso de Recibir dice «Cambió algo en N versículos que ya tradujo», una fila con › por versículo
      (hasta ocho; el resto se cuenta y queda marcado en el editor) con lo que cambió dicho corto («Nota cambiada ·
      TPL»), y el botón lleno lleva al primero en el editor. Si no cambió nada en lo traducido, no se dice nada
      (principio 6).
    - En el editor, bajo la caja de ese versículo, una sola fila: la etiqueta teñida «Ayudas cambiadas» con lo mismo
      dicho corto, y ▾. Desplegada, dice lo que decía cada nota y cada texto, y el chip «✓ Ya lo vi» quita la fila.
      Una fila y no más, para que las cajas de una sección sigan juntas. En Ayudas, la nota cambiada lleva «Nota
      cambiada» y «Lo que decía antes ▾»; la nueva, «Nota nueva».
    - Una revisión con las notas hecha antes de que su nota cambiara vuelve a quedar por hacer (`cambio`), aunque ya
      se haya visto el cambio; se abre desde leer la nota, con las palabras que se marcaron, y dice por qué.

## 8. Publicar

Como en `usfm-editor`:

- **Sin internet** se prepara una publicación, completa o parcial (algunos capítulos o libros), con su número de
  versión.
- **Con internet**, la publicación pendiente se sube a Door43: el libro, su historia y la versión.
- Quien sube necesita su cuenta de Door43; ahí se vincula su nombre de Servos con esa cuenta.

**Decidido (15 de octubre de 2026), y hecho en el prototipo** (mini app «Publicar en Door43», paso Publicación):

- **Un repositorio por proyecto**, en una **organización del equipo** en Door43, elegida una vez por quien coordina
  (se propone `{idioma}_reg`). Es un Resource Container (`rc0.2`, `type: bundle`, `format: text/usfm3`): cada libro
  como `NN-LIBRO.usfm` (numeración de USFM: Génesis 01 … Malaquías 39, Mateo 41 …) y un `manifest.yaml` que los nombra
  con el nombre que el equipo dio a cada libro. El repositorio se crea al publicar la primera vez.
- **Se sube todo lo traducido**, cada vez; Door43 guarda la historia de cada subida. Un archivo igual al que ya está
  no se vuelve a escribir, y uno que cambió se actualiza con el `sha` que tiene allá: si alguien subió en el medio,
  se dice, no se pisa. Una **versión con número** (`v1`, `v2`…, un *release*) se marca aparte, cuando el equipo da por
  bueno lo que está en Door43; se puede marcar sin volver a subir cuando lo del teléfono ya está allá sin cambios.
  Las grabaciones no van a git (Door43 no tiene LFS, y git guardaría cada toma para siempre): la que cuenta de cada
  versículo va adjunta a la versión, un `audio-LIBRO.zip` por libro. Probado en QA el 17 de octubre.
- **La alineación con el original va en el USFM**, donde la hay: cada palabra como `\w`, los grupos en
  `\zaln-s`/`\zaln-e` con Strong, lema y morfología, como los escriben las herramientas de unfoldingWord.
- **La cuenta**: cada persona vincula la suya una vez en el teléfono (menú de la persona › Cuenta de Door43). La
  contraseña se cambia por una llave (*token*) en una sola petición y no se guarda; también se puede pegar una llave
  hecha en Door43. Se ofrece Door43 y su copia de prueba (QA); al programar, un Door43 de mentira en la computadora
  (el de Taller, `npm run mock:door43`).
- **Sin internet** no se pierde nada: el trabajo está en el teléfono, y la pantalla dice libro por libro si cambió
  desde la última subida. Subir y marcar una versión se piden igual, y esperan a que haya internet y a que la persona
  diga que sí (6.11). Falta todavía subir el diario («su historia») junto con los libros.
- El cliente de Door43 es el de Taller (`packages/dcs-client`), copiado en `src/door43/dcs`.

**Empezar en Door43** (acordado con Abel el 26 de octubre, hecho en el prototipo). Muchos de quienes vinculan una
cuenta nunca oyeron de Door43:

- **La hoja de la cuenta dice qué es Door43** antes de pedir nada («un sitio en internet donde los equipos de
  traducción guardan y publican su trabajo. Es gratis…») y ofrece «Crear una cuenta en Door43 ›», que abre la página
  de registro de Door43 (`/user/sign_up`) en el navegador. La app no crea cuentas; dice que se vuelva y se vincule.
- **La organización del equipo.** Donde quien coordina elige el lugar del proyecto, la pregunta es «¿En qué
  organización de Door43 guarda el equipo su trabajo?», con una línea sobre qué es una organización. Debajo de las
  suyas, «Crear una para el equipo ›» (se propone el idioma y «reg»; «Quién puede ver lo que guarda»: «Solo sus
  miembros», propuesto si el proyecto es «Solo el equipo», o «Cualquiera»; Gitea `POST /orgs`) y «Buscar la de mi
  equipo ›». Door43 no busca organizaciones por nombre: la lista de las que se ven se trae una vez por visita, página
  por página, y se busca aquí. Tampoco hay cómo pedir entrar: una organización encontrada dice que alguien de ella
  tiene que agregarle, muestra su usuario y lo comparte en un mensaje listo («Compartir mi usuario»; en la computadora,
  se copia). Las organizaciones privadas no aparecen, y se dice: se pide el nombre a quien coordina
  (`TeamOrg.tsx`, `findOrgs`, `createTeamOrg`).
- **Agregar a alguien desde Servos** (acordado con Abel el 26 de octubre). Quien es dueño de la organización del
  proyecto ve en «Trabajo del equipo», con internet, «Agregar a alguien a {org} ›» (en Door43 solo los dueños pueden).
  Escribe el usuario que le mandaron, o pega el mensaje entero; la app dice quién es en Door43 antes de agregarlo, o
  que no hay nadie con ese usuario, o que ya está. Se agrega al equipo «traductores» de la organización, hecho la
  primera vez: guarda y publica en todos sus proyectos y crea los repositorios del trabajo, pero no los borra ni
  administra la organización (`AddToOrgSheet`, `ownsOrg`, `lookUpPerson`, `addToOrg`).

**La copia en Door43** (acordado con Abel el 26 de octubre; filosofía, principio 9). Cada persona guarda una copia de
su trabajo en Door43 sin pedirla cada vez: el mismo paquete que «Dejar mi trabajo» (6.10), en el repositorio privado
`{repo}-servos` (`{repo}-trabajo` en los de «Solo el equipo»), uno por persona y aparato, reemplazado cada vez. Va
unos minutos después de un cambio, nunca mientras se escribe, al volver internet y al pasar la app atrás; solo con wifi, salvo «También con datos». No pasa por «Ya hay
internet» (6.11): el sí se dio una vez, al prender el interruptor de cada proyecto en «Copia de su trabajo», prendido
de entrada en los abiertos y apagado en los de «Solo el equipo», cuya copia va sellada con la contraseña del equipo
(como la de la tarjeta) y espera mientras el teléfono no la sepa. «Dejar mi trabajo» se sella igual, y «Trabajo del
equipo» abre lo sellado con las llaves que guarda el teléfono. En esos proyectos el nombre tampoco dice nada: no
`ana-<teléfono>.servos.json.gz` sino dos huellas cortas, `3fa9c1d2-7b20e4aa.dat` (la del teléfono en ese proyecto y la
de la persona en él, hechas con un secreto que no sale del teléfono), y el *release* no nombra a Servos; lo que el
teléfono dejó antes con nombre se quita al dejarlo así, y lo de los demás con nombre se sigue trayendo (`leaveWork`,
`quietWorkNameOf`, 26 de octubre). Tampoco el repositorio: en esos proyectos se llama `{repo}-trabajo`, no
`{repo}-servos` (Abel, 26 de octubre). Lo ya dejado en `{repo}-servos` no se copia: el primero que deja su trabajo con
la versión nueva le pide a Door43 que renombre el repositorio, así que todo sigue ahí, y Door43 lleva el nombre viejo
al nuevo, así que quien sigue con una versión anterior deja y trae en el mismo lugar. Solo pueden renombrarlo quien lo
hizo y los dueños de la organización: con otra cuenta se sigue usando `{repo}-servos` hasta que deje su trabajo uno de
ellos. Nunca hay dos repositorios; traer busca primero `{repo}-trabajo` (`workRepoAt`).
Hace falta que el proyecto tenga su lugar en Door43. Inicio calla mientras funciona; después de tres días de fallar con internet dice por qué y qué hacer («Vincular otra
vez») (`frame/door43Copy.ts`, `Door43CopySection.tsx`).

**El certificado de Door43, en el teléfono.** La app no puede saber si una red es segura, y no lo promete. En la app
para teléfonos, todo lo que va a door43.org (y sus subdominios) lo manda Android (`Door43Plugin.java`), que acepta el
certificado solo si su cadena lleva una de las llaves que la app trae (`res/xml/network_security_config.xml`: la
autoridad de SSL.com que usan git. y qa.door43.org, la de Amazon de door43.org, y de respaldo otras raíces de las dos y
las de Let's Encrypt). Si una red presenta otro, no se manda nada (tampoco la llave de la cuenta) y la hoja dice «Hoy no
se mandó nada: en esta red no se pudo comprobar que era Door43. Su trabajo sigue en este teléfono». Las llaves se
cambian con una versión nueva de la app (el archivo dice cómo); dejan de exigirse a fines de 2030, para que un teléfono
que nunca se actualice no quede sin Door43, y lo que manda sigue sellado. En el navegador y en la computadora, Door43 se
alcanza como siempre. Probado en el emulador el 26 de octubre.

**USFM, de ida y vuelta** (prototipo): un libro empezado en otra app se trae desde su archivo USFM («Agregar un
libro › Desde un archivo USFM»). Se lee el texto de cada versículo (sin alineación ni notas al pie), un puente como
versículos unidos, y se junta como un libro compartido: antes de escribir nada dice qué trae y qué cambia, y lo
escrito distinto queda como dos versiones para elegir. Al revés, «Más › Guardar el libro en USFM» escribe el
borrador con la forma del texto puente (sus párrafos, la poesía línea por línea, los versículos unidos como
` 1-2`), para Paratext, translationCore o Door43 a mano.

## 9. La interfaz se traduce dentro de la app

- Idiomas iniciales: **español, portugués e inglés**.
- Un **editor de textos de la interfaz** dentro de la app, pensado para traductores, no para programadores: cada
  frase con su contexto (dónde aparece), con los `{marcadores}` protegidos, y sin tener que tocar JSON.
- Lo que se traduce se guarda como un archivo JSON por idioma, que se **comparte** con otros (paquete de interfaz)
  y que el equipo puede **recibir para incluirlo** en una versión nueva de la app.
- Cada frase lleva una huella de su texto original. En una versión nueva la app dice al traductor de la interfaz:
  - qué frases nuevas le faltan;
  - qué frases quedaron **invalidadas** porque el texto original cambió, mostrando el antes y el después.
- La comprobación de claves y marcadores que Taller hace con `verify:config` se repite aquí.
- Una frase que en la computadora se dice de otro modo («haga clic», «esta computadora») tiene al lado su forma de
  computadora, `{clave}.computadora`, en los tres idiomas. La app la usa donde hay ratón o panel táctil, o en la app de
  escritorio (`src/app/i18n/device.ts`); el traductor de la interfaz la muestra como una frase más, diciendo si es la
  del teléfono o la de la computadora. Donde una sola forma dice bien en los dos («Elija un libro.»), hay una sola.
- Hecho en el prototipo: «Traducir la app › Pasar esta traducción a otro teléfono» la guarda como archivo o como
  texto, y «Idioma de la app › Recibir una traducción» la junta en otro teléfono: entran las frases nuevas y las que
  ese teléfono tradujo distinto se quedan como estaban.

## 10. Preparada para la traducción oral

No es parte de la primera etapa, pero el diseño no debe cerrarle la puerta:

- El diario guarda cambios por lugar (capítulo, versículos); un lugar puede tener, además del texto, una
  grabación.
- Los paquetes pueden llevar archivos de audio.
- La lista de mini apps admite una de grabación.

Hecho en el prototipo, «Traducción oral» (paso Traducción): por sección mientras la persona no elija otra cosa
(un pasaje se dice mejor de corrido), o por versículo; arriba lo que se va a decir (el TPL, el TPS a un toque); un botón
grande para grabar y, ya grabado, la grabación para oírla, «Grabar otra vez» y el camino al siguiente. Una toma de una
sección cuenta para cada uno de sus versículos. Ninguna toma se pierde: cuenta la última, o la que se elija entre las
anteriores, y cada una lleva quién la grabó, cuándo, cuánto dura y qué versículos dice. El sonido se guarda en
IndexedDB; lo demás, por el primer versículo de lo grabado. Si está escrito se ve debajo, con el camino al editor. El
editor también abre por sección mientras la persona no elija. «Compartir» lleva todas las tomas con su sonido, y al
recibir se juntan toma por toma, sin perder ninguna, quedando la que contaba aquí. «Publicar en Door43» sube, de cada
lugar, la toma que cuenta, como `audio/JON/001/001-003.webm` (libro, capítulo, versículo o pasaje), en el formato que
grabó el teléfono.

## 11. Arquitectura

- **Una base de código web** (React + Vite + TypeScript, como Taller) empaquetada como:
  - **Tauri** para computadoras (Windows primero, luego Mac y Linux);
  - **Capacitor** para teléfonos (Android primero, luego iPhone);
  - **PWA** como extra, para quien tenga internet al instalar. **Hecha primero** (17 de octubre), para probar en
    teléfonos de verdad sin esperar a los instaladores: con la primera visita se guarda **toda** la app en el teléfono
    (no solo lo ya visto), porque un equipo puede abrirla una vez con internet y trabajar semanas sin él; desde
    entonces abre sin conexión, sin esperar a la red aunque sea lenta. Door43 nunca se guarda ahí: se le pregunta en
    vivo, y lo que espera internet espera en la app (6.11). Una versión nueva se baja entera por detrás y se usa
    cuando la persona toca «Usar ahora» en Inicio, o la próxima vez que abre la app: nunca cambia en medio del
    trabajo. Se pide al navegador que no borre lo guardado para hacer lugar. La compilación escribe el *service
    worker* con la lista de sus archivos (`offline/sw.template.js`, `vite.config.ts`).
- **La app para Windows** (Tauri 2, `src-tauri/`; primera compilación el 18 de octubre, decidida con Abel):
  - **La misma app web dentro del programa** (`vite build --mode escritorio`, en `dist-escritorio/`): abre sin
    internet desde la primera vez, sin *service worker* y sin el aviso «Usar ahora»; una versión nueva se instala
    encima. Se compila en su propia carpeta para que nunca se suba como la app web, que sin su *service worker* no
    abriría sin conexión.
  - **La ventana:** «Servos», con el ícono de la app; 1280 × 800 la primera vez, nunca menos de 900 × 600, y recuerda su
    tamaño, su lugar y si estaba maximizada. El menú del navegador (Atrás, Actualizar, Imprimir) sale solo donde se
    escribe o sobre lo seleccionado, para cortar, copiar y pegar.
  - **Lo guardado** queda, por ahora, en el almacenamiento de WebView2 (`%LOCALAPPDATA%\org.idiomaspuentes.servos`),
    como en el navegador; la capa de `platform-adapters` viene después. El identificador `org.idiomaspuentes.servos`
    no se cambia: es el lugar del trabajo en cada computadora. Lo de la app web no pasa solo a la de Windows: pasa con
    Compartir y Recibir.
  - **Un archivo `.servos` se abre con doble clic** (el instalador lo asocia), o **soltándolo en la ventana**; si
    Servos ya está abierto, va a esa ventana. Se abre «Recibir» con el archivo ya leído; si nadie entró todavía, espera
    a que se elija la persona. Soltar un archivo sirve también en la app web en una computadora.
  - **Guardar** (Compartir, el libro en USFM, el glosario, la traducción de la interfaz) abre «Guardar como» de
    Windows con el nombre que da la app; cerrar el cuadro no es un error.
  - **Door43** responde a la ventana (`http://tauri.localhost`) como a la app web: su CORS acepta cualquier origen,
    así que no hace falta pasar por Rust. La ventana solo deja salir lo que la app necesita (su CSP en
    `tauri.conf.json`): Door43 y su copia de prueba, el Door43 de mentira al programar, y Google Fonts para las letras
    de proyecto que aún no vienen dentro; las grabaciones (`blob:`) y las letras de la app, desde la app misma. Un
    enlace a una página de internet («Ver en Door43») se abre en el navegador de la computadora, nunca dentro de Servos.
  - **El instalador** (NSIS) se instala sin permisos de administrador, en español, portugués o inglés, y lleva WebView2
    entero para una computadora sin internet que no lo tenga: pesa unos 210 MB (sin WebView2 serían unos 6). Todavía
    sin firmar: Windows avisa antes de instalar.
    Faltan la firma, las actualizaciones y Mac y Linux.
- **La app para Android** (Capacitor 8, `android/`; primera compilación el 18 de octubre, decidida con Abel):
  - **La misma app web dentro de la app** (`vite build --mode telefono`, en `dist-telefono/`), sin *service worker*
    y sin «Usar ahora», como la de Windows. Desde Android 7. Identificador `org.idiomaspuentes.servos`, el mismo de
    Windows; el ícono es el libro que habla sobre el musgo (adaptable, y en un solo color para los íconos temáticos
    de Android 13), y al abrir se ve el mismo libro sobre el musgo.
  - **El teclado** achica la app por encima de él, como Chrome: el editor sigue igual que en el navegador, con la
    caja y la barra del pasaje a la vista, y se desliza entre la caja y el texto sin perder el foco. Probado en
    Android 14 y 15 en el emulador y en Android 16 en un Galaxy A56 (WebView 155).
  - **La app queda entre las barras del teléfono** (la hora arriba, los botones abajo), en toda pantalla: la app de
    Android no usa `viewport-fit=cover` (`vite.config.ts`), así Capacitor deja el espacio de las barras y del teclado
    él mismo, con cualquier versión de la WebView. Las franjas de las barras toman el fondo de la app, y sus íconos
    el color que se lee sobre él, aunque la persona haya elegido un tema distinto del teléfono.
  - **El botón Atrás** baja primero el teclado; después cierra la hoja de arriba, luego vuelve una pantalla; en
    Inicio deja la app detrás de las demás, tal como estaba.
  - **Un archivo `.servos` llega** con «Abrir con» (desde Archivos o una descarga) o con «Compartir» (desde WhatsApp,
    Bluetooth u otra app): se abre «Recibir» con el archivo ya leído, también con Servos cerrado. «Mis archivos» de
    Samsung solo ofrece, para un tipo que no conoce, las apps que abren cualquier archivo: por eso Servos aparece en
    «Abrir con» para todos, y «Recibir» dice cuando uno no es trabajo compartido.
  - **Guardar** (Compartir, el libro en USFM, el glosario, la traducción de la interfaz) abre la hoja de compartir
    del teléfono, con el archivo y su tipo: WhatsApp, Bluetooth, Quick Share… y, primero, **«Guardar en el
    teléfono»**, que pregunta la carpeta (Descargas, la tarjeta) y deja el archivo con su nombre. Muchos teléfonos no
    ofrecen otra manera de guardar un archivo de un tipo que no conocen. Guardado ahí, la app dice dónde quedó; si fue
    a otra app, no dice nada, porque Android no lo cuenta.
  - **El micrófono** se pide la primera vez que alguien graba en «Traducción oral».
  - **Lo guardado** queda en la WebView, en los datos de la app: Android no lo borra para hacer lugar, pero se pierde
    al desinstalar. No se copia a la nube ni a otro teléfono (las copias de Android están apagadas): el trabajo
    viaja con Compartir y Recibir. Por eso el APK lleva la firma propia de Servos, fuera del repositorio: una
    versión nueva se instala encima solo si está firmada con la misma llave.
  - **Una copia en la tarjeta** (o en una memoria USB), por si el teléfono se pierde o se daña (filosofía, principio
    9; decidida con Abel el 18 de octubre). Con una tarjeta puesta, Inicio la sugiere una vez; también está en el menú
    de la persona. La persona elige una carpeta una sola vez, y Android le recuerda el permiso: las copias quedan
    aunque se desinstale la app. De cada proyecto se guarda unos minutos después de un cambio, nunca mientras se
    escribe, y al dejar la app; quedan las tres últimas, y cada una se escribe entera antes de borrar la más vieja.
    - **Cada proyecto se copia como eligió quién puede ver su trabajo** (filosofía, principio 9): uno de «Solo el
      equipo» va cerrado con la contraseña del equipo, la misma de Compartir y Recibir (`projects/teamKeys.ts`), y
      se llama `copia-3fa9c1-20261018-2304.dat`: no dice Servos, ni el proyecto, ni que es una Biblia; uno de
      «Cualquiera que tenga el archivo», abierto, como el `.servos` de Compartir. La hoja de la copia no pide una
      contraseña propia: si este teléfono todavía no sabe la del equipo de un proyecto, la pide ahí, y hasta
      entonces ese proyecto no se copia (nunca se copia abierto).
    - **Recuperar** es «Recibir» con el archivo de la copia: pide la contraseña del equipo (o la abre sola donde el
      teléfono ya la sabe), y la recuerda para ese proyecto. Probado en el emulador: la clave olvidada, una
      contraseña equivocada rechazada, la correcta que abre y se recuerda, y la misma copia abierta después sin
      preguntar.
    - **Borrar las copias** borra solo los archivos con el nombre de las copias de Servos, nada más de la carpeta.
    - En la computadora, y una memoria USB en el teléfono, quedan para después.
  - **Sin internet** la app lo sabe: la WebView no sigue la red sola, y la app le dice cuándo hay y cuándo no, para
    que lo que espera internet (6.11) espere en modo avión en vez de intentar. Cuentan el Wi-Fi y los datos, no una
    VPN, que sigue encendida en modo avión.
  - **Se instala** desde el APK (por cable o como archivo), sin tienda. Faltan la tienda, el iPhone y la capa de
    `platform-adapters`.
- **Almacenamiento** por la capa de `platform-adapters` de `usfm-ast`, que ya abstrae la web, Tauri y Capacitor.
- **Del lado de `usfm-ast`:** el analizador y el editor de USFM, el alineador y la lectura de formatos. Los
  sistemas de choques de `usfm-ast` no se usan.
- **De Taller:** la mezcla por versículo, el solucionador de choques y la lectura de ayudas. **Decidido (16 de
  octubre de 2026):** por ahora Servos los copia y los adapta (`src/usfm`), hasta que el corazón esté probado en las
  pantallas; después se piensa en sacarlos a un paquete compartido, que evita que diverjan pero ata los ritmos de las
  dos apps. **Confirmado (3 de diciembre de 2026):** sigue siendo una copia adaptada. Se vuelve a pensar solo si un
  arreglo hay que hacerlo dos veces, en Taller y en Servos.
- **Una sola puerta al texto del libro** (`src/app/projects/bookText.ts`): los versículos, quién escribió cada uno,
  las uniones, las versiones que esperan una elección y los choques de estructura se leen y se escriben solo por ahí
  (una prueba lo vigila). Detrás de esa puerta el prototipo guarda versículo por versículo; el cableado pone ahí el
  libro en USFM con su diario (`src/core`).

## 12. Por dónde empezar

Propuesta de etapas, para conversar:

1. **El corazón sin pantalla:** el formato del diario, la mezcla por versículo y el registro de decisiones, con
   pruebas que cubran los casos de 6.2 y los de dos proyectos que empezaron por separado. Es lo más difícil y lo
   que todo lo demás necesita.
2. **Personas, proyectos y paquetes:** entrar sin internet, crear un proyecto, importar un paquete de recursos,
   exportar e importar un paquete de trabajo.
3. **Estudio y Traducción escrita**, en teléfono y computadora.
4. **El solucionador de choques**, sobre el corazón de la etapa 1.
5. **Revisor de desafíos y de palabras clave.**
6. **Alineador.**
7. **Publicar y subir a Door43.**
8. **El editor de la interfaz.**
9. **Instaladores** para Android, Windows e iPhone.

## 13. Preguntas abiertas

No queda ninguna. Las que había se decidieron con Abel el 3 de diciembre de 2026 (#42):

- **El orden de las fases:** cinco pasos en orden fijo, que se sugiere pero no obliga; cada equipo elige las mini
  apps de cada paso, no el orden (sección 3).
- **PIN por persona:** no hay; basta el bloqueo de la app (sección 5, #37).
- **A dónde va cada proyecto en Door43:** un repositorio por proyecto en la organización del equipo, como ya estaba
  decidido y hecho (sección 8).
- **Paquete compartido con Taller o copia adaptada:** copia adaptada (sección 11).
- **Git (`isomorphic-git`):** no se usa hoy; queda como trabajo futuro (sección 6.9, #60).
- El dominio es `servos.idiomaspuentes.org` (decidido el 18 de octubre): no dice *bible* en el historial del
  navegador.
