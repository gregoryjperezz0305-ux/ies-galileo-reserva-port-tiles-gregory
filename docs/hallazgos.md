# Hallazgos del proyecto

Qué ha aprendido el alumno construyendo la aplicación con agentes de IA: Antigravity con Gemini en las fases 0 a 2
y en el inicio de la Pieza 1, y Claude Code con Claude Sonnet desde entonces. Los números entre almohadillas (#)
remiten a la tabla de defectos de [`revision-critica.md`](revision-critica.md). Las cifras salen del historial y
del [diario](diario.md).

## 1. Qué hizo bien la IA y qué hizo mal

**Bien:**

- **Volumen y constancia en lo mecánico.** Escribió las 152 pruebas, las reglas de Firestore, las transacciones,
  el `Dockerfile` y la documentación, siempre con el mismo estilo y sin cansarse de los casos límite (medianoche
  de Madrid frente a UTC, 5 peticiones simultáneas por el mismo carro, códigos caducados o repetidos).
- **Se dejó obligar a hacer TDD.** Cuando se le pidió escribir primero las pruebas, las confirmó por separado y
  enseñó cómo fallaban antes del código. Las mutaciones a propósito sirvieron para comprobar que las pruebas
  detectan fallos reales: quitar la transacción, el escapado o la comprobación de la hora.
- **Revisión cuando se le daba un criterio concreto.** La lista de seguridad de la Fase 4 encontró 6 defectos
  reales (#22–#27) en código que el mismo agente había dado por bueno. La diferencia fue tener una pregunta
  precisa: «¿el navegador puede escribir penalizaciones?».
- **No inventó resultados.** Cuando faltaba Mailpit, dijo «7 en verde, 1 fallo y 2 omitidas por falta de
  Mailpit» en vez de dar la suite por buena. Cuando una descarga se le denegó, no buscó otra vía.

**Mal:**

- **Código «funcional» pero inseguro por defecto.** Las primeras reglas dejaban leer el inventario a cualquier
  cuenta autenticada (#7). La validación de campos llegó tarde (#23) y la penalización quedó abierta (#22). Escribe
  lo que se pide y no lo que hace falta: nadie le había pedido cerrar `bloqueadoHasta`.
- **Pruebas que pasan sin comprobar nada.** Una prueba de identificadores usaba correos que no colisionaban (#10).
  La de «idempotencia» solo contaba documentos (#2). Otra era inestable (#29). Una prueba en verde no basta: hay
  que verla fallar.
- **Errores repetidos de herramienta.** Escribió caracteres invisibles U+2028 dos veces (#14, #16). También
  rompió ficheros con comillas de `bash` (#18, #20) y aplicó a medias una edición sobre ficheros con CRLF (#17).
  Nada de eso es razonamiento, pero cuesta tiempo, y el agente no aprende de una sesión a otra si no queda escrito.
- **Optimismo con lo que no se puede probar.** La pantalla de préstamos y la caducidad de la sesión no tienen
  prueba automática. El agente lo anotó, pero solo porque `CLAUDE.md` le obliga a no inventar resultados.

## 2. Los tres errores más importantes

| # | Error | Por qué es el más grave | Cómo se detectó | Corrección |
| --- | --- | --- | --- | --- |
| #2 | Reimportar el CSV **reactivaba usuarios dados de baja** y devolvía a `disponible` equipos en mantenimiento o prestados. | Una persona dada de baja volvía a poder entrar sin que nadie lo notara. Además, la prueba que debía impedirlo estaba en verde. | Leyendo el código al cambiar de agente: `set` con `merge` y una prueba que solo contaba documentos. | La importación solo crea lo que no existe, con dos pruebas de regresión (`5f47c5d`). |
| #7 | Las reglas dejaban leer el inventario a **cualquier cuenta autenticada**, y un usuario desactivado conservaba sus permisos. | Las reglas son la única barrera real de Firestore: la interfaz no protege nada. | Pruebas de reglas escritas antes del cambio: fallaron 3. | Se exige una ficha activa con el mismo rol que el token (`57c0a13`). |
| #22 | La coordinadora podía **poner o quitar la penalización** desde la consola del navegador. | Anulaba una regla de `PLAN.md` sin dejar rastro, y nadie lo había preguntado en cuatro piezas. | La lista de seguridad de la Fase 4. | `sinTocarBloqueo()` en las reglas, con prueba (`878221d`). |

Los tres tienen el mismo patrón: **el código hacía lo pedido, pero no impedía lo que no se debe poder hacer.**
Se encontraron pensando en el atacante o en el caso raro, no repitiendo el camino feliz.

## 3. Qué funcionó y qué no (prompts, contexto y skills)

**Prompts que funcionaron:**

- Los que nombran el fichero de referencia y el criterio de terminado. Por ejemplo: «según
  `docs/especificacion.md`… escribe primero las pruebas… ejecuta todas las pruebas y enséñame el resultado». En
  la Fase 2, la versión `v2` de los prompts de la Pieza 1 pasó de 4,7 a 9,7 sobre 10 criterios verificables al
  añadir contexto, restricciones y formato de salida (`prompts/casos-de-prueba.md`).
- Las listas de comprobación cerradas (la de seguridad de la guía 04). Una lista da al agente preguntas concretas
  en vez de un «revisa la seguridad».

**Prompts que no funcionaron:**

- Los muy cortos sin criterio, como «sigue con los fallos y resuelve todo». Funcionaron porque había una lista de
  pendientes en el diario. Sin ella, el agente decide qué significa «todo».

**Contexto:**

- `CLAUDE.md`/`GEMINI.md` con **reglas inviolables cortas** (solo datos sintéticos, nunca `firebase deploy`, no
  inventar resultados, confirmar antes de `push`) se respetaron siempre.
- `docs/especificacion.md` con sus `Decisión:` evitó que el agente eligiera por su cuenta en los puntos
  ambiguos.
- El **diario** fue clave para cambiar de agente a mitad de la Pieza 1 sin perder el hilo.
- `.geminiignore` no lo aplica Claude Code: hubo que repetir las exclusiones como instrucción en `CLAUDE.md`.

**Skills:**

- `probar-emuladores` resume `npm test` por bloques y separa los fallos de entorno (Mailpit, puertos) de los de
  código. Ahorró tiempo en cada pieza y encontró su propio defecto al probarla con salidas reales (#19).
- `cargar-inventario` quedó en segundo plano: desde la Pieza 2, `npm run seed` carga también usuarios y franjas.

## 4. Qué cambiaría si empezara de nuevo

1. **Escribir la lista de seguridad junto a la especificación, no al final.** Seis de los defectos de la Fase 4
   eran baratos de evitar en la Pieza 1 y caros de encontrar después.
2. **Una prueba de navegador desde el principio** (por ejemplo, Playwright contra los emuladores). Lo único que
   queda sin prueba automática es interfaz: la pantalla de préstamos y la caducidad de la sesión.
3. **Docker desde la Fase 0.** Mailpit no estuvo disponible hasta el final de la Fase 3, y por eso el correo no se
   comprobó de verdad hasta la Fase 4.
4. **Unir cada pieza con una pull request descrita, en el momento.** Las piezas 1 a 3 se unieron a `main` en local
   con commits de merge, sin PR. Las piezas 4 y 5 entraron juntas en la PR #2, creada con el botón de GitHub sin
   descripción ni autorrevisión.
5. **Repartir el trabajo en más días.** Casi todo el historial cae entre el 7 y el 10 de diciembre. Se lee bien,
   pero parece un volcado.

## 5. Reglas de `PLAN.md` difíciles de cumplir o injustas

| Regla | Problema | Propuesta |
| --- | --- | --- |
| **Penalización: 5 cancelaciones o no presentados de las últimas 10 → 1 semana sin reservar** | Trata igual cancelar con tres semanas de margen (que libera el carro para otros) que no presentarse. Castiga a quien avisa y es organizado, y anima a no cancelar. Con pocas reservas, la «ventana de 10» puede abarcar meses. | Contar solo los no presentados y las cancelaciones de menos de 24 h. Avisar al llegar a 4 y dejar a Soraya anular un bloqueo con motivo. |
| **5.ª semana seguida bloqueada** | Un docente con una asignatura que necesita portátiles todas las semanas (Informática, TIC…) queda bloqueado aunque nadie más quiera el carro. `PLAN.md` ya admite que puede «generar quejas». | Bloquear solo si en esa franja hay otra persona interesada (por ejemplo, una lista de espera), o permitir excepciones por grupo aprobadas por la coordinadora. |
| **Liberación automática a los 15 min sin QR** | Depende de que el docente lleve el móvil con datos y de que el QR funcione. Si falla la red de Conserjería, cuenta como **no presentado** y suma a la penalización. | Un no presentado automático no debería penalizar hasta que la coordinadora lo confirme, o Conserjería debería poder marcar la recogida. |
| **«Hasta un mes vista»** | Ambiguo: ¿30 días o el mismo día del mes siguiente? Se fijó con una `Decisión:` en la especificación (mes de calendario, hora de Madrid), pero el centro debería confirmarlo. | Escribirlo en días (por ejemplo, 30) en el acuerdo del centro. |
| **Responsabilidad por mal estado: «Soraya decide caso por caso»** | Es justo, pero no deja rastro ni criterio, y la aplicación no puede ayudar. | Registrar la decisión y su motivo en la incidencia. |

## 6. Autoevaluación con la rúbrica

Puntuación orientativa del propio alumno con [`guia/rubrica.md`](../guia/rubrica.md). Cada fase tiene producto
(5) y evidencia (5). Se indica **dónde falta evidencia**.

### Fase 1 · Decisión y riesgos: **8,5 / 10**

| Criterio | Pts | Nota | Evidencia / qué falta |
| --- | :---: | :---: | --- |
| Inventario de datos | 1 | 1 | `docs/datos.md`: incluye datos generados (uid, hashes, logs) y marca los de menores. |
| Base legal y minimización | 0,75 | 0,75 | Hipótesis marcadas (RGPD 6.1.e, LOPDGDD 7) y borrado del teléfono al devolver. |
| Matriz de decisión de IA | 1 | 1 | Cada tarea tiene su decisión, riesgo y columna de datos que puede recibir la IA (solo sintéticos). |
| Anonimizar / seudonimizar y sintéticos | 0,75 | 0,5 | Bien distinguidos, pero `datos.md` llama seudónimo al `uid` y el identificador sale del correo (anotado como pendiente). |
| Lectura crítica | 0,75 | 0,75 | Tres incoherencias con cifras del CSV y propuesta. |
| Mapa de la IA y riesgos | 0,75 | 0,75 | Cinco riesgos con mitigación y una oportunidad. |
| **Producto** | 5 | **4,75** | |
| Commits y PR | 2,5 | 1,5 | Mensajes claros, pero toda la fase cae en un día y sin PR. |
| Diario | 2,5 | 2,25 | Dos entradas con prompts reales y lo revisado; la segunda describe ajustes sin enlazar el diff. |
| **Evidencia** | 5 | **3,75** | |

### Fase 2 · Especificación, contexto y prompts: **8 / 10**

| Criterio | Pts | Nota | Evidencia / qué falta |
| --- | :---: | :---: | --- |
| Requisitos y aceptación | 1 | 1 | `especificacion.md`: Dado/cuando/entonces por pieza, RNF y `Decisión:`. |
| Tecnología, diseño y despliegue | 0,75 | 0,75 | `decisiones.md` compara alternativas. |
| SDD/TDD y diseño | 0,5 | 0,5 | Modelo de datos, estados y bocetos. |
| Contexto y exclusiones | 0,75 | 0,75 | `GEMINI.md`/`CLAUDE.md` breves, con reglas inviolables y exclusiones. |
| Prompts de los tres tipos | 1 | 0,75 | `v1`/`v2` con medida, pero solo de la Pieza 1. |
| Casos de prueba y caso adverso | 1 | 1 | 10 casos con límite y adversos, y análisis de la inyección. |
| **Producto** | 5 | **4,75** | |
| Commits y PR | 2,5 | 1,5 | Hay historial por documento, pero no se ve qué cambió el alumno respecto a la propuesta de la IA (no hay commits separados). |
| Diario | 2,5 | 1,75 | Una sola entrada para toda la fase. Recoge alternativas descartadas, pero no una entrada por decisión. |
| **Evidencia** | 5 | **3,25** | |

### Fase 3 · Desarrollo con agentes: **8,75 / 10**

| Criterio | Pts | Nota | Evidencia / qué falta |
| --- | :---: | :---: | --- |
| Cinco piezas de extremo a extremo | 1,5 | 1,25 | Nivel mínimo completo, con 10 pruebas de extremo a extremo y `npm start`/`docker compose up`. La pantalla de préstamos no se ha recorrido en el navegador. |
| Pruebas automáticas | 1 | 1 | 152 pruebas con un comando, con concurrencia en reservas, préstamos y códigos, y mutaciones comprobadas. |
| Revisión crítica | 1 | 1 | 29 defectos reales con su detección y corrección. |
| Skill | 0,5 | 0,5 | `probar-emuladores`, probada con logs reales. |
| Agentes, herramientas y permisos | 0,5 | 0,5 | `docs/agentes.md`. |
| Documentación y control de versiones | 0,5 | 0,5 | README, este documento y la limpieza del §7. |
| **Producto** | 5 | **4,75** | |
| Commits y PR | 2,5 | 1,5 | Commits pequeños con TDD visible. **Falta:** las piezas 1–3 se unieron en local sin PR, y las piezas 4 y 5 entraron en una sola PR (#2), creada con el botón de GitHub sin descripción ni autorrevisión. |
| Diario | 2,5 | 2,5 | Una entrada por pieza, con prompt, correcciones y commits. |
| **Evidencia** | 5 | **4** | |

### Fase 4 · Calidad, seguridad y despliegue: **9,25 / 10**

| Criterio | Pts | Nota | Evidencia / qué falta |
| --- | :---: | :---: | --- |
| Secretos | 1 | 1 | Historial limpio (§7) y `.env.example` y `.gitignore` revisados. |
| Tratamiento de errores | 1 | 1 | Correo caído, código caducado, solape simultáneo y equipo en mantenimiento: cada uno con prueba. |
| Privacidad y seguridad | 1 | 0,75 | Reglas por rol con pruebas de permitido y denegado, purga según la Fase 1 y logs sin datos. **Falta:** la caducidad de la sesión solo se comprueba a mano. |
| Contenedor | 1,5 | 1,5 | Se construye, arranca y pasa las 152 pruebas dentro. Comprobado qué se pierde al reiniciar. |
| Plan de despliegue | 0,5 | 0,5 | `docs/despliegue.md` (no ejecutado, por norma). |
| **Producto** | 5 | **4,75** | |
| Commits y PR | 2,5 | 2,25 | Se ve cada prueba antes de su corrección. Falta la PR descrita (pendiente de abrir). |
| Diario | 2,5 | 2,25 | Defectos y decisiones de despliegue en una sola entrada larga. |
| **Evidencia** | 5 | **4,5** | |

**Dónde falta evidencia, en resumen:**

- PR descritas y con autorrevisión.
- Trabajo repartido en más días.
- Ver qué cambió el alumno respecto a la propuesta de la IA en las fases 1 y 2.
- Pruebas de interfaz en navegador.

## 7. Limpieza de cierre (comprobada el 2026-12-10)

Comprobado sobre **todo el historial** (`git log -p --all`, 68 commits de todas las ramas, sin contar los
`package-lock.json`):

- [x] **Ningún dato personal real.**
  - Los únicos correos fuera de `@ejemplo.invalid` son del dominio del centro:
    - `reservasportatiles@iesgalileo.es`, el remitente institucional que ya venía en el `PLAN.md` del profesor;
    - `direccion@iesgalileo.es`, un ejemplo de dirección de función que el agente escribió en
      `docs/despliegue.md` y que se cambió en el commit siguiente (`ee88e26`). Sigue en el historial de `fase-4`.
  - El único teléfono fuera de `600 000 0XX` es el `699 999 999` inventado de una prueba (#27): corregido y
    anotado.
  - No hay DNI/NIE, rutas con el usuario del equipo ni el correo del alumno en el contenido. El correo del alumno
    solo figura como autor de los commits.
- [x] **Ningún secreto.** Se buscaron claves de Google, claves privadas, cuentas de servicio, tokens de GitHub,
  OpenAI, Slack y OAuth de Google, y asignaciones a `PASS`, `SECRET`, `TOKEN` o `API_KEY`: cero resultados. Los
  únicos ficheros sensibles que han existido son `.env.example` y `functions/.env.example`, sin valores. En el
  código solo hay un secreto fijo para el emulador, que es público por diseño y se rechaza fuera de él.
- [x] **`.gitignore` y `.env.example` correctos.** Se ignoran `.env`, `.env.*` (salvo `.env.example`), logs de
  Firebase, `emulator-data/`, `*.local` (que incluye `.secret.local`) y, desde el cierre, `npm-test.log` y
  `.claude/settings.local.json`. Se comprobó con `git check-ignore`.
- [x] **Ficheros de contexto del agente.** `CLAUDE.md`, `GEMINI.md`, `.geminiignore` y las skills de `.agents/` y
  `.claude/` solo contienen reglas, comandos y logs de ejemplo sin rutas personales.
