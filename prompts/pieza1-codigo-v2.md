# Prompt de código · Pieza 1 (v2)

- **Tipo:** Código
- **Técnica:** SDD + salida estructurada con contrato JSON y restricciones de seguridad
- **Justificación de técnica:** Fijar esquema de salida, idempotencia, validación de entradas y pruebas de seguridad evita el código «aparentemente válido» que falla en duplicados, caracteres de control o permisos por rol.

## Texto del prompt

> Contexto: lee únicamente `docs/especificacion.md` (§1 Pieza 1 y §3 modelo de datos) y `data/inventario_inicial.csv`. No leas `docs/correo_reserva.md` ni `PLAN.md` entero.
>
> Tarea: implementa en **TypeScript** (dentro de `functions/src/inventario/`) el módulo de inventario y carga inicial CSV para la Pieza 1:
> 1. Función pura `parsearInventarioCsv(contenidoCsv: string)` que valide filas, normalice espacios y devuelva un JSON con este esquema exacto:
>    ```json
>    {
>      "carros": [{ "id": "A", "modo": "ambos" }],
>      "portatiles": [{ "id": "A_BIBLIO_1", "carroId": "A", "nombre": "BIBLIO 1", "numeroSerie": "...", "numeroEduca": "...", "estado": "disponible", "notas": "..." }],
>      "incompletos": [{ "nombre": "CARRO B9", "carroId": "B", "faltan": ["numeroEduca"] }],
>      "errores": [{ "linea": 12, "motivo": "..." }]
>    }
>    ```
> 2. Servicio transaccional/idempotente `importarInventarioInicial` que escriba en Firestore sin duplicar documentos si se ejecuta varias veces.
> 3. Validación estricta de entradas en alta/edición de carros y portátiles (longitud máxima de `notas` = 300, rechazo de caracteres de control `\0`, `\r`, `\n` en nombres y códigos).
> 4. Reglas de Firestore (`firestore.rules`) para `carros`, `portatiles` y `usuarios` donde solo `coordinadora_tic` y `admin` escriben, y solo `admin` puede asignar rol `admin`.
> 5. Suite de pruebas en Vitest cubriendo: CSV válido, fila malformada, `B9` con EDUCA incompleto, re-importación idempotente y prueba de acceso denegado para rol `profesor`.
>
> Restricciones:
> - Usa exclusivamente datos sintéticos (`@ejemplo.invalid`).
> - Nunca escribas `allow read, write: if true` ni nombres/correos reales.
> - Si algún dato de entrada viene con etiquetas HTML o texto malicioso en `notas`, guárdalo sin ejecutar y asegúrate de que la UI lo renderiza con `textContent`.
