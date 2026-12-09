# Flujo de trabajo con agentes

## Qué agente y cuándo

| Etapa | Agente | Contexto |
| --- | --- | --- |
| Fases 0–2 e inicio de la Pieza 1 | Antigravity CLI (Gemini) | `GEMINI.md`, `.geminiignore` |
| Desde la mitad de la Pieza 1 | Claude Code (Claude Sonnet 5.5) | `CLAUDE.md` |

El cambio se debió a que Antigravity se quedó sin cuota (ver `docs/diario.md`). Se trabaja con un solo agente a la vez, sin reparto en paralelo.

## Herramientas y permisos

- Leer y escribir en el repositorio, usar la terminal, Git, Node y los emuladores de Firebase.
- Claude Code se ha usado en modo automático: ejecuta acciones locales sin pedir permiso una a una.
- Para comprobar la interfaz usó `playwright-core` con Edge, instalado en una carpeta temporal fuera del repositorio.
- Con confirmación: `git push`. Prohibido: `firebase deploy` y datos reales.

Estas reglas son instrucciones escritas en `CLAUDE.md`, no un bloqueo técnico. En particular, `.geminiignore` no afecta a Claude Code.

## Cómo se acepta un cambio

1. Para un fallo, primero una prueba que lo reproduzca.
2. `npm test` en verde.
3. Si toca la interfaz, recorrido en el navegador contra los emuladores.
4. Commit pequeño y entrada en el diario.

## Skill: `cargar-inventario`

En `.claude/skills/cargar-inventario/`. Carga el CSV en el emulador y resume incompletos y errores.

**Por qué compensa:** los datos del emulador se pierden al apagarlo, así que la carga se repite en cada sesión y al probar cada pieza. La skill fija el orden (emuladores primero), qué mirar en la salida y qué no hacer (corregir el CSV sin preguntar).

**Probada** el 2026-12-08 con sus dos ejemplos: `correcto.csv` creó 1 carro y 2 portátiles sin errores; `fila_mal.csv` creó 1 portátil e informó de los errores de las líneas 3 y 4.
