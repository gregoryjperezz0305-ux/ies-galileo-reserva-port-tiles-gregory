# Revisión crítica del código generado

Defectos reales del código y de las pruebas generados con IA, sacados del historial de Git y de `docs/diario.md`. Cada uno dice qué era, cómo se detectó y cómo se corrigió.

## Resumen: los cuatro más graves

| # | Defecto | Riesgo real | Detectado por | Corregido en |
| --- | --- | --- | --- | --- |
| 2 | Reimportar el CSV pisaba el inventario y **reactivaba usuarios dados de baja**. | Alguien desactivado volvía a poder entrar. | Lectura de código; la prueba de «idempotencia» solo contaba documentos. | `5f47c5d` |
| 7 | Las reglas dejaban leer el inventario a **cualquier cuenta autenticada** y no cortaban a los desactivados. | Acceso a datos sin estar en la lista del centro. | Pruebas de reglas escritas antes del cambio: 3 fallaron. | `57c0a13` |
| 13 | Desde el inventario se podía poner o quitar `prestado` a mano. | Un portátil «disponible» con un préstamo activo: reservable mientras lo tiene un alumno. | Al diseñar las pruebas de la Pieza 4. | `a58fedc` |
| 19 | El resumen de pruebas de la skill daba por limpias las unitarias cuando un fichero **no compilaba**. | Leer «0 fallos» con pruebas que no se habían ejecutado. | Probando la skill con una salida real. | este cierre |

Los defectos 14, 16 y 20 se repitieron: el agente cometió el mismo tipo de error (caracteres invisibles, comillas en `bash`) más de una vez. La prevención que funcionó fue comprobarlo a propósito después de cada edición.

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

## Pieza 4 · Préstamos al alumnado

Código generado con Claude Code el 2026-12-09.

| # | Defecto | Cómo se detectó | Corrección | Comprobación |
| --- | --- | --- | --- | --- |
| 13 | Las reglas y la pantalla de inventario (Pieza 1) dejaban a la coordinadora poner o quitar `prestado` a mano y borrar un equipo prestado: el portátil y su préstamo activo dejaban de cuadrar. | Al diseñar las pruebas de la Pieza 4, comparando el inventario con los estados de la especificación. | `prestado` solo lo cambian las Functions; en la pantalla la opción queda desactivada y un equipo prestado no muestra «Mantenimiento». | `firestore.rules.test.ts`: falla con las reglas antiguas. |
| 14 | El agente escribió en `prestamos/reglas.ts` los separadores de línea U+2028 y U+2029 como caracteres literales dentro de una expresión regular: el fichero no compilaba. | Primera ejecución de las pruebas unitarias. | Se escriben como ` ` y ` `. | `prestamos.reglas.test.ts` en verde. |
| 15 | La lista de préstamos usaba clases CSS que no existen. | Repasando el código antes del commit. | Se quitaron. | Lectura de `styles.css`. |

**Sobre las pruebas:** se rompió el código a propósito. Leyendo el portátil fuera de la transacción, la prueba de 4 préstamos simultáneos falla (salen bien varios). Con las reglas antiguas del inventario falla la prueba de `prestado`.

## Pieza 5 · Reglas de uso y correos (nivel mínimo)

Código generado con Claude Code el 2026-12-09.

| # | Defecto | Cómo se detectó | Corrección | Comprobación |
| --- | --- | --- | --- | --- |
| 16 | Se repitió el fallo 14: ` ` y ` ` quedaron como caracteres literales en `correos/confirmacion.ts`. | Comprobación de esos caracteres hecha a propósito tras lo ocurrido en la Pieza 4, antes de compilar. | Escritos como escapes. | `uso.reglas.test.ts` en verde. |
| 17 | Tras el cambio de rama, Git dejó `reservas/servicio.ts` con finales CRLF: una edición por script se aplicó a medias (cambió la firma y no el cuerpo). | El script se detuvo al no encontrar un fragmento. | Se terminó con el editor y se compiló con `tsc`. | `tsc --noEmit` y pruebas en verde. |
| 18 | Al documentar, `bash` tomó las comillas invertidas del texto como comandos: se perdieron palabras de la especificación e intentó ejecutar `normas.ts` (falló en la línea 1 sin efectos). | Mensajes de error de la terminal y repaso del `git diff`. | Texto corregido con el editor. | `git diff`. |

**Sobre las pruebas:** se rompió el código a propósito. Sin escapar el HTML fallan 2 pruebas unitarias; contando canceladas y no presentadas falla la prueba de la 4.ª semana.

**Lo que no se ha comprobado:** que el correo llegue a un buzón. Sin Mailpit solo se ha probado el envío con un transporte falso, el fallo real contra un puerto cerrado y que la reserva hecha por la Function se mantiene con el SMTP caído.

## Cierre de la Fase 3 · Skill `probar-emuladores`

Código generado con Claude Code el 2026-12-09, probado con salidas reales de `npm test`.

| # | Defecto | Cómo se detectó | Corrección | Comprobación |
| --- | --- | --- | --- | --- |
| 19 | El script solo reconocía los fallos `FAIL fichero > prueba`. Si un fichero no compila, Vitest escribe `FAIL fichero [ fichero ]`, no suma ninguna prueba fallida y solo lo indica en `Test Files`: el resumen ponía «0 fallos» en las unitarias. | Probando el script con la salida real de una mutación que no compilaba. | Se leen `Test Files` y ese formato de `FAIL`, y «Transform failed» se clasifica como `[compilación]`. | `ejemplos/escape-roto.log`. |
| 20 | Al generar un ejemplo, `bash` sustituyó el `$1` de una expresión regular (dentro de `node -e "…"`) por una cadena vacía. La mutación rompió la sintaxis en vez de quitar el escape, y el ejemplo de «aserción» salió como de «compilación». | El resumen clasificó el fallo como `[compilación]` cuando se esperaba `[prueba]`; el log mostraba la línea mutilada. | La mutación va en un script aparte, sin pasar por las comillas de `bash`. | `ejemplos/asercion.log` con 2 fallos `[prueba]`. |
| 21 | En una ejecución, Vitest ejecutó 5 de los 6 ficheros unitarios sin ningún error (61 pruebas en vez de 67). No se reprodujo en 7 ejecuciones más. | Al sumar las cifras del resumen a mano: no cuadraban con las 67 conocidas. | No se ha encontrado la causa. El script compara los ficheros que pide el comando con los que Vitest dice haber ejecutado y avisa si no coinciden. | `ejemplos/asercion.log` conserva esa ejecución. |

## Pendiente (no corregido)

- Skill: el caso «puerto ocupado» se reconoce por el texto del error, pero no se ha probado con una salida real.
- La causa del fichero que Vitest se saltó (21) sigue sin conocerse.

- Pieza 5: no hay tarea que reintente los correos `pendiente_reintento` (queda para R5.7); el correo no lleva los QR ni el evento de calendario que menciona el texto de Soraya.
- Pieza 5: dos llamadas simultáneas de reintento para la misma reserva podrían enviar el correo dos veces (hoy solo se envía una vez, justo tras reservar).

- Pieza 4: la pantalla de préstamos no se ha probado en el navegador; solo la cubren las pruebas de las Functions y de las reglas.
- Pieza 4: no hay historial de préstamos devueltos en la pantalla (los datos quedan en Firestore) ni forma de corregir un préstamo mal registrado salvo devolverlo y crear otro.
- Pieza 4: prestar un equipo con reservas sueltas futuras no avisa en ese momento; la reserva sale con el aviso de incidencia de la Pieza 3.
- Pieza 4: el aviso 48 h antes del fin del préstamo es de la Pieza 5; de momento la pantalla marca «Vence pronto» y «Vencido».

- No hay forma de cambiar el portátil de una reserva afectada: la coordinadora ve el aviso, pero no puede reasignar ni cancelar reservas ajenas.
- Las reservas de un docente desactivado siguen ocupando sus equipos.
- Se puede reservar en fines de semana y festivos (`PLAN.md` no dice nada) y no hay límite de reservas por docente.
- La disponibilidad no se actualiza sola cuando reserva otra persona; el choque se detecta al confirmar.
- No hay pantalla para editar las franjas.

- `firestore.rules` no obliga a que `updatedBy` sea el usuario autenticado ni `updatedAt` la hora del servidor (RNF3).
- El acceso solo se ha probado contra un receptor SMTP sustituto, no contra Mailpit.
- Quien conozca el correo de un docente puede agotar sus 5 códigos y dejarle sin pedir otro durante una hora.
- El identificador del usuario se deriva de su correo, así que no es un seudónimo como describe `docs/datos.md`.
- `npm audit` mantiene un aviso moderado en `uuid`, dependencia de `firebase-admin`.
- La importación de CSV solo existe como script; la pantalla no tiene el botón «Importar CSV» del boceto.
- El botón «Mantenimiento» del listado no muestra el error si la escritura falla.
