# Prompt de redacción · Pieza 1 (v2)

- **Tipo:** Redacción
- **Técnica:** Instrucción directa estructurada con contexto acotado, restricciones negativas y formato fijo (tabla + JSON)
- **Justificación de técnica:** Acotar los ficheros evita gastar tokens innecesarios y exigir criterios Dado/Cuando/Entonces + salida estructurada hace los requisitos directamente verificables en SDD.

## Texto del prompt

> Contexto: lee únicamente `PLAN.md` (§2 y §3) y las cabeceras de `data/inventario_inicial.csv`. Ignora el resto de `docs/` y no uses ni inventes datos personales reales.
>
> Tarea: redacta los requisitos funcionales de la **Pieza 1 (Inventario y administración)** cubriendo:
> 1. Alta/edición/baja de carros y su modo (`reserva`, `prestamo`, `ambos`).
> 2. Alta/edición/estado de portátiles (`disponible`, `prestado`, `mantenimiento`).
> 3. Carga inicial del CSV con detección de `numero_serie` o `numero_educa` incompletos.
> 4. Alta de usuarios autorizados con roles (`profesor`, `coordinadora_tic`, `admin`).
>
> Formato de salida:
> 1. Una tabla Markdown con columnas `ID | Requisito | Criterio de aceptación (Dado/Cuando/Entonces)`.
> 2. Un bloque JSON de ejemplo con los textos de aviso de datos incompletos para la UI (`{ "codigo": string, "severidad": "info"|"aviso", "mensaje": string }`).
>
> Restricciones:
> - Prohibido fijar en el texto o en reglas un número cerrado de carros o portátiles.
> - Marca explícitamente con `Decisión:` cualquier punto que `PLAN.md` deje abierto (por ejemplo, si `coordinadora_tic` puede crear otros `admin`).
