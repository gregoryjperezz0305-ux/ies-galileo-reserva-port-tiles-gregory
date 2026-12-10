# Flujo de trabajo con agentes

## Qué agente y cuándo

| Etapa | Agente | Contexto que lee |
| --- | --- | --- |
| Fases 0–2 e inicio de la Pieza 1 | Antigravity CLI (Gemini) | `GEMINI.md`, `.geminiignore` |
| Desde la mitad de la Pieza 1 hasta el cierre de la Fase 3 | Claude Code (Claude Sonnet 5.5) | `CLAUDE.md` |

El cambio se debió a que Antigravity se quedó sin cuota (ver `docs/diario.md`). **Un solo agente a la vez**, sin repartir tareas entre varios ni usar subagentes: las piezas dependen unas de otras (reglas, reservas y préstamos comparten `portatiles`), y repartirlas habría obligado a coordinar ramas que tocan los mismos ficheros.

## Flujo por pieza

1. **Prompt de encargo** con la pieza, el método y la rama (`pieza-N`). Se guarda en el diario.
2. El agente lee `docs/especificacion.md`, `PLAN.md` y el código afectado. Cuando hay una ambigüedad, la decide y la anota como **`Decisión:`** en la especificación.
3. **Pruebas primero**: un commit `test:` que falla. Después el código, en commits `feat:` pequeños.
4. **`npm test`** completo con la skill `probar-emuladores`.
5. **Mutaciones a propósito**: se rompe el código que protege cada regla importante (transacción, reglas, escape) para comprobar que alguna prueba falla, y después se restaura.
6. Documentación (`revision-critica.md`, especificación, `README.md`, diario) en un commit `docs:`.
7. **Push** de la rama y pull request en GitHub. La une la persona responsable del proyecto, no el agente.

## Herramientas

| Herramienta | Uso |
| --- | --- |
| Terminal (Git Bash y PowerShell) | Git, npm, Node, `tsc`, Vitest |
| Firebase CLI | Solo `emulators:start` y `emulators:exec` con `demo-reserva-portatiles` |
| `@firebase/rules-unit-testing` | Pruebas de `firestore.rules` |
| `playwright-core` con Edge (Piezas 1–3) | Recorridos por la interfaz, instalado en una carpeta temporal fuera del repositorio |
| Búsqueda web | Una consulta: el formato de las skills de Antigravity |
| Skills | `cargar-inventario` y `probar-emuladores` (abajo) |

No se ha conectado ningún servidor MCP al trabajo del código, ni ningún servicio externo con datos del proyecto. No hay `gh` instalado: las pull requests se abren y se unen desde la web de GitHub.

## Permisos

| Acción | Cómo se controla |
| --- | --- |
| Leer y escribir en el repositorio, ejecutar pruebas y emuladores | Permitido sin preguntar (modo automático de Claude Code). |
| `git push`, unir ramas en `main` | Solo con autorización expresa en el mensaje del usuario (`CLAUDE.md`). Así se unieron las piezas 1–3 y se subieron las ramas. |
| `firebase deploy`, proyectos reales, datos reales | Prohibido (`CLAUDE.md`, reglas inviolables). |
| Leer `.env`, logs de depuración, `emulator-data/` | Prohibido por instrucción. `.geminiignore` no afecta a Claude Code, así que en `CLAUDE.md` está escrito como norma. |
| Descargar e instalar ejecutables | Lo frena el control de permisos del modo automático: denegó dos veces descargar Mailpit (Piezas 2 y 5). No se buscó otra vía y se dejó en manos del usuario. |

Las reglas de `CLAUDE.md` son instrucciones, no un bloqueo técnico. Solo el control de permisos del modo automático lo es, y actúa por su cuenta: no se ha configurado una lista propia.

## Cómo se acepta un cambio

1. Para un fallo, primero una prueba que lo reproduzca.
2. `npm test` en verde, salvo los fallos `[entorno]` explicados (hoy, Mailpit).
3. Si toca la interfaz, recorrido en el navegador contra los emuladores. **Las pantallas de las Piezas 4 y 5 no lo han tenido** (sin Mailpit no se puede iniciar sesión).
4. Commit pequeño y entrada en el diario.

## Skill: `probar-emuladores`

En `.agents/skills/probar-emuladores/` (formato Antigravity: carpeta con `SKILL.md` y frontmatter `name` y `description`, más `scripts/` y `ejemplos/`). Claude Code la encuentra por un puntero en `.claude/skills/probar-emuladores/SKILL.md`, sin contenido propio para que no haya dos versiones.

**Qué hace:** ejecuta `npm test`, y su script `resumir.mjs` resume la salida por bloque (unitarias, emulador, extremo a extremo). Separa los fallos del entorno de los de compilación y prueba, marca los bloques que no llegaron a ejecutarse y avisa si Vitest ejecutó menos ficheros de los pedidos.

**Por qué compensa:** se ejecuta en cada commit de cada pieza y la salida supera las 300 líneas. En esta fase hubo tres formas de leerla mal, todas reales:
- Dar por buenas las pruebas de correo cuando Mailpit no estaba.
- No ver que un fichero no compiló, porque no suma ninguna prueba fallida.
- No notar que Vitest se saltó un fichero (defectos 19–21 de `revision-critica.md`).

Además, la skill fija las reglas que más importan al delegar en un agente: no cambiar pruebas para que pasen y no dar por pasado lo que no se ha ejecutado.

**Probada** el 2026-12-09 con tres salidas reales de `npm test`, guardadas en `ejemplos/`:
- `sin-mailpit.log`: 67/67/7, con 2 fallos `[entorno]`.
- `escape-roto.log`: fichero que no compila, con los bloques siguientes sin ejecutar.
- `asercion.log`: 2 fallos `[prueba]` y el aviso de 5 de 6 ficheros.

También se probó una ruta inexistente (sale con código 2) y una ejecución completa sobre el código final (ver el diario). Falta probar el caso «puerto ocupado» con una salida real.

## Skill: `cargar-inventario`

En `.claude/skills/cargar-inventario/` (formato Claude Code). Carga el CSV en el emulador y resume incompletos y errores.

**Por qué compensa:** los datos del emulador se pierden al apagarlo, así que la carga se repite en cada sesión y al probar cada pieza. La skill fija el orden (emuladores primero), qué mirar en la salida y qué no hacer (corregir el CSV sin preguntar).

**Probada** el 2026-12-08 con sus dos ejemplos: `correcto.csv` creó 1 carro y 2 portátiles sin errores; `fila_mal.csv` creó 1 portátil e informó de los errores de las líneas 3 y 4.
