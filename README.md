# iesgalileo-reserva-portatiles

Proyecto de 2º DAW (módulo IADW, CL7021-OP2) con la coordinación TIC del IES Galileo: **una aplicación para reservar los carros de portátiles del centro (profesorado) y registrar su préstamo (alumnado)**.

Cada alumno lo desarrolla **de forma individual, con ayuda de IA**, en su propio repositorio (fork o copia del ZIP) y con el profesor como colaborador. Al final se elige la mejor versión para llevarla a producción con la cuenta de correo y la base de usuarios reales del centro.

La IA **no forma parte del producto**: ayuda a construirlo. Lo que se evalúa es el criterio con que se usa.

## El encargo en seis líneas
1. El **profesorado** (solo correos dados de alta) entra con un **código de un solo uso** enviado a su correo de Educacyl.
2. Reserva un **carro completo** o **portátiles sueltos** de un carro, en una franja horaria (hasta un mes vista).
3. La **coordinadora TIC** registra **préstamos** de portátiles al alumnado, con fechas y estado al devolverlos.
4. El inventario es una **base de datos viva**: carros y portátiles se añaden, quitan o pasan a mantenimiento sin tocar código.
5. Hay reglas de uso: aviso y bloqueo por reservar siempre el mismo hueco, cancelación hasta 1 hora antes, penalización por cancelar o no presentarse.
6. La aplicación envía **correos**: confirmación al reservar y recordatorio 24 h antes.

## Qué problema resuelve y para quién (resumen en cinco líneas)

1. El IES Galileo gestiona hoy tres carros (55 portátiles) mediante un calendario y hojas en papel en Conserjería.
2. Ese sistema no evita reservas solapadas ni controla de forma automática abusos o ausencias repetidas.
3. La aplicación permitirá al profesorado autorizado reservar carros completos o portátiles sueltos en franjas concretas.
4. La coordinadora TIC podrá gestionar el inventario vivo y registrar préstamos de equipos al alumnado.
5. Conserjería y docentes confirmarán recogidas y devoluciones por QR, con avisos y recordatorios automáticos por correo.

## Arranque local (emuladores de Firebase)

Requisitos previos en local: **Node.js 20+**, **Java 21+** (requisito de `firebase-tools` para los emuladores de Firestore/Auth) **Firebase CLI** (`npm install -g firebase-tools`) y **Docker** (para Mailpit; en Windows necesita WSL 2).

La primera vez, instala las dependencias de `functions/` y `frontend/`:

```bash
npm run setup
```

Arranca el correo local (Mailpit, bandeja en `http://127.0.0.1:8025`):

```bash
npm run mail
```

Sin Docker sirve igual el [ejecutable de Mailpit](https://github.com/axllent/mailpit/releases) en sus puertos por defecto.

Comando único para compilar y arrancar todos los emuladores (`auth`, `functions`, `firestore`, `hosting` y `ui`) sin proyecto real ni despliegue:

```bash
npm start
```

Con los emuladores encendidos, en **otra terminal**, carga el inventario, los usuarios sintéticos y las franjas horarias:

```bash
npm run seed
```

La carga solo crea lo que no existe. Los datos se pierden al apagar los emuladores.

- Aplicación: `http://127.0.0.1:5000`. Escribe `coordinadora@ejemplo.invalid` y copia el código de la bandeja de Mailpit.
- Interfaz de emuladores (Emulator UI): `http://127.0.0.1:4000`

Fuera del emulador son obligatorias las variables de `functions/.env.example`.

## Pruebas

```bash
npm test
```

Ejecuta las pruebas unitarias, las de repositorio, acceso, reservas y reglas contra el emulador, y los recorridos completos de acceso y de confirmación por correo (necesitan Mailpit encendido), de reservas y de préstamos. Apaga antes los emuladores: usan los mismos puertos.

## Estado del desarrollo

| Pieza | Estado |
| --- | --- |
| 1 · Inventario y administración | Hecha |
| 2 · Acceso por código y roles | Hecha (falta comprobarla con Mailpit) |
| 3 · Reservas y disponibilidad | Hecha (incluye la cancelación hasta 1 hora antes) |
| 4 · Préstamos | Hecha (sin recorrido en navegador) |
| 5 · Reglas de uso y correos | Nivel mínimo hecho (regla del mes, aviso de la 4.ª semana y correo de confirmación; falta comprobar el correo con Mailpit) |

## Contenido
- [`PLAN.md`](PLAN.md): el **acuerdo con la coordinadora TIC**. Es el encargo vigente.
- [`guia/`](guia/README.md): guía de trabajo del alumnado, por fases y en correspondencia con los RA, con la [rúbrica](guia/rubrica.md) y la presentación de lanzamiento en [PPTX](guia/presentacion/reserva-portatiles_guia_de_trabajo.pptx) y [PDF](guia/presentacion/reserva-portatiles_guia_de_trabajo.pdf).
- [`docs/encargo/transcripcion.md`](docs/encargo/transcripcion.md): la petición original, sin corregir.
- [`docs/correo_reserva.md`](docs/correo_reserva.md): el texto del correo que recibe el profesor tras reservar.
- [`data/inventario_inicial.csv`](data/inventario_inicial.csv): los 55 portátiles del centro en tres carros.
- [`datos-sinteticos/`](datos-sinteticos): usuarios ficticios para probar.
- [`plantillas/diario.md`](plantillas/diario.md): plantilla del diario de prompts y decisiones.

## Tecnología
**Firebase es obligatorio** (Firestore, Authentication, Cloud Functions y Hosting) para que la mejor versión pueda llegar a producción sin migrar. Se desarrolla en local con la **Firebase Emulator Suite** y no hace falta cuenta de pago. El resto (lenguaje de las funciones, framework de la interfaz) lo decide cada alumno.

## Pendiente
- Datos que faltan del inventario (números de serie y EDUCA de algunos portátiles).
- La cuenta `reservasportatiles@iesgalileo.es`, que crea Jefatura de Estudios. Hasta entonces se trabaja con un servidor de correo local.
- El texto definitivo de las normas de uso: de momento está el de `docs/correo_reserva.md`.

## Datos reales
Los datos personales reales (profesorado, alumnado, teléfonos, correos) **no existen en este repositorio ni deben entrar nunca**. El alumnado trabaja con datos sintéticos. El inventario de equipos del centro sí es real, pero no contiene datos de personas.

## Nota para el profesorado
Este repositorio no incluye `CLAUDE.md`, `AGENTS.md` ni `GEMINI.md` en la raíz **a propósito**: que el alumnado escriba o revise el suyo es parte de la evaluación (Fase 2). Si se añadiera uno, los forks lo heredarían.
