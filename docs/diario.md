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
- **Commit(s) relacionados:** commits de `functions/package-lock.json`, `README.md` y esta entrada en `docs/diario.md`.
