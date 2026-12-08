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

## Pieza 2 · Acceso por código y roles

Código generado con Claude Code el 2026-12-08.

| # | Defecto | Cómo se detectó | Corrección | Comprobación |
| --- | --- | --- | --- | --- |
| 7 | Las reglas dejaban leer el inventario a cualquier cuenta autenticada (incluida una autorregistrada) y un usuario desactivado conservaba sus permisos. | Pruebas de reglas escritas antes del cambio: 3 fallaron. | Se exige ficha activa con el mismo rol que el token. | `firestore.rules.test.ts`. |
| 8 | La especificación permitía pedir códigos sin límite, reiniciando los 5 intentos. | Al diseñar las pruebas. | 60 s entre envíos y 5 por hora. | `acceso.codigo.test.ts`, `acceso.emulator.test.ts`. |
| 9 | El agente instaló `nodemailer` 7, con avisos de seguridad graves. | `npm audit`. | Actualizado a 10.6.4. | `npm audit --omit=dev` sin avisos de `nodemailer`. |
| 10 | La prueba de «dos correos con el mismo identificador» usaba correos con identificadores distintos: pasaba sin comprobar nada. | Repasando la prueba tras verla en verde. | Correos que sí colisionan. | Falla al quitar la comprobación y pasa con ella. |

## Pieza 3 · Reservas y disponibilidad

Código generado con Claude Code el 2026-12-08.

| # | Defecto | Cómo se detectó | Corrección | Comprobación |
| --- | --- | --- | --- | --- |
| 11 | La prueba «sin sesión» lanzaba tres llamadas a la vez y las esperaba de una en una: los casos pasaban, pero la ejecución terminaba con error. | Primera ejecución del recorrido de reservas. | Cada llamada se crea al esperarla. | `reservas.e2e.test.ts` sale sin errores. |
| 12 | En la pantalla de reserva cada casilla quedaba encima del nombre de su portátil. | Mirando la captura: el recorrido automático lo daba todo por bueno. | Estilo propio para la lista de equipos. | Nueva captura. |

**Sobre las pruebas de concurrencia:** se rompió el código a propósito. Sin transacción fallan (aceptan las 5 reservas simultáneas). Sin el documento testigo `cerrojos` siguen pasando: en el emulador basta la transacción, así que ninguna prueba demuestra que el testigo haga falta.

## Pendiente (no corregido)

- No hay forma de cambiar el portátil de una reserva afectada: la coordinadora ve el aviso, pero no puede reasignar ni cancelar reservas ajenas.
- Las reservas de un docente desactivado siguen ocupando sus equipos.
- Se puede reservar en fines de semana y festivos (`PLAN.md` no dice nada) y no hay límite de reservas por docente.
- La disponibilidad no se actualiza sola cuando reserva otra persona; el choque se detecta al confirmar.
- No hay pantalla para editar las franjas.
- `aviso4Semanas` se guarda siempre como `false` hasta la Pieza 5, que tampoco tiene aún el correo de confirmación.

- `firestore.rules` no obliga a que `updatedBy` sea el usuario autenticado ni `updatedAt` la hora del servidor (RNF3).
- El acceso solo se ha probado contra un receptor SMTP sustituto, no contra Mailpit.
- Quien conozca el correo de un docente puede agotar sus 5 códigos y dejarle sin pedir otro durante una hora.
- El identificador del usuario se deriva de su correo, así que no es un seudónimo como describe `docs/datos.md`.
- `npm audit` mantiene un aviso moderado en `uuid`, dependencia de `firebase-admin`.
- La importación de CSV solo existe como script; la pantalla no tiene el botón «Importar CSV» del boceto.
- El botón «Mantenimiento» del listado no muestra el error si la escritura falla.
