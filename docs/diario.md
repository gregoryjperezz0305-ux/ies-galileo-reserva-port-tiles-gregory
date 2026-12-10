# Diario de prompts y decisiones

> Copia este fichero a `docs/diario.md` en tu repositorio y ve añadiendo entradas **mientras trabajas**, no al final. Es parte de tu evidencia individual: se evalúa que sea honesto, útil y coherente con tu historial de commits.
>
> No hace falta apuntar cada prompt. Apunta los que cambian el rumbo, los que fallan y las decisiones que tomas. Una entrada buena cabe en diez líneas.
>
> **Nunca pegues aquí datos reales ni claves.**

## Cómo escribir una entrada

Copia la plantilla de abajo para cada entrada, con la más reciente al final.

```markdown
### AAAA-MM-DD · Fase N · título corto

- **Objetivo:** qué querías conseguir.
- **Herramienta:** agente o modelo que usaste.
- **Contexto que le diste:** ficheros, fragmentos o instrucciones (y qué dejaste fuera a propósito).
- **Prompt:**
  > el texto que escribiste, tal cual (o el enlace al fichero en `prompts/`)
- **Qué devolvió:** resumen en una o dos líneas.
- **Qué revisaste y qué encontraste:** pruebas que ejecutaste, errores, cosas que no te convencieron.
- **Qué hiciste:** aceptaste, corregiste, rechazaste o volviste a preguntar.
- **Decisión y por qué:** si hubo una decisión de diseño, cuál y qué alternativas descartaste.
- **Commit(s) relacionados:** hashes o enlaces.
```

## Qué se valora

- **Honestidad:** si la IA se equivocó, se apunta. Un diario sin fallos no es creíble.
- **Criterio:** se ve qué comprobaste antes de aceptar.
- **Trazabilidad:** cada entrada se puede relacionar con commits o *pull requests*.
- **Decisiones razonadas:** no solo «qué», también «por qué esto y no otra cosa».

---

## Entradas

### 2026-12-08 · Fase 0 · puesta en marcha, agente, permisos y emuladores

- **Objetivo:** Comprobar las herramientas instaladas en el equipo, inicializar Firebase solo para emuladores locales (`demo-reserva-portatiles`), crear la prueba mínima de lectura/escritura en Firestore y documentar reglas e inicio del proyecto.
- **Herramienta:** Antigravity CLI con el modelo Gemini 4 Hydrogen (High).
- **Contexto que le diste:** Lectura previa completa del repositorio (`README.md`, `PLAN.md`, `guia/`, `docs/` y `plantillas/diario.md`), sin añadir datos personales reales ni secretos.
- **Prompt:**
  > Haz la Fase 0 según guia/00-punto-de-partida.md: comprueba Node.js, Firebase CLI, Java y Docker; inicializa Firebase solo para emuladores con projectId "demo-reserva-portatiles"; crea una página mínima para Firestore; actualiza README.md, crea docs/diario.md y GEMINI.md con .gitignore.
- **Qué devolvió:** Comprobación real del entorno (faltan Node.js, npm, Firebase CLI y Docker; solo hay Java JRE `1.8.0_441`), configuración de emuladores (`firebase.json`, `.firebaserc`, `firestore.rules`, `firestore.indexes.json`, `functions/`), página de prueba `public/index.html`, `README.md`, `.gitignore`, `GEMINI.md` y este diario.
- **Qué revisaste y qué encontraste:** El comando inicial de comprobación en sandbox se quedó bloqueado y además el sandbox impedía acceder a rutas de usuario o a `.git/index.lock`; al comprobarlo fuera del sandbox se confirmó que faltan Node.js, Firebase CLI y Docker, y que Java 8 no basta para los emuladores modernos de Firebase (se requiere Java 11+). Por eso no se pudo arrancar ni verificar todavía `firebase emulators:start` en ejecución. También se revisó `firestore.rules` para limitar la regla temporal únicamente a la colección `pruebas_fase0` y denegar el resto.
- **Qué hiciste:** Se aceptaron la configuración de emuladores y la página mínima en `public/index.html`, y se dejó documentada la lista exacta de herramientas pendientes de instalar antes de ejecutar el emulador.
- **Decisión y por qué:** Configurar el agente Antigravity con permisos para **leer archivos, escribir código y ejecutar pruebas y emuladores** de forma ágil, pero **pedir confirmación explícita antes de `git push`** y **prohibir `firebase deploy`**. Así se evita publicar cambios sin revisar o desplegar por error en un proyecto real (el despliegue a producción corresponde al profesorado y requiere plan Blaze y datos reales del centro). Se eligió el `projectId` ficticio `demo-reserva-portatiles` para trabajar 100 % en local con emuladores sin crear ningún proyecto en la nube.
- **Commit(s) relacionados:** `f17e128`, `3ccea01`, `dd72705`, `5fdb0a0`, `e73ee04`.

### 2026-12-08 · Fase 0 · instalación de dependencias y comprobación de Java 21

- **Objetivo:** Verificar las herramientas instaladas (`node`, `npm`, `firebase`, `java`, `docker`), instalar dependencias de `functions/` y comprobar el arranque de los emuladores contra `public/index.html`.
- **Herramienta:** Antigravity CLI con el modelo Gemini 4 Hydrogen (High).
- **Contexto que le diste:** Estado del repositorio tras los commits iniciales de Fase 0 (`firebase.json`, `functions/package.json`, `public/index.html`).
- **Prompt:**
  > si. ahora, termina la fase 0: ya tengo instalado lo que faltaba.
- **Qué devolvió:** Se subieron los commits iniciales a `origin/main` (`ad7966b..e73ee04`), se verificaron Node.js (`v26.14.0`), npm (`11.21.3`), Firebase CLI (`15.38.1`) y Docker (`29.10.1`), y se instalaron las 241 dependencias de `functions/` (`functions/package-lock.json`).
- **Qué revisaste y qué encontraste:** Al ejecutar `firebase.cmd emulators:exec --project demo-reserva-portatiles ...`, Firebase CLI `15.38.1` rechazó el arranque porque en el equipo solo estaba instalado Java `1.8.0_441` y exige **JDK 21 o superior** (`firebase-tools no longer supports Java version before 21`). Además, en PowerShell los scripts `.ps1` de `npm`/`firebase` requerían invocar `npm.cmd` / `firebase.cmd` y recargar el `PATH` del registro en la sesión abierta.
- **Qué hiciste:** Se actualizó `README.md` para reflejar el requisito exacto de **Java 21+** (en lugar de Java 11+) y se dejó bloqueada la comprobación en vivo de los emuladores hasta instalar JDK 21.
- **Decisión y por qué:** No simular ni dar por probados los emuladores hasta que JDK 21 esté instalado y el script de lectura/escritura en Firestore pase realmente. También se versiona `functions/package-lock.json` para garantizar instalaciones reproducibles.
- **Commit(s) relacionados:** `56fdefc`, `db9b8a5`.

### 2026-12-08 · Fase 0 · verificación en vivo de emuladores con JDK 21

- **Objetivo:** Confirmar que todos los emuladores (`auth`, `functions`, `firestore`, `hosting`) arrancan y que Hosting, Functions y Firestore (lectura/escritura) funcionan con OpenJDK 21.
- **Herramienta:** Antigravity CLI con Gemini 4 Hydrogen (High) + script de sonda contra `firebase emulators:exec`.
- **Contexto que le diste:** `firebase.json`, `firestore.rules`, `public/index.html` y `functions/index.js`.
- **Prompt:**
  > 1. instalado! 2. sí, confirmo que lo subas: sigamos con P2 · Fase 1 (decisión y riesgos)
- **Qué devolvió:** Con OpenJDK `21.0.13.1` LTS, `firebase emulators:exec --project demo-reserva-portatiles` arrancó los emuladores y devolvió `HOSTING_OK 200`, `FIRESTORE_WRITE_OK`, `FIRESTORE_READ_OK 1`, `FUNCTIONS_OK` (`estadoEmulador`) y `AUTH_EMULATOR_STATUS 200`, finalizando con código `0`.
- **Qué revisaste y qué encontraste:** En el primer intento de sonda automática falló la conexión al puerto `4000` porque `emulators:exec` no levanta la Emulator UI (solo `emulators:start`). Al ajustar el script de comprobación se verificaron los cuatro emuladores de servicio con éxito.
- **Qué hiciste:** Se dio por cerrada y verificada la Fase 0.
- **Decisión y por qué:** Mantener el comando `firebase emulators:start --project demo-reserva-portatiles` para trabajo interactivo (incluye UI en `4000`) y `emulators:exec` para pruebas automatizadas sin interfaz.
- **Commit(s) relacionados:** `db9b8a5` y commits siguientes de Fase 1.

### 2026-12-08 · Fase 1 · inventario de datos, minimización y alumnos sintéticos

- **Objetivo:** Levantar el inventario completo de datos personales y técnicos de la aplicación, aplicar minimización (especialmente en menores) y generar 15 alumnos ficticios para pruebas de préstamos.
- **Herramienta:** Antigravity CLI con Gemini 4 Hydrogen (High).
- **Contexto que le diste:** `PLAN.md`, `guia/01-decision-y-riesgos.md`, `datos-sinteticos/usuarios.csv` y `data/inventario_inicial.csv`. Se dejaron fuera datos reales del centro.
- **Prompt:**
  > Haz la Fase 1 según guia/01-decision-y-riesgos.md. Crea: docs/datos.md (tabla del inventario de datos, minimización aplicada y plan de datos sintéticos) y datos-sinteticos/alumnos.csv con 15 alumnos inventados (nombre ficticio, curso, grupo, teléfono 600 000 0XX).
- **Qué devolvió:** La tabla de inventario en `docs/datos.md` con origen, carácter personal/menor, finalidad, necesidad y conservación, más el CSV `datos-sinteticos/alumnos.csv`.
- **Qué revisaste y qué encontraste:** Comprobé que en `docs/datos.md` aparecieran también los datos generados por el sistema (`uid`, hashes OTP, registros de correo, penalizaciones y logs) y que los 15 alumnos usaran exclusivamente identificadores genéricos (`Alumno Ficticio 01`–`15`) y teléfonos `600 000 001`–`015`.
- **Qué hiciste:** Acepté la tabla y añadí explícitamente el borrado del teléfono del alumno cuando el portátil se devuelve en «óptimas condiciones» y la exclusión de contraseñas y PII en logs.
- **Decisión y por qué:** Marcar como hipótesis el plazo de 30 días tras devolución correcta para confirmar con la coordinadora TIC y Jefatura de Estudios, y usar dominio `.invalid` + rango `600 000 0XX` en lugar de seudonimizar listados reales.
- **Commit(s) relacionados:** `e38f761` (`docs/datos.md`) y `a729e7f` (`datos-sinteticos/alumnos.csv`).

### 2026-12-08 · Fase 1 · matriz de decisión de IA, lectura crítica y riesgos

- **Objetivo:** Documentar en `docs/fase1-decision-riesgos.md` la base legal, qué tareas van con código determinista frente a IA, la diferencia entre anonimizar y seudonimizar, tres incoherencias reales entre `transcripcion.md` y `PLAN.md`, el mapa de la IA y cinco riesgos con mitigación más una oportunidad.
- **Herramienta:** Antigravity CLI con Gemini 4 Hydrogen (High).
- **Contexto que le diste:** `PLAN.md`, `docs/encargo/transcripcion.md`, `data/inventario_inicial.csv`, `docs/correo_reserva.md` y `guia/01-decision-y-riesgos.md`.
- **Prompt:**
  > Crea docs/fase1-decision-riesgos.md con las tareas 2 a 7: base legal (marca las hipótesis), matriz "código determinista o IA" para cada tarea, diferencia entre anonimizar y seudonimizar aplicada a este proyecto, tres incoherencias entre transcripcion.md y PLAN.md con su solución, mapa de la IA y cinco riesgos con probabilidad, impacto y mitigación, más una oportunidad. Que ocupe unas tres páginas, sin relleno.
- **Qué devolvió:** Un documento estructurado en seis secciones cubriendo todas las tareas solicitadas.
- **Qué revisaste y qué encontraste:** Verifiqué manualmente en `docs/encargo/transcripcion.md` y `PLAN.md` las cifras reales de las incoherencias (10 vs. 20 portátiles en la transcripción frente a los 17/15/23 reales de `inventario_inicial.csv`; préstamo exclusivo del carro A frente a `modo` configurable; y «reservado» como estado estático frente a cálculo por franja más ambigüedad de festivos en las 4/5 semanas). También comprobé que las hipótesis legales bajo RGPD art. 6.1.e y LOPDGDD art. 7 quedaran señaladas como pendientes de confirmar.
- **Qué hiciste:** Acepté la redacción tras ajustar la concisión para evitar relleno y añadir como riesgo concreto la inyección HTML/prompts en el campo `observaciones`.
- **Decisión y por qué:** Mantener la IA estrictamente en el entorno de desarrollo (Antigravity + Gemini) y descartar cualquier uso de IA en runtime (ni siquiera para sugerir carros), garantizando determinismo, explicabilidad y cero exposición de datos del alumnado.
- **Commit(s) relacionados:** commit de `docs/fase1-decision-riesgos.md` y commit de este diario (`88abe1a`, `1c66356`).

### 2026-12-08 · Fase 2 · especificación, decisiones técnicas, prompts v1/v2 y exclusiones

- **Objetivo:** Cerrar la especificación completa de las 5 piezas (`docs/especificacion.md`), justificar las decisiones de arquitectura y método (`docs/decisiones.md`), versionar prompts `v1`/`v2` con casos adversos (`prompts/`) y actualizar `GEMINI.md`.
- **Herramienta:** Antigravity CLI con Gemini 4 Hydrogen (High).
- **Contexto que le diste:** `PLAN.md`, `docs/correo_reserva.md`, `docs/datos.md`, `docs/fase1-decision-riesgos.md`, `data/inventario_inicial.csv` y `guia/02-especificacion-contexto-prompts.md`. Se dejaron fuera datos reales del centro.
- **Prompt:**
  > Haz la Fase 2 según guia/02-especificacion-contexto-prompts.md: docs/especificacion.md (requisitos por las 5 piezas, RNF, modelo Firestore, estados, bocetos y "Decisión:" en puntos abiertos), docs/decisiones.md (TypeScript en Functions, HTML/JS con Vite, Mailpit en Docker, disponibilidad y TDD en reglas), prompts/ (v1 y v2 de redacción, código y soporte para Pieza 1 + casos normales, límite y dos adversos en observaciones), revisar GEMINI.md y añadir entrada al diario.
- **Qué devolvió:** Especificación técnica con requisitos verificables y 8 puntos marcados con `Decisión:`, comparativa técnica en `docs/decisiones.md`, 6 prompts (`v1` y `v2` de los 3 tipos) junto a 10 casos de prueba en `prompts/casos-de-prueba.md`, `.geminiignore` y `GEMINI.md` actualizado.
- **Qué revisaste y qué encontraste:** Comprobé que `PLAN.md` dejaba abiertos detalles críticos (definición exacta de «un mes vista», criterio de las 4/5 semanas seguidas, si «5 de 10» incluía cancelaciones tempranas, antelación del aviso de fin de préstamo y quién puede crear otros `admin`) y los dejé fijados bajo `Decisión:`. En los prompts comprobé que las `v1` tendían a duplicar datos del CSV o a proponer reglas permisivas (`request.auth != null`), mientras las `v2` pasaron de 4,7/10 a 9,7/10 criterios verificables. También verifiqué que en `prompts/casos-de-prueba.md` el ataque `<script>` + `\r\nBcc:` en `observaciones` es el riesgo real en producción frente a la inyección de prompts (que solo afecta al agente si lee el campo sin aislar).
- **Qué hiciste:** Acepté las propuestas tras acotar la longitud de `observaciones` a 300 caracteres, añadir `correos_log` para idempotencia de envíos y crear `.geminiignore` para excluir `.env`, logs y emuladores del contexto del agente.
- **Decisión y por qué:**
  - **Functions en TypeScript** (descartado Python) por compartir tipos/validadores con frontend e integrarse nativamente con pruebas de `firestore.rules`.
  - **Interfaz HTML/JS modular con Vite** (descartados React/Vue) para evitar complejidad innecesaria en 5 vistas y auditar fácilmente el escape con `textContent`.
  - **Disponibilidad calculada en transacción desde `reservas` + `portatiles`** (descartados documentos pre-materializados) para no desincronizar el inventario vivo.
  - **Mailpit en Docker** (descartado SMTP real o JSON plano) para probar envío real en local sin riesgo de fugas.
  - **SDD + TDD en reglas de reserva y seguridad** para validar cada caso borde antes de implementar.
- **Commit(s) relacionados:** `e6e7907`, `089e9ec`, `f655533`, `1decf83` y el commit de esta entrada.

### 2026-12-08 · Fase 3 · cambio de agente a mitad de la Pieza 1

- **Objetivo:** Retomar la Pieza 1 con otro agente sin perder contexto y saber qué está hecho y qué falta.
- **Herramienta:** Claude Code con Claude Sonnet 5.5 (antes, Antigravity CLI con Gemini).
- **Por qué el cambio:** Antigravity se quedó sin cuota a mitad de la Pieza 1. El trabajo a medias se guardó en `38d2fd7` antes de cambiar.
- **Contexto que le diste:** `GEMINI.md`, `docs/especificacion.md`, `docs/decisiones.md`, `docs/diario.md` y el estado de Git de la rama `pieza-1`.
- **Prompt:**
  > Lee GEMINI.md, docs/especificacion.md, docs/decisiones.md y docs/diario.md. Vengo de Antigravity, que se quedó sin cuota a mitad de la Pieza 1. Revisa con git status y git log en qué estado está la rama pieza-1 y dime qué falta. Copia el contenido de GEMINI.md a un CLAUDE.md para tener contexto. Añade una entrada al diario explicando el cambio de agente y por qué.
- **Qué devolvió:** Un repaso de la rama, la lista de pendientes y `CLAUDE.md` a partir de `GEMINI.md`.
- **Qué revisaste y qué encontraste:** El agente compiló `functions/` y ejecutó las pruebas (5 unitarias y 7 contra el emulador de Firestore, todas correctas) y la semilla (3 carros, 55 portátiles, 18 incompletos, 14 usuarios). La interfaz no se ha compilado ni probado (`frontend/` no tiene dependencias instaladas). Leyendo el código vio fallos que las pruebas no cubren: la semilla se pierde al cerrar su emulador, reimportar el CSV devuelve a `disponible` los equipos en mantenimiento o prestados, y editar un carro cambia su orden.
- **Qué hiciste:** Pendiente de corregir; en este paso no se ha tocado el código. *Seguimiento:* corregido en la entrada siguiente (`5f47c5d`).
- **Decisión y por qué:** Mantener `GEMINI.md` y crear `CLAUDE.md` con las mismas reglas, para poder volver a Antigravity. `.geminiignore` no se aplica a Claude Code, así que las exclusiones quedan escritas como instrucción en `CLAUDE.md`.
- **Commit(s) relacionados:** `db72b83`, `39e794a`, `38d2fd7` y el commit de esta entrada.

### 2026-12-08 · Fase 3 · Pieza 1: revisión crítica y cierre

- **Objetivo:** Corregir los fallos detectados y cerrar la Pieza 1 antes de empezar la Pieza 2.
- **Herramienta:** Claude Code con Claude Sonnet 5.5.
- **Contexto que le diste:** La lista de pendientes de la entrada anterior y el repositorio.
- **Prompt:**
  > Ok, sigue con los fallos y resuelve todo para seguir con la Pieza 2
- **Qué devolvió:** Seis defectos corregidos, la interfaz compilada y probada, la skill `cargar-inventario`, `docs/revision-critica.md`, `docs/agentes.md` y el `README.md` al día.
- **Qué revisaste y qué encontraste:** El agente ejecutó `npm test` (20 pruebas) y un recorrido en Edge contra los emuladores: alta, mantenimiento, baja, duplicados, orden de carros, texto con HTML y vista de profesor. Al añadir pruebas apareció un sexto fallo: los ficheros de emulador se borraban datos entre sí. En su recorrido hubo un falso negativo (leía el mensaje anterior), corregido en la prueba y repetido con el emulador vacío.
- **Qué hiciste:** Pendiente de mi revisión antes de unir la rama. *Seguimiento:* unida a `main` en local con `6e3ec3a`, sin pull request.
- **Decisión y por qué:** El CSV pasa a ser solo carga inicial (crea, nunca actualiza), para que no deshaga cambios hechos en la aplicación. Se descarta fusionar campo a campo: no hay forma de saber qué dato es más reciente.
- **Commit(s) relacionados:** `5f47c5d` (correcciones) y `8339df2` (documentación).

### 2026-12-08 · Fase 3 · Pieza 2: acceso por código de un solo uso

- **Objetivo:** Sustituir el acceso provisional por un código de un solo uso con roles.
- **Herramienta:** Claude Code con Claude Sonnet 5.5.
- **Contexto que le diste:** `docs/especificacion.md`, `datos-sinteticos/usuarios.csv` y el repositorio tras la Pieza 1.
- **Prompt:**
  > Si, ahora: Construye la Pieza 2: login por código de un solo uso (una Function genera el código, lo guarda en hash con caducidad de 10 minutos y 5 intentos como máximo, lo envía por Mailpit y emite un custom token con el rol; solo para los correos de la lista autorizada y con la misma respuesta si el correo no está; roles profesor, coordinadora_tic y admin; cargar datos-sinteticos/usuarios.csv) siguiendo docs/especificacion.md, en una rama "pieza-N". Escribe primero las pruebas (Vitest y @firebase/rules-unit-testing contra los emuladores) y después el código. Haz commits pequeños. Al terminar, ejecuta todas las pruebas, enséñame el resultado, haz push de la rama y dime cómo abrir la pull request. Añade al diario los prompts clave y lo que hubo que corregir.
- **Qué devolvió:** Rama `pieza-2` con las pruebas primero y después el servicio, las Functions `solicitarCodigo` y `verificarCodigo`, las reglas y la pantalla de acceso.
- **Qué hubo que corregir:** Las reglas heredadas de la Pieza 1 dejaban leer a cualquier cuenta autenticada y no cortaban a los desactivados; `nodemailer` 7 tenía avisos graves; una prueba de colisión de identificadores no comprobaba nada. Detalle en `docs/revision-critica.md` (7–10).
- **Qué revisaste y qué encontraste:** El agente ejecutó las 50 pruebas y un recorrido en Edge (mismo mensaje, código erróneo, entrada por rol, desactivación en caliente). **Mailpit no se probó:** Docker Desktop no arranca porque falta WSL, y el control de permisos del agente denegó el comando que descargaba el ejecutable. El recorrido se hizo contra un receptor SMTP mínimo escrito en una carpeta temporal.
- **Qué hiciste:** Pendiente de mi revisión y de repetir `npm test` con Mailpit. *Seguimiento:* unida a `main` con la PR #2 (`61a7a09`). Con Mailpit, el 2026-12-10, el correo llegó y las 10 pruebas de extremo a extremo pasaron. *Seguimiento:* unida a `main` con `ee1bcd4`, sin pull request. Con Mailpit, el 2026-12-10, todas las pruebas de acceso pasaron (entrada de la Fase 4).
- **Decisión y por qué:** Límite de reenvíos, mensaje de rechazo único y respuesta mínima de 1,5 s, para no permitir fuerza bruta ni revelar la lista (anotado en la especificación). El hash es un HMAC con secreto: un SHA-256 simple de 6 dígitos se rompe probando el millón de combinaciones.
- **Commit(s) relacionados:** de `21f80c3` al commit de esta entrada.

### 2026-12-08 · Fase 3 · Pieza 3: reservas y disponibilidad

- **Objetivo:** Reservar carro completo o portátiles sueltos por franja, sin solapes, hasta un mes vista y con cancelación hasta 1 hora antes.
- **Herramienta:** Claude Code con Claude Sonnet 5.5.
- **Contexto que le diste:** `docs/especificacion.md`, `PLAN.md`, `docs/decisiones.md` y el repositorio tras la Pieza 2.
- **Prompt:**
  > Construye la Pieza 3: reservas y disponibilidad (franjas de PLAN.md, carro completo o portátiles sueltos, sin solapes usando transacciones, hasta un mes vista, cancelación hasta 1 hora antes) siguiendo docs/especificacion.md, en una rama "pieza-N". Escribe primero las pruebas (Vitest y @firebase/rules-unit-testing contra los emuladores) y después el código. Haz commits pequeños. Al terminar, ejecuta todas las pruebas, enséñame el resultado, haz push de la rama y dime cómo abrir la pull request. Añade al diario los prompts clave y lo que hubo que corregir.
- **Qué devolvió:** Rama `pieza-3` con las pruebas primero y después las franjas como dato, las reglas puras, las Functions `consultarDisponibilidad`, `crearReserva` y `cancelarReserva`, las reglas de Firestore y las pantallas «Reservar» y «Mis reservas».
- **Qué hubo que corregir:** Una prueba del recorrido dejaba rechazos sin recoger y la lista de portátiles se veía descolocada (`docs/revision-critica.md`, 11 y 12). La especificación ponía la cancelación en la Pieza 5 y el encargo la pedía ahora: se adelantó y quedó anotado.
- **Qué revisaste y qué encontraste:** El agente comprobó que las pruebas de concurrencia fallan sin la transacción, pero no sin el documento testigo. En Edge hizo reservar, chocar, cancelar, poner un equipo en mantenimiento y cerrar sesión. El inicio de sesión de ese recorrido usó el receptor SMTP sustituto, **no Mailpit**.
- **Qué hiciste:** Pendiente de mi revisión. *Seguimiento:* unida a `main` con `0dd7eac`, sin pull request.
- **Decisión y por qué:** Las reservas solo se escriben desde el servidor, porque `firestore.rules` no puede comprobar solapes. La disponibilidad la devuelve una Function para no abrir a todos las reservas ajenas, que llevan nombre y observaciones.
- **Commit(s) relacionados:** de `6709b26` al commit de esta entrada.

### 2026-12-09 · Fase 3 · Pieza 4: préstamos al alumnado

- **Objetivo:** Que solo la coordinadora TIC registre préstamos con fechas y, al devolver, el estado del equipo (óptimas, pequeños desperfectos o no apto, que pasa a mantenimiento).
- **Herramienta:** Claude Code con Claude Sonnet 5.5.
- **Contexto que le diste:** `docs/especificacion.md` (R4.1–R4.3 y modelo `prestamos`), `PLAN.md` §7, `datos-sinteticos/alumnos.csv` y el repositorio tras la Pieza 3.
- **Prompt:**
  > Seguimos: si vamos a empezar la pieza 2, sigue con: Construye la Pieza 3: reservas y disponibilidad (…) Si no, sigue con la 4: préstamos al alumnado (solo coordinadora_tic; fechas, estado al devolver: óptimas, pequeños desperfectos o no apto, y "no apto" pasa a mantenimiento)

  Con el mismo método de las piezas anteriores: rama `pieza-N`, pruebas primero, commits pequeños, ejecutar todo, push y diario.
- **Qué devolvió:** Como la Pieza 3 ya estaba hecha y subida, el agente siguió con la 4. Rama `pieza-4` (sale de `pieza-3`, que aún no está en `main`) con las pruebas primero; después las reglas puras, las Functions `crearPrestamo` y `devolverPrestamo`, las reglas de Firestore y la pantalla «Préstamos al alumnado».
- **Qué hubo que corregir:** El inventario de la Pieza 1 permitía cambiar `prestado` a mano y descuadrar préstamo y equipo; un fichero no compilaba por dos caracteres invisibles; la lista usaba clases CSS inexistentes (`docs/revision-critica.md`, 13–15).
- **Qué revisaste y qué encontraste:** El agente ejecutó `npm test`: 54 unitarias, 59 contra el emulador y 6 de extremo a extremo en verde; `acceso.e2e` falló (2 omitidas) porque **Mailpit no está encendido**: Docker sigue sin arrancar. Rompió a propósito la transacción y las reglas y comprobó que las pruebas lo detectan. **La pantalla no se probó en el navegador.**
- **Qué hiciste:** Pendiente de mi revisión y de probar la pantalla. *Seguimiento:* llegó a `main` dentro de la PR #2 (`pieza-5` salía de `pieza-4`). La pantalla sigue sin recorrerse en el navegador.
- **Decisión y por qué:** Préstamos y devoluciones solo desde Functions con transacción, porque cambian dos documentos a la vez y las reglas no pueden garantizarlo. El teléfono se borra solo si vuelve en óptimas condiciones (como dice la especificación); en los otros casos puede hacer falta contactar con la familia. El equipo queda prestado al registrar, así que no se valida el inicio pero sí que el fin no esté pasado.
- **Commit(s) relacionados:** de `9e6fcfd` al commit de esta entrada.

### 2026-12-09 · Fase 3 · Integración en main y entorno de correo

- **Objetivo:** Dejar `main` al día antes de seguir y subir la Pieza 4.
- **Herramienta:** Claude Code con Claude Sonnet 5.5.
- **Prompt:**
  > Haz tú por tu cuenta lo que sea necesario para seguir con el proyecto funcionando y empezar la pieza 5. Sí, haz push de la rama pieza-4 a origin, cuando sea el momento indicado y pieza-3 ya esté en main (tú lo vas a hacer).
- **Qué devolvió:** Las ramas `pieza-1`, `pieza-2` y `pieza-3` estaban apiladas y ninguna en `main`. Se unieron en orden con un commit de merge por pieza (`6e3ec3a`, `ee1bcd4`, `0dd7eac`); `main` quedó idéntico a `pieza-3`. Después se subieron `main` y `pieza-4`.
- **Qué revisaste y qué encontraste:** No hay `gh` instalado, así que no se usaron pull requests para esas uniones. WSL y Docker no están instalados. El agente intentó descargar el ejecutable oficial de Mailpit para Windows y el control de permisos lo denegó; no se buscó otra vía.
- **Qué hiciste:** Pendiente: instalar Mailpit (Docker Desktop con WSL, o el ejecutable de Mailpit) para que pasen las pruebas de correo.
- **Decisión y por qué:** `pieza-4` no se unió a `main` sin revisión: la Pieza 5 sale de `pieza-4`.
- **Commit(s) relacionados:** `6e3ec3a`, `ee1bcd4`, `0dd7eac`.

### 2026-12-09 · Fase 3 · Pieza 5 (nivel mínimo): regla del mes, 4.ª semana y correo de confirmación

- **Objetivo:** Regla del mes, aviso a la 4.ª semana seguida y correo de confirmación con el texto de `docs/correo_reserva.md`, escapando el texto del usuario.
- **Herramienta:** Claude Code con Claude Sonnet 5.5.
- **Contexto que le diste:** `docs/especificacion.md` (R3.2, R5.1, R5.3, modelo `correos_log`), `PLAN.md` §5, `docs/correo_reserva.md` y el repositorio tras la Pieza 4.
- **Prompt:**
  > Construye esta Pieza 5, nivel mínimo: regla del mes, aviso a la 4.ª semana seguida y correo de confirmación con el texto de docs/correo_reserva.md (escapando el texto del usuario) siguiendo docs/especificacion.md, en una rama "pieza-N". Escribe primero las pruebas (Vitest y @firebase/rules-unit-testing contra los emuladores) y después el código. Haz commits pequeños. Al terminar, ejecuta todas las pruebas, enséñame el resultado, haz push de la rama y dime cómo abrir la pull request. Añade al diario los prompts clave y lo que hubo que corregir.
- **Qué devolvió:** Rama `pieza-5` con las pruebas primero. La regla del mes ya estaba en la Pieza 3: se añadieron bordes (medianoche de Madrid frente a UTC, último día admitido) y que la pantalla mueva los límites si cambia el día. Después: aviso `aviso4Semanas` dentro de la transacción, correo de confirmación con registro en `correos_log` y la pantalla con el aviso y el estado del correo.
- **Qué hubo que corregir:** Otra vez caracteres invisibles en un fichero, una edición por script aplicada a medias por los finales de línea y un texto de documentación estropeado porque `bash` ejecutó las comillas invertidas (`docs/revision-critica.md`, 16–18).
- **Qué revisaste y qué encontraste:** `npm test`: 67 unitarias y 67 contra el emulador en verde; de extremo a extremo, 7 en verde, 1 fallida y 2 omitidas, todas por **falta de Mailpit**. Rompiendo el escape o el filtro de estados, las pruebas fallan. **El correo no se ha visto llegar a ningún buzón** y la pantalla no se ha probado en el navegador.
- **Qué hiciste:** Pendiente de mi revisión y de repetir `npm test` con Mailpit.
- **Decisión y por qué:** El texto de Soraya se guarda junto a las Functions (se despliegan solas) y una prueba lo compara con el documento. Si el SMTP falla, la reserva se mantiene y el error se anota solo por su código, para no guardar direcciones en el registro. Los QR quedan fuera hasta la ampliación.
- **Commit(s) relacionados:** de `967467f` al commit de esta entrada.

### 2026-12-09 · Fase 3 · Cierre: revisión crítica, skill, agentes y README

- **Objetivo:** Cerrar la Fase 3 (P9): revisión crítica con defectos reales, una skill en formato Antigravity probada y justificada, `docs/agentes.md` y el `README.md` al día.
- **Herramienta:** Claude Code con Claude Sonnet 5.5.
- **Contexto que le diste:** `guia/03-desarrollo-con-agentes.md`, el historial de Git, `docs/diario.md`, `docs/revision-critica.md` y `docs/agentes.md` de las piezas anteriores.
- **Prompt:**
  > P9 · Cierre de la Fase 3. Crea docs/revision-critica.md con al menos tres defectos reales que hayas cometido en este proyecto (revisa el historial de git y el diario): qué eran, cómo se detectaron y cómo se corrigieron. Crea una skill útil para el proyecto en el formato que use Antigravity (por ejemplo, "ejecutar pruebas contra los emuladores y resumir los fallos"), pruébala y justifícala. Crea docs/agentes.md con el flujo de trabajo, las herramientas y los permisos. Pon el README al día. Commit y push.
- **Qué devolvió:**
  - `docs/revision-critica.md`: ya tenía 18 defectos reales; se añadió un resumen de los más graves con su commit y los defectos 19–21.
  - La skill `probar-emuladores`, en `.agents/skills/`. El agente comprobó en la documentación de Antigravity que la carpeta del proyecto es `.agents/skills/`.
  - `docs/agentes.md` reescrito y el `README.md` al día.
- **Qué hubo que corregir:**
  - La primera versión del resumen daba por limpias las unitarias cuando un fichero no compilaba.
  - Una mutación de prueba salió mal porque `bash` sustituyó un `$1`.
  - En una ejecución, Vitest se saltó un fichero sin ningún aviso.

  Los tres salieron al probar la skill con salidas reales (`docs/revision-critica.md`, 19–21).
- **Qué revisaste y qué encontraste:** Se probó la skill siguiendo su `SKILL.md` sobre el código final: puertos libres, Mailpit sin responder y `npm test` con resultado 67 / 67 / 7 en verde, 1 fallo y 2 omitidas, todos `[entorno]` por Mailpit. El agente comprobó que esas cifras coinciden con el log en bruto. No se probó el caso «puerto ocupado».
- **Qué hiciste:** Pendiente de mi revisión. Las pull requests de `pieza-4`, `pieza-5` y `fase3-cierre` se unen desde GitHub.
- **Decisión y por qué:** La skill vive en formato Antigravity, con un puntero sin contenido para Claude Code, para no mantener dos versiones. El resumen lo da un script y no el agente, porque es determinista y se puede probar con logs guardados.
- **Commit(s) relacionados:** `b5132cc` y el commit de esta entrada.

### 2026-12-10 · Fase 4 · Seguridad, Docker y plan de despliegue

- **Objetivo:**
  - Pasar la lista de seguridad de `guia/04-calidad-seguridad-despliegue.md` y probar lo que se corrija.
  - Hacer un `Dockerfile` con los emuladores, probado por dentro.
  - Escribir `.env.example`, `docs/seguridad.md` y `docs/despliegue.md`.
- **Herramienta:** Claude Code con Claude Sonnet 5.5.
- **Contexto que le diste:** `guia/04-calidad-seguridad-despliegue.md`, `docs/datos.md` (inventario de la Fase 1), `firestore.rules` y sus pruebas, el historial de Git y Mailpit ya encendido en Docker.
- **Prompt:**
  > P10 · Fase 4 (seguridad y Docker). Haz la Fase 4 según guia/04-calidad-seguridad-despliegue.md: pasa la lista de seguridad (secretos en el historial, validación de entradas, reglas de Firestore por rol: el profesor no lee préstamos y el navegador no escribe penalizaciones; login con caducidad e intentos; escapado en pantalla y en correos; nada de datos personales en logs) y añade pruebas de lo que corrijas. Crea un Dockerfile que arranque la app con los emuladores, constrúyelo, ejecútalo y comprueba que las pruebas pasan dentro. Crea .env.example, docs/seguridad.md y docs/despliegue.md (plan Blaze, variables por nombre, despliegue de reglas, funciones y hosting, remitente real y carga de inventario y usuarios). Entrada en el diario. Commit y push.
- **Qué devolvió:**
  - **Comprobación previa:** `main` tenía las piezas 4 y 5, pero **no** `fase3-cierre`. Con Mailpit, `npm test` dio por primera vez todo en verde (67/67/10): quedaron comprobados el acceso y el correo de confirmación.
  - **Rama `fase-4`.** Defectos encontrados por la lista de seguridad (`docs/revision-critica.md`, 22–27):
    - la coordinadora podía escribir la penalización;
    - las reglas no exigían la traza y aceptaban campos sin lista ni límite;
    - se guardaba el correo en claro junto al código;
    - nada se borraba nunca;
    - la sesión no caducaba en ordenadores compartidos;
    - una prueba usaba un teléfono no sintético.

    Las correcciones llevan pruebas escritas antes, salvo la de la sesión, que solo se puede comprobar a mano.
  - **Dependencias:** Firebase y las herramientas de prueba al día, con Node 22. `npm audit` pasa de 19 avisos (8 de producción en Functions y 11 en la web, más los de desarrollo) a 0.
  - **Contenedores:** `Dockerfile` y `docker-compose.yml` con la app y Mailpit.
  - **Documentos:** `docs/seguridad.md`, `docs/despliegue.md` y los `.env.example`.
- **Qué hubo que corregir:**
  - Al subir `vitest`, `npm` se negó dos veces por dependencias *peer*. Se leyó el informe en vez de forzar, y se subieron juntos los tres paquetes.
  - La prueba «hora del cliente» era inestable y falló en la ejecución final: se corrigió y se verificó rompiendo la regla.
  - El primer intento de medir los datos tras reiniciar el contenedor consultó Firestore antes de que arrancara.
  - Un `curl` al websocket de la UI se quedó colgado sin límite de tiempo.
  - En `revision-critica.md` había caracteres U+2028 literales de una entrada anterior.
- **Qué revisaste y qué encontraste:**
  - `npm test` en local: 67 / 75 / 10 en verde.
  - `docker compose run --rm app npm test` con la imagen final: 67 / 75 / 10 en verde.
  - El contenedor sirve la web y la UI, se ejecuta como `node` y envía el código de acceso al Mailpit de Compose.
  - Tras reiniciarlo, Firestore pasa de 14 usuarios a 0: los datos de los emuladores están en memoria.
  - Para liberar los puertos se detuvo el contenedor `mailpit` arrancado a mano, sin borrarlo.
  - Nada de `docs/despliegue.md` se ha probado contra un proyecto real. No se ha ejecutado `firebase deploy`.
- **Qué hiciste:** Pendiente de mi revisión. Antes, unir la PR de `fase3-cierre`, porque `fase-4` sale de ella.
- **Decisión y por qué:**
  - No se reescribe el historial por el teléfono inventado: es un número falso y la rama ya está publicada.
  - Las variables secretas van a Secret Manager. Declararlas en el código queda pendiente hasta probar el emulador con `.secret.local`.
  - Los puertos de Compose se publican solo en `127.0.0.1`.
  - La semilla sigue negándose a escribir en producción. La carga real se hará con un script aparte, con ensayo previo, que aún no existe.
- **Commit(s) relacionados:** de `54ff543` al commit de esta entrada.

### 2026-12-10 · Cierre · README final, hallazgos, limpieza y autoevaluación

- **Objetivo:** Dejar el proyecto entendible por otra persona (`guia/05-cierre.md`): README final, `docs/hallazgos.md` con la autoevaluación, lista de limpieza sobre todo el historial y diario completo.
- **Herramienta:** Claude Code con Claude Sonnet 5.5.
- **Contexto que le diste:** `guia/05-cierre.md`, `guia/rubrica.md`, `PLAN.md`, `docs/revision-critica.md`, este diario y el historial de Git de todas las ramas.
- **Prompt:**
  > P11 · Cierre. Haz el cierre según guia/05-cierre.md: README final (qué es, arrancar emuladores, pruebas, contenedor, decisiones), docs/hallazgos.md (qué hizo bien y mal la IA, los tres errores principales, qué prompts y contexto funcionaron, qué cambiaría, reglas de PLAN.md difíciles o injustas) y una autoevaluación con la rúbrica al final. Comprueba la lista de limpieza (sin datos reales ni secretos en el repo ni en el historial). Commit y push.
- **Qué devolvió:**
  - **`README.md`:** inicio rápido, decisiones importantes y mapa del código.
  - **`docs/hallazgos.md`:** lecciones, los tres errores principales (#2, #7 y #22), cinco reglas de `PLAN.md` con propuesta, autoevaluación por fase y la lista de limpieza.
  - **Este diario:** el seguimiento de las entradas que decían «pendiente» y los hashes que faltaban.
- **Qué hubo que corregir:**
  - En la autoevaluación, el agente puntuó primero con 0,75 la matriz de la Fase 1, diciendo que no respondía qué puede recibir la IA. Al releer `fase1-decision-riesgos.md` vio que sí lo responde y lo subió a 1.
  - El agente había escrito que «las PR #1 y #2» no tenían descripción. En el historial de `main` solo hay una PR unida (#2), que trajo las piezas 4 y 5 a la vez.
- **Qué revisaste y qué encontraste:**
  - **Limpieza:** se revisaron los 68 commits de todas las ramas.
    - Datos personales: ninguno real. Quedan en el historial `direccion@iesgalileo.es` (un ejemplo de la Fase 4, ya corregido) y el teléfono inventado `699 999 999` (#27).
    - Secretos: ninguno.
    - Ficheros sensibles: solo los dos `.env.example`.
  - **Hueco en `.gitignore`:** el README propone guardar `npm-test.log` en la raíz y no estaba ignorado. Se añadió junto a `.claude/settings.local.json`.
  - **Contexto del agente:** `GEMINI.md` tenía los comandos de la Fase 2; se puso al día.
  - **Código:** no cambió en el cierre, así que vale la última ejecución completa (Fase 4: 67/75/10 en local y en Docker).
- **Qué hiciste:** Pendiente de mi revisión. **Los apartados 4 («qué cambiaría») y 5 (reglas de `PLAN.md`) de `hallazgos.md` y la autoevaluación los propuso el agente: tengo que revisarlos y hacerlos míos.** Hay que unir las PR de `fase3-cierre`, `fase-4` y `cierre`, en ese orden.
- **Decisión y por qué:**
  - No se reescribe el historial: lo que queda son datos inventados (un teléfono falso y una dirección de función), no datos de personas. Reescribir ramas ya publicadas rompería las PR abiertas.
  - La autoevaluación señala como evidencia débil las PR sin descripción y el trabajo concentrado en pocos días, en vez de ocultarlo.
- **Commit(s) relacionados:** de `9499f52` al commit de esta entrada.
