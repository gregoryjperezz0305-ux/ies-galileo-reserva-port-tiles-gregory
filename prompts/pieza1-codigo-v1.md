# Prompt de código · Pieza 1 (v1)

- **Tipo:** Código
- **Técnica:** Instrucción directa sin esquema ni casos límite
- **Estado:** Superada por `v2`

## Texto del prompt

> Haz el código en Firebase para cargar `data/inventario_inicial.csv` en Firestore y permitir crear carros, cambiar el estado de los portátiles y añadir usuarios.

## Limitaciones detectadas

- No especifica TypeScript ni la estructura de `functions/` ni las colecciones de `docs/especificacion.md`.
- La IA tiende a generar un importador que duplica documentos si se ejecuta dos veces (sin idempotencia).
- No pide reglas de seguridad de Firestore ni pruebas con casos límite/adversos, por lo que suele dejar reglas abiertas o sin validar entradas.
