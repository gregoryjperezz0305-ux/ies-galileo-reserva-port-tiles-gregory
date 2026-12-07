# Guía de trabajo: reserva y préstamo de portátiles con IA

Módulo **CL7021-OP2 · IADW** · 2º DAW · IES Galileo

Esta guía te lleva paso a paso por el proyecto de **reserva y préstamo de portátiles**. Es un encargo real de la coordinación TIC: el centro tiene tres carros con 55 portátiles y hoy la reserva se apoya en un calendario y en la hoja de préstamo en papel de Conserjería, lo que no evita solapes, no avisa de abusos y deja poca constancia de quién tiene qué. Tu versión tiene que resolverlo.

Lo vas a construir **tú solo, con ayuda de la IA**. La IA escribe mucho código, pero el criterio es tuyo: qué se construye, qué reglas se aplican, qué se acepta y qué se rechaza. Eso es lo que se evalúa.

> **PENDIENTE** aparece donde falta información que debe aportar el centro (datos del inventario, texto definitivo de normas). Cuando llegue, se actualizará la guía.

## El encargo en seis líneas

1. El profesor **entra con un código de un solo uso** enviado a su correo de Educacyl; solo pueden entrar los correos dados de alta.
2. **Reserva** un carro completo o portátiles sueltos, en una franja horaria y con un mes de antelación como máximo.
3. La aplicación aplica las **reglas de uso**: aviso y bloqueo por repetir hueco semanas seguidas, cancelación hasta 1 hora antes, penalización por cancelar o no presentarse.
4. La **coordinadora TIC** gestiona el inventario (carros, portátiles, mantenimiento) y los **préstamos** al alumnado, con fechas y estado al devolver.
5. El profesor **recoge y devuelve** los equipos en Conserjería y lo confirma con un QR; si no recoge a tiempo, la reserva se libera.
6. Se envían **correos**: confirmación al reservar y recordatorio 24 h antes con las normas.

El acuerdo completo, con todas las reglas, está en [`PLAN.md`](../PLAN.md). La petición original, sin corregir, en [`docs/encargo/transcripcion.md`](../docs/encargo/transcripcion.md).

## Reglas del juego

- **Es individual.** Cada persona hace su propia versión, en su propio repositorio.
- **Usar IA no solo se permite: se exige.** Se evalúa cómo la usas: tus prompts, el contexto que le das, lo que revisas y lo que corriges.
- **Nunca datos personales reales.** Ni de profesorado ni de alumnado (en los préstamos hay nombre, curso y teléfono de menores). Trabajas con los datos sintéticos de `datos-sinteticos/` o con otros inventados por ti. Nada real entra en el repositorio ni en una conversación con una IA.
- **La aplicación no usa IA.** La IA te ayuda a *construir* la aplicación; la aplicación no envía datos de nadie a ningún modelo.
- **Firebase es obligatorio** (Firestore, Authentication, Cloud Functions, Hosting). Trabajas con los **emuladores locales**: no necesitas tarjeta ni cuenta de pago. El resto de la tecnología la eliges tú.
- **Copiar** (entregar como tuyo el trabajo de otra persona, o dejar que copien el tuyo) deja esa entrega en 0.
- **Fuera de alcance:** conectar con Google Workspace o Educacyl para leer grupos, integrar con el calendario del centro, aplicación móvil nativa y el despliegue real en Firebase (lo hará el profesor con la mejor versión).
- **Sin fechas aquí.** Cada entrega tiene su límite en la tarea de Teams correspondiente.

## Nivel mínimo y ampliación

El proyecto es largo y la Pieza 5 es la más compleja. Para que no se coma todo el tiempo:

- **Nivel mínimo (aprobado):** piezas 1 a 4 funcionando de extremo a extremo; de la Pieza 5, la **regla del mes, el aviso de las 4 semanas y el correo de confirmación**; todo con pruebas automáticas.
- **Ampliación:** check-in por QR con liberación automática, penalización por cancelaciones, bloqueo de la 5.ª semana, recordatorio programado 24 h antes y estado de devolución con incidencias.

La rúbrica premia el nivel mínimo bien hecho y comprobado antes que una ampliación a medias.

## Fases y resultados de aprendizaje

| Fase | Qué haces | RA |
| --- | --- | :---: |
| [0. Punto de partida](00-punto-de-partida.md) | Entiendes el encargo y dejas listo el repositorio, el agente y los emuladores | condición |
| [1. Decisión y riesgos](01-decision-y-riesgos.md) | Decides qué hace la IA y qué no, con los datos y los riesgos a la vista | RA1 |
| [2. Especificación, contexto y prompts](02-especificacion-contexto-prompts.md) | Escribes qué construir y cómo hablar con la IA | RA2 y RA3 (b, g) |
| [3. Desarrollo con agentes](03-desarrollo-con-agentes.md) | Construyes las cinco piezas y revisas lo que genera la IA | RA3 |
| [4. Calidad, seguridad y despliegue](04-calidad-seguridad-despliegue.md) | Dejas la aplicación segura y lista para desplegar | RA4 (c, f, g) |
| [Cierre](05-cierre.md) | Documentas lo que has aprendido y limpias el repositorio | todos |

La [rúbrica](rubrica.md) detalla cómo se puntúa cada fase.

## Cómo está organizada cada fase

1. **Objetivo y criterios** de evaluación que trabajas.
2. **Fichas de conceptos**: lo que necesitas saber *antes*, breves, con ejemplo y comparación «flojo / mejor».
3. **Tareas**, en orden.
4. **Entregables**: lo que tiene que existir en tu repositorio al terminar.
5. **Criterios de la rúbrica** de la fase.

## Tu repositorio

Puedes **hacer un fork** de `iesgalileo-reserva-portatiles` o **crear uno propio** a partir del ZIP de descarga. En los dos casos:

- Añade a tu profesor como **colaborador** (usuario de GitHub: `alexcatesp`) para que pueda ver ramas, commits y *pull requests*.
- Mantén esta estructura mínima:

```
tu-repo/
├── README.md                  ← qué es tu proyecto y cómo se arranca (un comando)
├── AGENTS.md / CLAUDE.md / GEMINI.md   ← el que uses, escrito o revisado por ti
├── docs/
│   ├── diario.md              ← tu diario de prompts y decisiones (plantilla en plantillas/)
│   ├── especificacion.md
│   ├── decisiones.md
│   └── ...
├── datos-sinteticos/          ← solo datos inventados
├── functions/                 ← Cloud Functions
├── (tu interfaz)/             ← el framework que elijas
├── firebase.json
└── Dockerfile
```

- **Tu flujo de Git lo decides tú** (ramas por fase, por pieza, solo `main`…), pero el historial tiene que ser comprensible: commits pequeños y con mensajes que digan qué cambia y por qué.

## Evaluación en dos líneas

Cada fase se puntúa de 0 a 10: **50 % producto** (lo que entregas) y **50 % evidencia individual** (tus commits y *pull requests* y tu diario de prompts y decisiones). Para aprobar el módulo hay que superar cada RA con un 5 o más. Detalle en la [rúbrica](rubrica.md).

## Qué pasa después: la mejor versión a producción

Cuando todos hayáis entregado, el profesorado revisa los proyectos y **elige el que mejor esté** para llevarlo a producción en el centro, con la cuenta de correo real y la base de datos real de profesorado. Los criterios, por este orden:

1. Cumple el nivel mínimo y las pruebas pasan en un entorno limpio.
2. Seguridad: reglas de Firestore que aíslan los datos por rol, sin secretos en el repositorio.
3. Corrección de las reglas de uso (solapes, 1 mes, aviso y bloqueo, cancelación).
4. Facilidad de uso para quien reserva y para la coordinadora TIC.
5. Mantenibilidad: código y documentación que otra persona pueda continuar.

**La puesta en producción la hace el profesorado**: nadie del alumnado ve ni maneja datos reales ni credenciales del centro. Ser el elegido no cambia tu nota, que depende solo de la rúbrica.

## Material de apoyo

- [`PLAN.md`](../PLAN.md): el acuerdo con la coordinadora TIC.
- [`docs/encargo/transcripcion.md`](../docs/encargo/transcripcion.md) y [`docs/correo_reserva.md`](../docs/correo_reserva.md).
- [`data/inventario_inicial.csv`](../data/inventario_inicial.csv) y [`datos-sinteticos/`](../datos-sinteticos).
- [`plantillas/diario.md`](../plantillas/diario.md): plantilla del diario.
- [Presentación de lanzamiento](presentacion/).
