# Revisión de seguridad · Fase 4

Revisión hecha sobre la rama `fase-4` (diciembre de 2026) siguiendo `guia/04-calidad-seguridad-despliegue.md`.
Cada punto dice **qué se comprobó, cómo, qué se encontró y qué prueba lo cubre**. Solo se anota lo que se
ejecutó de verdad en esta sesión.

## Resumen

| # | Punto de la lista | Resultado | Corrección | Prueba |
| --- | --- | --- | --- | --- |
| 1 | Secretos en el historial | Limpio | — | Búsqueda en todos los commits (54 al empezar, 64 al terminar) |
| 2 | Datos personales en el repositorio | 1 teléfono no sintético | Cambiado a `600 000 042` (`32ea90a`) | — |
| 3 | Dependencias | 8 avisos de producción en Functions, 11 en la web | Firebase y herramientas de prueba al día; Node 22 (`54ff543`) | `npm audit`: 0 avisos |
| 4 | Reglas por rol: el profesor no lee préstamos | Ya correcto | — | `firestore.rules.test.ts` (préstamos) |
| 5 | Reglas: el navegador no escribe penalizaciones | **Fallo**: la coordinadora podía escribir `bloqueadoHasta` | Regla `sinTocarBloqueo()` (`878221d`) | 1 prueba nueva |
| 6 | Validación de entradas en reglas | **Fallo**: campos libres sin lista ni límite, traza (RNF3) sin exigir | `hasOnly`, límites, formato de correo y `trazado()` (`878221d`) | 2 pruebas nuevas |
| 7 | Validación de entradas en Functions | Ya correcto | — | Pruebas de las piezas 2 a 5 |
| 8 | Login con caducidad e intentos | Código correcto; **la sesión no caducaba** en ordenadores compartidos | Persistencia de sesión (`765f658`) | Código: existentes. Sesión: comprobación manual |
| 9 | Escapado en pantalla y en correos | Ya correcto | — | `uso.reglas.test.ts` (escapado), mutación de la Pieza 5 |
| 10 | Datos personales en logs | Ya correcto | — | Revisión de los 6 `console.*` |
| 11 | Minimización (Fase 1) | **Fallo**: correo en claro en `otp_codigos` | Campo eliminado (`8c3aa95`) | 1 prueba nueva |
| 12 | Conservación (Fase 1) | **Fallo**: nada se borraba nunca | Purga diaria (`7820aba`, `9672e11`) | 4 pruebas nuevas |

Las pruebas nuevas se escribieron **antes** que el código y se vio cómo fallaban: 3 de reglas, 1 de
minimización y la de purga, que falló porque el módulo no existía. El commit de cada prueba va antes que el de
su corrección.

## 1. Secretos en el historial

- **Cómo:** `git log -p --all` de todos los commits (54 al empezar la fase; repetido con 64 al terminarla), buscando claves de Google (`AIza…`), claves privadas
  (`BEGIN … PRIVATE KEY`), tokens de GitHub (`ghp_`) y de API (`sk-`), y asignaciones con valor a `SMTP_PASS`,
  `OTP_SECRET` o `PASSWORD`. También se listaron todos los ficheros con nombre sensible que hayan existido.
- **Resultado:** ningún secreto. El único fichero sensible en el historial es `functions/.env.example`, sin
  valores. `.gitignore` excluye `.env` y `.env.*` (salvo `.env.example`); se comprobó con `git check-ignore`.
- **Configuración web de Firebase:** la `apiKey` de una app web no es un secreto (va en el JavaScript que se
  descarga). En el repositorio solo está la del proyecto `demo-`; la real entra por `VITE_FIREBASE_*` al compilar.
- **Imagen Docker:** `.dockerignore` deja fuera `.git`, `.env*` y los datos locales de los emuladores.

## 2. Datos personales en el repositorio

- `functions/tests/prestamos.emulator.test.ts` usaba el teléfono `699 999 999`, fuera del rango sintético
  `600 000 0XX` que exige `CLAUDE.md`. Se cambió por `600 000 042`. El valor sigue en el historial (commit
  `9e6fcfd`). No se reescribe el historial: es un número inventado, no de una persona, y reescribir una rama ya
  publicada rompería las copias de los demás. El fallo queda anotado.
- Los correos del repositorio son `@ejemplo.invalid`, salvo el remitente institucional del centro en la
  documentación (`reservasportatiles@iesgalileo.es`), que no es un dato personal.

## 3. Dependencias

| Paquete | Antes | Después |
| --- | --- | --- |
| `firebase-admin` | 12.7.0 | 14.6.0 (exige Node 22) |
| `firebase-functions` | 6.6.0 | 7.4.0 |
| `firebase` (web y pruebas) | 10.14.1 | 13.5.0 |
| `@firebase/rules-unit-testing` | 3.0.4 | 6.0.0 |
| `vitest` | 2.1.9 | 5.1.2 (más `vite` 8 como peer) |
| Runtime de Functions | Node 20 (sin soporte) | Node 22 |

`npm audit` antes: 8 moderados en producción en `functions/` (uuid a través de firebase-admin) y 11 en
`frontend/` (5 altos: grpc-js, undici). Además había avisos críticos solo en desarrollo (vitest, tinypool).
Después: **0 avisos en los dos paquetes, contando también las dependencias de desarrollo.** Las 144 pruebas
siguieron en verde tras cada salto. Queda un aviso `EBADENGINE`: `@firebase/ai` pide Node 24, pero la
aplicación no usa esa parte del SDK.

## 4 y 5. Reglas de Firestore por rol

Ya estaba bien:

- El profesor no lee préstamos ni incidencias.
- Nadie escribe `reservas`, `prestamos` ni `cerrojos` desde el navegador.
- Nadie lee ni escribe `otp_codigos` ni `correos_log`.
- El estado `prestado` solo lo cambian las Functions.
- Una cuenta desactivada, o con un rol distinto del de su token, pierde el acceso.

**Defecto encontrado:** `validUsuario` aceptaba cualquier campo. La coordinadora (y el admin) podían poner o
quitar `bloqueadoHasta`, que es la penalización por cancelaciones. Bastaba con esto en la consola del navegador:
`updateDoc(doc(db,"usuarios","prof-01"),{bloqueadoHasta:null})`. Ahora la regla `sinTocarBloqueo()` exige que el
valor final sea igual al que había. Solo las Functions, con permisos de administrador, pueden cambiarlo.
La prueba cubre poner, quitar y crear con bloqueo, que se rechazan, y editar el resto de la ficha de alguien
bloqueado, que se permite.

## 6. Validación de entradas en las reglas

Antes, `carros`, `portatiles` y `usuarios` admitían campos inventados (por ejemplo `esAdmin: true`) y textos sin
límite en `numeroSerie`, `numeroEduca` y en el nombre y el correo del usuario. Además, la traza `updatedBy`/
`updatedAt` (RNF3) la ponía la interfaz, pero las reglas no la exigían, y cualquiera podía firmar con el `uid`
de otra persona o con una hora inventada.

Ahora:

- **Lista cerrada de campos** (`hasOnly`) en las tres colecciones.
- `numeroSerie` y `numeroEduca` son textos de 80 caracteres como mucho. El nombre de usuario tiene un máximo de 100.
- El correo va en minúsculas, con formato válido y 254 caracteres como mucho.
- `orden` es un número.
- `trazado()`: `updatedBy == request.auth.uid` y `updatedAt == request.time`, que es la hora del servidor.

Antes del cambio se comprobó que todas las escrituras de `frontend/src/main.js` ya enviaban esos campos y nada
fuera de la lista. Las pruebas de reglas que ya existían se adaptaron para enviar la traza: así cada una falla
por lo que dice comprobar y no por falta de traza.

## 7. Validación de entradas en Functions

Ya estaba bien, con pruebas de las piezas anteriores:

- El correo del login se normaliza, tiene un máximo de 254 caracteres y no admite saltos de línea (sin inyección
  de cabeceras).
- Los identificadores tienen tipo y longitud acotados (`comun/errores.ts`).
- Las observaciones de la reserva tienen un máximo de 300 caracteres.
- El alumno del préstamo: nombre hasta 100, curso hasta 30, grupo hasta 10 y teléfono español normalizado.
- Las fechas son válidas y siguen un orden.

Los mensajes de error nunca repiten el dato recibido.

## 8. Login: caducidad e intentos

- **Código de un solo uso** (`acceso/codigo.ts`):
  - Caduca a los 10 minutos y permite 5 intentos; después no vale ni el correcto.
  - Entre reenvíos hay que esperar 60 s, con un máximo de 5 envíos por hora.
  - Se guarda como HMAC. El documento se identifica con el HMAC del correo.
  - Si el correo no está autorizado, la respuesta es la misma (no revela quién está dado de alta).

  Todo esto tiene pruebas desde la Pieza 2, incluidas las de concurrencia.
- **Defecto encontrado:** la sesión de Firebase Auth se guardaba en el navegador (`localStorage`) sin caducar. En
  un ordenador compartido, quien llegaba después entraba con la cuenta anterior si nadie había pulsado «Salir».
  Ahora se usa `browserSessionPersistence`: la sesión termina al cerrar la pestaña o el navegador.
  **Sin prueba automática:** el proyecto no tiene pruebas en navegador. La comprobación manual es entrar, cerrar
  la pestaña, abrir `http://127.0.0.1:5000` y ver que pide el correo otra vez. Queda pendiente en
  `revision-critica.md`.
- Mientras la sesión está abierta, si la ficha se desactiva o cambia de rol, las reglas deniegan y la interfaz
  cierra la sesión.

## 9. Escapado en pantalla y en correos

- **Pantalla:** `grep` de `innerHTML`, `outerHTML`, `insertAdjacentHTML` y `document.write` en `frontend/`: cero
  resultados. Todo texto se pinta con `textContent`.
- **Correo:** `correos/confirmacion.ts` escapa los cinco caracteres especiales en cada valor del HTML. El asunto
  solo lleva la fecha y la franja, nunca texto del usuario. Pruebas en `uso.reglas.test.ts`. En la Pieza 5 se
  quitó el escapado a propósito y las pruebas fallaron.
- **Correo del código:** el mensaje solo contiene el código y el texto fijo.

## 10. Datos personales en los logs

Hay seis llamadas a `console.*` en `functions/src`:

- Las de error escriben solo un código (`EAUTH`, `ECONNREFUSED`…) o un texto fijo.
- La de la purga escribe solo cuántos documentos ha tocado.
- Las de la semilla escriben el resumen del inventario, que no contiene datos personales.

El registro `correos_log` guarda solo el código del último error. La interfaz tampoco escribe datos en la consola.

## 11 y 12. Privacidad frente al inventario de la Fase 1 (`docs/datos.md`)

| Promesa de la Fase 1 | Antes | Ahora |
| --- | --- | --- |
| Del código OTP solo se guarda el hash | Se guardaba también el **correo en claro** en `otp_codigos` | Eliminado. Nadie lo leía |
| Teléfono del alumno borrado al devolver en óptimas condiciones | Sí (Pieza 4) | Igual |
| Datos del alumno: duración del préstamo + 30 días | **Se guardaban para siempre** | Se borran a los 30 días de la devolución. El préstamo queda anonimizado (`anonimizado: true`) |
| `correos_log`: 30 días | **Para siempre** | Se borran a los 30 días |
| Código OTP: se elimina o expira | Caducaba, pero el documento quedaba | Se borra un día después de caducar |

La purga es la función programada `purgarCaducados`, que se ejecuta cada día a las 03:00 (Europe/Madrid). Es
idempotente, nunca toca un préstamo activo aunque esté vencido y solo usa filtros de un campo, así que no
necesita índices. Los emuladores no ejecutan funciones programadas, porque no hay Pub/Sub. Por eso su lógica está
en `privacidad/purga.ts` y se prueba contra el emulador de Firestore (`privacidad.emulator.test.ts`).

**Pendiente:** las reservas se conservan durante el curso escolar, como dice la Fase 1. La purga de fin de curso
se dejará para cuando exista el cierre de curso.

## Contenedor

- El usuario es `node`, no `root`.
- La versión de `firebase-tools` está fijada y los emuladores vienen descargados en la imagen.
- Dentro, los emuladores escuchan en `0.0.0.0` (`docker/escuchar-en-todas.cjs` cambia `firebase.json` solo en
  la imagen). Compose publica los puertos únicamente en `127.0.0.1`: nada queda expuesto a la red del aula.
- No hay secretos en la imagen ni en `docker-compose.yml`. En el emulador, el secreto del código es fijo por
  diseño y el SMTP es Mailpit.

## Cómo repetir la revisión

```bash
npm test                                   # 152 pruebas, con Mailpit encendido y los emuladores apagados
docker compose run --rm app npm test       # las mismas dentro del contenedor
npm --prefix functions audit && npm --prefix frontend audit
git log -p --all | grep -nE "AIza[0-9A-Za-z_-]{20,}|PRIVATE KEY|ghp_[0-9A-Za-z]{20,}|(SMTP_PASS|OTP_SECRET)=[^[:space:]]"
grep -rnE "innerHTML|outerHTML|insertAdjacentHTML" frontend/src
```
