# Revisión crítica del código generado

## Pieza 1 · Inventario y administración

El código lo generó Antigravity (Gemini). La revisión se hizo con Claude Code el 2026-12-08, con las 12 pruebas de entonces en verde.

| # | Defecto | Cómo se detectó | Corrección | Comprobación |
| --- | --- | --- | --- | --- |
| 1 | `npm run seed` cargaba los datos en un emulador que se cerraba al terminar: la aplicación quedaba sin usuarios con los que entrar. | Leyendo el script de `package.json`. | La semilla escribe en los emuladores ya arrancados y rechaza proyectos no `demo-*` o hosts remotos. | `inventario.regresiones.test.ts` y carga real tras `npm start`. |
| 2 | Reimportar el CSV devolvía a `disponible` los equipos en mantenimiento o prestados, pisaba notas y modo del carro y **reactivaba usuarios desactivados**. La prueba de «idempotencia» solo contaba documentos. | Leyendo `repositorio.ts` (`set` con `merge`). | La importación solo crea lo que no existe (`create`). | Dos pruebas de emulador que fallaban antes del arreglo. |
| 3 | Editar un carro lo mandaba al final de la lista. | Leyendo el formulario en `main.js`. | Se conserva `orden`; los nuevos van detrás del mayor. | Prueba unitaria y recorrido en navegador. |
| 4 | No se podía dar de baja un portátil: el formulario guardaba siempre `activo: true`. | Contrastando el formulario con la guía («se crean, editan y dan de baja»). | Casilla «Activo» y marca «baja» en el listado. | Recorrido en navegador. |
| 5 | Dar de alta un carro o portátil con un nombre ya usado sobrescribía el anterior sin avisar. | Leyendo cómo se construye el identificador. | Alta en transacción que falla si existe; las filas repetidas del CSV se informan como error. | Pruebas unitarias y recorrido en navegador. |
| 6 | Los dos ficheros de pruebas de emulador corrían en paralelo sobre la misma base y uno borraba los datos del otro. Pasaban por casualidad. | Al añadir pruebas, fallaron dos que antes pasaban. | `--no-file-parallelism`. | `npm test` en verde. |

## Pendiente (no corregido)

- `firestore.rules` no obliga a que `updatedBy` sea el usuario autenticado ni `updatedAt` la hora del servidor (RNF3).
- Las reglas se fían del rol del token: un usuario desactivado mantiene su sesión abierta. A resolver en la Pieza 2.
- `iniciarSesionEmulador` entra solo con el correo. Rechaza ejecutarse fuera del emulador, pero la Pieza 2 debe eliminarlo.
- La importación de CSV solo existe como script; la pantalla no tiene el botón «Importar CSV» del boceto.
- El botón «Mantenimiento» del listado no muestra el error si la escritura falla.
