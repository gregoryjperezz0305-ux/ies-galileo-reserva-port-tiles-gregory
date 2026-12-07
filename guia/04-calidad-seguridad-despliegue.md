# Fase 4 · Calidad, seguridad y despliegue

**RA4** · Criterios **c, f, g** *(los demás criterios del RA4, que tratan de integrar un servicio de IA, se evalúan con el proyecto del chatbot)*

## Objetivo

Dejar la aplicación **segura, robusta y lista para desplegar**. Cuando termines, tu aplicación tiene que poder **arrancar en un contenedor** con los emuladores sin cambiar el código, y tu plan de despliegue tiene que decir cómo pasaría a un proyecto real de Firebase. El despliegue real de la mejor versión lo hará el profesorado, con la cuenta de correo y la base de usuarios reales.

## Fichas de conceptos

### Secretos y variables de entorno

**Qué es.** Un **secreto** es cualquier valor que no debe ser público: contraseñas, claves de API, tokens, credenciales de correo. No se escriben en el código ni se suben a Git. Se guardan en **variables de entorno** o en un gestor de secretos.

**Para qué te sirve aquí.** Aunque no uses servicios de IA, sí hay secretos: las credenciales del correo que envía los códigos y la clave con la que firmas los códigos de un solo uso. Si una clave llega a un repositorio, **hay que revocarla y cambiarla**, aunque la borres después: queda en el historial.

**Ejemplo.** `SMTP_PASSWORD` en un fichero `.env` que está en `.gitignore`, y un `.env.example` con nombres pero sin valores.

**Flojo / mejor.**
> Flojo: la contraseña del correo escrita en `functions/index.ts`.
> Mejor: leerla de una variable de entorno, con un error claro si falta.

### Reglas de seguridad de Firestore

**Qué es.** Un fichero de reglas que decide **quién puede leer y escribir cada documento**. La interfaz web habla directamente con Firestore, así que **si las reglas están abiertas, cualquiera puede leer o modificar los datos**, tengas la interfaz que tengas.

**Para qué te sirve aquí.** Son tu control de acceso por roles. Un profesor solo lee y cancela sus reservas; solo la coordinadora escribe préstamos y datos de alumnos; las reglas de uso (penalizaciones, códigos de acceso) solo las escriben las funciones, nunca el navegador.

**Ejemplo.** Una prueba con el emulador que intenta, como `profesor01`, leer el préstamo de un alumno y comprueba que se deniega.

**Flojo / mejor.**
> Flojo: `allow read, write: if request.auth != null;` (cualquier usuario con sesión lo ve todo).
> Mejor: reglas por colección y por rol, con una prueba de acceso permitido y otra denegada para cada una.

### Privacidad en producción

**Qué es.** Cumplir en el sistema lo que dijiste en la Fase 1: acceso solo para quien debe, datos mínimos, conservación limitada y **sin datos personales en los registros** (*logs*).

**Para qué te sirve aquí.** Los préstamos llevan nombre y teléfono de menores. Hace falta control de acceso por roles y no escribir esos datos en un registro de errores ni en un correo.

**Ejemplo.** Un fallo al enviar el recordatorio no debe volcar en el *log* el cuerpo del correo ni el teléfono de nadie.

### Errores, tiempos de espera y respuestas no válidas

**Qué es.** Lo que el sistema hace cuando algo sale mal: un correo que no sale, un código caducado, un portátil que se pone en mantenimiento justo cuando alguien lo reserva. Un sistema robusto **falla con claridad**: mensaje útil para el usuario, detalle para el desarrollador, y nunca un dato perdido.

**Para qué te sirve aquí.** Si el correo de confirmación falla, la reserva **no debe perderse**: queda guardada y se reintenta o se avisa. Y un contador (cancelaciones, semanas seguidas) no debe quedar a medias.

**Ejemplo.** «No se pudo enviar la confirmación; tu reserva está guardada» frente a un error genérico o una reserva duplicada.

### Contenedor y despliegue

**Qué es.** Un **contenedor** empaqueta tu aplicación con todo lo que necesita para ejecutarse. Se define con un `Dockerfile`. El mismo contenedor funciona en tu portátil y en un servidor.

**Para qué te sirve aquí.** Tu contenedor arranca la aplicación **con los emuladores de Firebase**: es la prueba de que cualquiera la puede ejecutar sin instalar nada más. El despliegue real no es en contenedor sino en Firebase.

**Lo que tienes que tener en cuenta para el despliegue real.**
- Las **Cloud Functions** exigen un proyecto con **plan de facturación** (Blaze). **Lo gestiona el profesorado**; tú no necesitas tarjeta ni cuenta. Comprueba siempre la documentación oficial vigente, porque las condiciones cambian.
- Los proyectos nuevos de Firebase **ya no incluyen un sitio de Hosting por defecto**: hay que crearlo antes de desplegar, o el despliegue falla con «404 Site Not Found». Tu plan de despliegue lo debe contemplar.
- La configuración entra por **variables de entorno**. Las credenciales del correo real **no pasan por tu repositorio**.
- Las tareas programadas (recordatorio de 24 h, liberación a los 15 minutos) necesitan funciones programadas y su propia zona horaria (Europe/Madrid).
- Lo que guardan los emuladores **se pierde al pararlos**; en producción, Firestore es persistente.

**Flojo / mejor.**
> Flojo: «Haz un Dockerfile» y subirlo sin probarlo.
> Mejor: construir la imagen, arrancarla, ejecutar las pruebas dentro del contenedor y comprobar qué datos se pierden al reiniciarla.

## Tareas

1. **Revisión de seguridad.** Pasa esta lista por tu proyecto y anota qué encontraste y qué corregiste:
   - Secretos en el código o en el historial de Git.
   - Entradas sin validar (correo, observaciones, datos del alumno: longitud, tipo, caracteres).
   - **Reglas de Firestore:** ¿puede un profesor leer los préstamos? ¿Puede un usuario no autorizado leer algo? ¿Puede el navegador escribir un contador de penalizaciones?
   - **Login por código:** caducidad, intentos limitados, respuesta idéntica para correos no autorizados.
   - Texto de usuario sin escapar en pantalla y en correos.
   - Datos personales en *logs* o en mensajes de error.
   - Dependencias: ¿las conoces, existen, están al día?
2. **Gestión de errores.** Revisa los puntos donde puede fallar (correo, código caducado, solape simultáneo, portátil en mantenimiento) y asegúrate de que fallan con claridad. Añade pruebas.
3. **Contenedor.** Escribe o revisa tu `Dockerfile`, **constrúyelo, ejecútalo en local y comprueba que las pruebas pasan dentro**.
4. **Plan de despliegue.** Documenta en `docs/despliegue.md`: variables de entorno que necesita (nombres, no valores), cómo se crea el proyecto y el sitio de Hosting, cómo se despliegan reglas, funciones y hosting, cómo se configura el remitente real, y qué hay que hacer para cargar el inventario y los usuarios autorizados.
5. **Privacidad.** Contrasta tu aplicación con el inventario de la Fase 1: ¿se recoge algo que habías eliminado? ¿Se conserva más de lo previsto?
6. **Diario.** Entradas con las decisiones y los defectos encontrados.

## Entregables

- `Dockerfile` que construye y arranca la aplicación con los emuladores.
- `.env.example` y `.gitignore` revisados.
- `firestore.rules` y sus pruebas.
- `docs/seguridad.md` con la revisión y las correcciones.
- `docs/despliegue.md`.
- Pruebas que cubren los errores principales.
- `docs/diario.md` actualizado.

## Criterios de la rúbrica de esta fase

- Secretos fuera del repositorio y del historial.
- Errores tratados con claridad, sin perder datos.
- Reglas de seguridad y privacidad coherentes con lo que se dijo en la Fase 1.
- Contenedor que funciona y plan de despliegue realista (Blaze, Hosting y variables incluidos).
- Evidencia individual: commits y diario de la fase.
