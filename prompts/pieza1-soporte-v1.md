# Prompt de soporte técnico · Pieza 1 (v1)

- **Tipo:** Soporte técnico (depuración)
- **Técnica:** Pregunta abierta sin evidencia
- **Estado:** Superada por `v2`

## Texto del prompt

> Al intentar guardar un portátil desde el panel de inventario me da error de permisos en Firestore y además algunas filas del CSV salen mal. ¿Cómo lo arreglo?

## Limitaciones detectadas

- Al no dar ni las reglas ni el error concreto, la IA suele proponer abrir las reglas (`if request.auth != null`) rompiendo el aislamiento de roles.
- No incluye la fila problemática del CSV ni pide prueba de regresión para asegurar que no vuelve a ocurrir.
