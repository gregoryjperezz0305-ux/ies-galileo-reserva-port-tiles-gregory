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
