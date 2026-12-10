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

## Inicio rápido

| Quiero… | Comando |
| --- | --- |
| Arrancarlo todo sin instalar nada más que Docker | `docker compose up -d --build` y luego `docker compose exec app npm run seed` |
| Arrancarlo en local (Node 22, Java 21, Firebase CLI) | `npm run setup` una vez, `npm run mail` y `npm start`; en otra terminal, `npm run seed` |
| Ejecutar las 152 pruebas | `npm test` (emuladores apagados y Mailpit encendido) o `docker compose run --rm app npm test` |
| Entrar en la aplicación | `http://127.0.0.1:5000` con `coordinadora@ejemplo.invalid` o `profesor01@ejemplo.invalid`; el código llega a `http://127.0.0.1:8025` |

Todo funciona con los emuladores de Firebase y el proyecto `demo-reserva-portatiles`: nada sale a internet ni toca un proyecto real.

## Qué problema resuelve y para quién (resumen en cinco líneas)

1. El IES Galileo gestiona hoy tres carros (55 portátiles) mediante un calendario y hojas en papel en Conserjería.
2. Ese sistema no evita reservas solapadas ni controla de forma automática abusos o ausencias repetidas.
3. La aplicación permitirá al profesorado autorizado reservar carros completos o portátiles sueltos en franjas concretas.
4. La coordinadora TIC podrá gestionar el inventario vivo y registrar préstamos de equipos al alumnado.
5. Conserjería y docentes confirmarán recogidas y devoluciones por QR, con avisos y recordatorios automáticos por correo.

## Arranque con Docker (sin instalar nada más)

Con Docker basta un comando. Arranca Mailpit y la aplicación con todos los emuladores. Los puertos se publican solo en `127.0.0.1`:

```bash
docker compose up -d --build              # la primera vez tarda unos minutos (descarga Java y los emuladores)
docker compose exec app npm run seed      # carga el inventario, los usuarios y las franjas
docker compose run --rm app npm test      # todas las pruebas, dentro de otro contenedor
docker compose down                       # apagar
```

Las direcciones son las mismas que en local: la web en `http://127.0.0.1:5000`, la Emulator UI en `http://127.0.0.1:4000` y Mailpit en `http://127.0.0.1:8025`. **Los datos de los emuladores se pierden al reiniciar el contenedor** (están en memoria). Mailpit conserva sus correos mientras su contenedor siga encendido. Si ya tienes otro Mailpit en los puertos 1025 u 8025, apágalo antes.

## Arranque local (emuladores de Firebase)

Requisitos previos en local: **Node.js 22+**, **Java 21+** (requisito de `firebase-tools` para los emuladores de Firestore/Auth) **Firebase CLI** (`npm install -g firebase-tools`) y **Docker** (para Mailpit; en Windows necesita WSL 2).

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

Fuera del emulador son obligatorias las variables de `functions/.env.example`. Los nombres de todas las variables están en [`.env.example`](.env.example) y se explican en [`docs/despliegue.md`](docs/despliegue.md).

## Pruebas

```bash
npm test
```

Ejecuta tres bloques encadenados (si uno falla, los siguientes no se ejecutan):

| Bloque | Script | Qué cubre |
| --- | --- | --- |
| Unitarias | `npm run test:unit` | CSV, código de acceso, reglas puras de reserva, préstamo, uso reiterado y correo |
| Emulador de Firestore | `npm run test:emulators` | Servicios de inventario, acceso, reservas, préstamos y correo; `firestore.rules` por rol |
| Extremo a extremo | `npm run test:e2e` | Auth + Functions + Firestore: acceso, reservas, préstamos y confirmación por correo |

Las pruebas de acceso y de confirmación por correo necesitan **Mailpit encendido**. Apaga antes los emuladores: usan los mismos puertos.

Para un resumen legible de la salida (qué bloque falló, si es del entorno o del código), usa la skill `probar-emuladores`, o directamente:

```bash
npm test > npm-test.log 2>&1
node .agents/skills/probar-emuladores/scripts/resumir.mjs npm-test.log
```

## Estado del desarrollo

| Pieza | Estado |
| --- | --- |
| 1 · Inventario y administración | Hecha |
| 2 · Acceso por código y roles | Hecha |
| 3 · Reservas y disponibilidad | Hecha (incluye la cancelación hasta 1 hora antes) |
| 4 · Préstamos al alumnado | Hecha (sin recorrido en navegador) |
| 5 · Reglas de uso y correos | Nivel mínimo hecho: regla del mes, aviso de la 4.ª semana y correo de confirmación. Ampliación pendiente. |
| Fase 4 · Seguridad y Docker | Hecha: revisión en [`docs/seguridad.md`](docs/seguridad.md), plan en [`docs/despliegue.md`](docs/despliegue.md) y `Dockerfile` |
| Cierre | Hallazgos y autoevaluación en [`docs/hallazgos.md`](docs/hallazgos.md) |

Última ejecución completa (2026-12-10, con Mailpit, en local y dentro del contenedor): unitarias 67/67, emulador 75/75 y extremo a extremo 10/10. El detalle de cada pieza está en [`docs/diario.md`](docs/diario.md).

## Decisiones importantes

| Decisión | Por qué | Dónde |
| --- | --- | --- |
| **Toda escritura con reglas de negocio pasa por Cloud Functions** (reservas, préstamos, códigos y correos); el navegador solo escribe el inventario y los usuarios, con reglas estrictas | Las reglas de Firestore no pueden comprobar disponibilidad ni concurrencia. Una transacción en el servidor sí. | `docs/decisiones.md`, `firestore.rules` |
| **La disponibilidad se calcula** a partir de las reservas y del estado de cada portátil, dentro de una transacción con un cerrojo por carro, fecha y franja | Un estado «reservado» guardado en el portátil se desincroniza. Con la transacción, dos reservas simultáneas no pueden quedarse el mismo equipo (probado con 5 peticiones a la vez). | `functions/src/reservas/` |
| **Acceso con código de un solo uso**, sin contraseñas: guardado como HMAC, caduca a los 10 min, 5 intentos y reenvíos limitados | Evita guardar contraseñas y no revela qué correos están dados de alta. | `functions/src/acceso/` |
| **TypeScript en Functions y HTML/JS con Vite** en la interfaz, sin framework | Cinco pantallas sencillas, y es fácil revisar que todo se pinta con `textContent`. | `docs/decisiones.md` |
| **SDD + TDD**: especificación con `Decisión:` en cada punto ambiguo de `PLAN.md` y pruebas antes del código | Los agentes rellenan los huecos a su manera si nadie los fija. Las pruebas escritas antes encontraron varios defectos. | `docs/especificacion.md`, `docs/revision-critica.md` |
| **Datos mínimos y con caducidad** | El teléfono del alumno se borra al devolver. Una purga diaria anonimiza el préstamo a los 30 días y borra los registros de correo y los códigos caducados. | `docs/datos.md`, `functions/src/privacidad/` |
| **Sin IA en el producto** | Las reglas son deterministas y explicables, y ningún dato del alumnado sale a un modelo. | `docs/fase1-decision-riesgos.md` |
| **Docker solo para ejecutar y probar**; la producción va en Firebase | El contenedor demuestra que cualquiera puede arrancarlo. El despliegue real necesita el plan Blaze y lo hace el centro. | `Dockerfile`, `docs/despliegue.md` |

## Mapa del código

| Carpeta | Qué hay |
| --- | --- |
| `functions/src/index.ts` | Las Cloud Functions que llama la interfaz y la purga programada |
| `functions/src/inventario/` | CSV, validadores e importación (solo crea, nunca pisa) |
| `functions/src/acceso/` | Código de un solo uso: reglas puras (`codigo.ts`) y servicio con Firestore |
| `functions/src/reservas/` | Franjas, horario de Madrid, reglas puras y la transacción de reserva y cancelación |
| `functions/src/prestamos/` | Validación del alumno y la transacción de préstamo y devolución |
| `functions/src/correos/` | Correo de confirmación (texto de `docs/correo_reserva.md`, escapado), SMTP y `correos_log` |
| `functions/src/privacidad/` | Purga de datos caducados |
| `functions/tests/` | Unitarias (`*.test.ts`), contra el emulador (`*.emulator.test.ts`, reglas) y de extremo a extremo (`*.e2e.test.ts`) |
| `frontend/src/` | Interfaz: `main.js` (sesión e inventario), `pantallaReservas.js` y `pantallaPrestamos.js` |
| `firestore.rules` | Permisos por rol. Lo que el navegador puede escribir, y con qué campos |

## Cómo se ha trabajado

- **Método:** especificación primero ([`docs/especificacion.md`](docs/especificacion.md)) y pruebas antes del código, con una rama `pieza-N` y una pull request por pieza.
- **Agentes, herramientas y permisos:** [`docs/agentes.md`](docs/agentes.md).
- **Defectos del código generado y cómo se corrigieron:** [`docs/revision-critica.md`](docs/revision-critica.md).
- **Hallazgos, lecciones y autoevaluación:** [`docs/hallazgos.md`](docs/hallazgos.md).
- **Seguridad y despliegue:** [`docs/seguridad.md`](docs/seguridad.md) y [`docs/despliegue.md`](docs/despliegue.md).
- **Skills:** `probar-emuladores` (formato Antigravity, en `.agents/skills/`) y `cargar-inventario` (en `.claude/skills/`).
- **Decisiones técnicas:** [`docs/decisiones.md`](docs/decisiones.md).

## Contenido
- [`PLAN.md`](PLAN.md): el **acuerdo con la coordinadora TIC**. Es el encargo vigente.
- [`guia/`](guia/README.md): guía de trabajo del alumnado, por fases y en correspondencia con los RA, con la [rúbrica](guia/rubrica.md) y la presentación de lanzamiento en [PPTX](guia/presentacion/reserva-portatiles_guia_de_trabajo.pptx) y [PDF](guia/presentacion/reserva-portatiles_guia_de_trabajo.pdf).
- [`docs/encargo/transcripcion.md`](docs/encargo/transcripcion.md): la petición original, sin corregir.
- [`docs/correo_reserva.md`](docs/correo_reserva.md): el texto del correo que recibe el profesor tras reservar.
- [`data/inventario_inicial.csv`](data/inventario_inicial.csv): los 55 portátiles del centro en tres carros.
- [`datos-sinteticos/`](datos-sinteticos): usuarios y alumnos ficticios para probar (`@ejemplo.invalid`, teléfonos `600 000 0XX`).
- [`data/franjas.json`](data/franjas.json): el horario de franjas que carga `npm run seed`.
- [`docs/`](docs): especificación, decisiones, diario, revisión crítica, agentes, seguridad y despliegue.
- [`Dockerfile`](Dockerfile) y [`docker-compose.yml`](docker-compose.yml): la aplicación con los emuladores y Mailpit en contenedores.
- [`CLAUDE.md`](CLAUDE.md) y [`GEMINI.md`](GEMINI.md): contexto y reglas para los agentes.
- [`.agents/skills/`](.agents/skills) y [`.claude/skills/`](.claude/skills): skills del proyecto.
- [`plantillas/diario.md`](plantillas/diario.md): plantilla del diario de prompts y decisiones.

## Tecnología
**Firebase es obligatorio** (Firestore, Authentication, Cloud Functions y Hosting) para que la mejor versión pueda llegar a producción sin migrar. Se desarrolla en local con la **Firebase Emulator Suite** y no hace falta cuenta de pago. El resto (lenguaje de las funciones, framework de la interfaz) lo decide cada alumno.

## Pendiente
- Datos que faltan del inventario (números de serie y EDUCA de algunos portátiles).
- La cuenta `reservasportatiles@iesgalileo.es`, que crea Jefatura de Estudios. Hasta entonces se trabaja con un servidor de correo local.
- El texto definitivo de las normas de uso: de momento está el de `docs/correo_reserva.md`.
- Del desarrollo:
  - Antes de desplegar: declarar los secretos y la región de las funciones, y escribir el script de carga real ([`docs/despliegue.md`](docs/despliegue.md)).
  - Recorrer en el navegador las pantallas de préstamos y del aviso de la 4.ª semana.
  - La ampliación de la Pieza 5: bloqueo en la 5.ª semana, penalización, QR y recordatorio de 24 h.
  - Lista completa en [`docs/revision-critica.md`](docs/revision-critica.md#pendiente-no-corregido).

## Datos reales
Los datos personales reales (profesorado, alumnado, teléfonos, correos) **no existen en este repositorio ni deben entrar nunca**. El alumnado trabaja con datos sintéticos. El inventario de equipos del centro sí es real, pero no contiene datos de personas.

## Nota para el profesorado
El repositorio de partida no incluía `CLAUDE.md`, `AGENTS.md` ni `GEMINI.md` **a propósito**: escribirlos era parte de la evaluación (Fase 2). Los de esta copia los escribió el alumno: `GEMINI.md` en la Fase 2 y `CLAUDE.md` al pasar a Claude Code (ver `docs/agentes.md`).
