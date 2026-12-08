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
- **Commit(s) relacionados:** `f17e128`, `3ccea01`, `dd72705` (y el commit de este diario y `GEMINI.md`).
