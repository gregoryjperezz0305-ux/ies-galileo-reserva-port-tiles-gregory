# Fase 1 · Decisión y riesgos

Análisis previo al desarrollo del proyecto **Reserva y préstamo de portátiles del IES Galileo** (`PLAN.md`), conforme a [`guia/01-decision-y-riesgos.md`](../guia/01-decision-y-riesgos.md). El inventario completo y el plan de datos sintéticos se detallan en [`docs/datos.md`](datos.md).

---

## 1. Base legal y minimización (Tarea 2)

El tratamiento de datos afecta a dos colectivos distintos: profesorado/coordinación TIC y alumnado (menores de edad en los préstamos).

- **Profesorado y coordinadora TIC (acceso OTP, reservas, cancelaciones, check-in e historial de uso):** la base legal probable conforme al **art. 6.1.e del RGPD** es el *cumplimiento de una misión realizada en interés público o en el ejercicio de poderes públicos* atribuida al centro educativo para organizar recursos docentes comunes, complementada en su caso por la gestión de la relación laboral/funcionarial con el personal del centro *(hipótesis: debe confirmarse con la Dirección del centro y el Delegado de Protección de Datos de la Consejería de Educación)*.
- **Alumnado en préstamos (`nombre`, `curso`, `grupo`, `teléfono`):** se apoya igualmente en la misión educativa de interés público (art. 6.1.e RGPD) vinculada a la cesión temporal de material escolar *(hipótesis a confirmar: si el préstamo permite llevar el portátil fuera del centro o implica responsabilidad económica de las familias, puede requerirse además consentimiento o documento de compromiso firmado por padre/madre/tutor legal para menores de 14 años según art. 7 LOPDGDD)*.
- **Pendiente de confirmar con el centro:** texto informativo breve (art. 13 RGPD) para la pantalla de acceso y para el registro de préstamo, y si el teléfono del alumno corresponde siempre a un progenitor/tutor en ESO.

En coherencia con [`docs/datos.md`](datos.md), se aplica **minimización estricta**: no hay contraseñas, no se recogen DNI ni correos de alumnado/familias, el código OTP solo se almacena como hash de vida corta, los logs excluyen datos personales y el teléfono del préstamo se elimina al registrarse la devolución en «óptimas condiciones».

---

## 2. ¿Qué hace la IA y qué no? (Tarea 3)

La aplicación final **no integra IA** en tiempo de ejecución; la IA se utiliza únicamente como asistente de ingeniería en desarrollo.

| Tarea | ¿Código determinista o IA? | Riesgo | ¿Datos reales implicados? | Decisión y por qué |
| --- | --- | --- | --- | --- |
| Comprobar disponibilidad y evitar solapes | **Código determinista** | Alto (doble reserva por concurrencia) | No (solo reservas con `uid` y equipos) | Debe ejecutarse en una transacción atómica de Firestore; un modelo probabilístico no garantiza exactitud. |
| Reglas de 1 mes vista, 4.ª/5.ª semana y cancelación 1 h antes | **Código determinista** | Alto (bloqueos o rechazos injustos) | Sí (historial del profesor por `uid`) | Reglas exactas de fechas y contadores; el mismo caso debe dar siempre idéntico resultado y ser testeable. |
| Penalización automática (5/10 cancelaciones) e incidencias | **Código determinista** (5/10) + **decisión humana** (incidencias) | Alto (sanción injusta a un docente) | Sí (historial de uso del docente) | El contador 5/10 es aritmético; valorar una devolución en mal estado requiere criterio humano (coordinadora TIC). |
| Validación de acceso por OTP y control por roles | **Código determinista** | Muy alto (acceso no autorizado a datos de menores) | Sí (`email` autorizado, `rol`) | Seguridad y RBAC deben basarse en código verificable, hashes con expiración y `firestore.rules`. |
| Redacción y envío de correo de confirmación y recordatorio 24 h | **Código determinista** | Medio (texto incompleto, XSS o envío duplicado) | Sí (`email` del docente) | El texto ya está fijado en `docs/correo_reserva.md`; basta plantilla fija con escape de variables e idempotencia. |
| Sugerir qué carro reservar | **Código determinista** (o descartado) | Bajo (ruido o sesgo hacia un carro) | No | Ordenar carros por portátiles libres o modo (`reserva`/`ambos`) es trivial sin IA y evita latencia y costes. |
| Validar el estado al devolver un portátil | **Decisión humana** + **código determinista** | Medio (equipo dañado disponible) | Sí (si va ligado a préstamo/reserva) | La inspección física es humana; la app solo cambia determinísticamente el estado a `mantenimiento` si se marca «no apto». |
| Diseñar especificación, generar código, tests y datos ficticios | **IA en desarrollo** (con revisión humana) | Medio-Alto (alucinaciones o código inseguro) | **Prohibido** (solo datos sintéticos) | Acelera la construcción y las pruebas, siempre bajo especificación y puertas de calidad automáticas. |

**¿Qué le puedes dar a la IA mientras desarrollas?** Exclusivamente:
1. Documentos funcionales y técnicos del repositorio (`PLAN.md`, `guia/`, `docs/correo_reserva.md`, `docs/especificacion.md`).
2. El inventario físico de equipos (`data/inventario_inicial.csv`), al no contener datos de personas.
3. Datos **sintéticos** (`datos-sinteticos/usuarios.csv`, `datos-sinteticos/alumnos.csv`) y cargas de prueba ficticias.
4. Código fuente, reglas de Firestore, errores técnicos y resultados de pruebas sin PII ni secretos (`.env`).

---

## 3. Anonimizar frente a seudonimizar en este proyecto

- **Seudonimizar** consiste en sustituir los identificadores directos (`email`, nombre completo) por un identificador interno reversible mediante una tabla o colección de correspondencia. En nuestra aplicación, guardar `uid_profesor` en `reservas` o en los registros de error en lugar del correo es **seudonimización**: sigue siendo **dato personal** porque la colección de usuarios/Auth permite identificar exactamente a qué docente corresponde ese `uid`.
- **Anonimizar** implica destruir de forma irreversible cualquier vínculo con la persona física. En este proyecto se aplicará al cierre del curso para generar métricas TIC agregadas (p. ej., «Carro B: 118 reservas en el primer trimestre, 4 incidencias») eliminando `uid_profesor`, `alumno_nombre` y `alumno_telefono`. Un dato verdaderamente anonimizado queda fuera del RGPD.
- **Datos sintéticos:** [`usuarios.csv`](../datos-sinteticos/usuarios.csv) y [`alumnos.csv`](../datos-sinteticos/alumnos.csv) no derivan de personas reales ni están anonimizados ni seudonimizados: son datos ficticios creados desde cero para probar sin riesgo.

---

## 4. Lectura crítica: tres incoherencias entre `transcripcion.md` y `PLAN.md` (Tarea 5)

1. **Cantidad de portátiles por carro (10 vs. 20 vs. 55 reales):** [`transcripcion.md`](encargo/transcripcion.md) afirma inicialmente que cada uno de los tres carros «cuenta con 10 portátiles», pero líneas después menciona «carro completo con sus 20 portátiles» y selección «del 1 al 5». En realidad, [`inventario_inicial.csv`](../data/inventario_inicial.csv) contiene 55 equipos distribuidos de forma desigual (A: 17, B: 15, C: 23).
   - **Propuesta de resolución:** seguir [`PLAN.md`](../PLAN.md) §3 y tratar cada carro como colección dinámica de portátiles en Firestore, de modo que «carro completo» signifique todos los portátiles operativos del carro sin ninguna cifra fija en código.
2. **Carros habilitados para préstamo al alumnado:** `transcripcion.md` indica que «los portátiles que únicamente van a tener la opción de prestado son los del carro A», mientras que `PLAN.md` §3 define un **modo configurable por carro** (`reserva`, `prestamo` o `ambos`) y confirma que el carro A admite ambos.
   - **Propuesta de resolución:** modelar el campo `modo` en cada carro desde el panel de administración (inicializando A en `ambos` y B/C en `reserva`), permitiendo cambiarlo o añadir un cuarto carro sin modificar código.
3. **Regla de reiteración semanal (4.ª aviso vs. 5.ª bloqueo), estado «reservado» y penalización de cancelaciones:** `transcripcion.md` solo pedía un *aviso* en la 4.ª semana y listaba «reservado» como estado del portátil; `PLAN.md` §3 corrige que «reservado» se calcula por franja, pero en §5 añade un *bloqueo* en la 5.ª semana seguida sin precisar si aplica sobre el mismo carro o sobre cualquier carro en esa misma franja, ni cómo afectan semanas no lectivas/festivos. Además, la penalización «5 o más cancelaciones o no presentados en las últimas 10 reservas» no distingue entre cancelar con días de antelación (que libera el recurso) y cancelar en el último margen o no acudir.
   - **Propuesta de resolución:** fijar en `docs/especificacion.md` que «reservado» es siempre calculado por fecha+franja, que la regla de 4/5 semanas mide reservas del docente en idéntico día de semana y franja (si hubo clase lectiva o reservas consecutivas), y proponer a la coordinadora TIC si la penalización debe ponderar solo cancelaciones tardías/no presentados frente a cancelaciones tempranas.

---

## 5. Mapa de la IA en el proyecto (Tarea 6)

Dentro de la **Inteligencia Artificial**, el **aprendizaje automático** agrupa técnicas que aprenden patrones a partir de datos, y dentro de él las **redes neuronales profundas** (aprendizaje profundo) sustentan los **modelos generativos de lenguaje (LLM)** orientados al procesamiento del lenguaje natural. En este proyecto utilizamos exclusivamente un **LLM integrado en un agente de desarrollo** (Antigravity con Gemini) como herramienta de ingeniería para redactar especificaciones, generar código, proponer casos límite y elaborar datos sintéticos. Por el contrario, se ha decidido **no incorporar ninguna rama de IA dentro del producto desplegado** (ni LLM, ni modelos predictivos ni chatbots): las reglas de reserva, control de acceso y préstamos requieren determinismo absoluto, explicabilidad ante el claustro, ausencia de alucinaciones y protección total de los datos del centro.

---

## 6. Riesgos y oportunidades (Tarea 7)

| # | Riesgo | Probabilidad | Impacto | Mitigación |
| --- | --- | --- | --- | --- |
| 1 | **Acceso indebido o fuga de datos de menores** (teléfonos/nombres de préstamos por reglas laxas o volcados en logs) | Media | **Muy alto** | Reglas de Firestore estrictas por rol (`coordinadora_tic`/`admin`), prohibición de PII en logs y eliminación del teléfono al devolver el equipo en buen estado. |
| 2 | **Doble reserva por concurrencia** (dos docentes reservan el mismo carro o portátil a la vez) | **Alta** | Alto | Comprobación y escritura dentro de una única transacción atómica de Firestore (`runTransaction`) + prueba automática de peticiones simultáneas. |
| 3 | **Penalización injusta o reserva perdida** por fallo del envío SMTP, desfase horario (`Europe/Madrid`) o error en el límite 59/61 min | Media | Medio-Alto | Persistir la reserva aunque falle el correo (registrando el fallo para reintento), usar zona horaria explícita y cubrir todos los límites con pruebas unitarias antes de aceptar el código. |
| 4 | **Inyección HTML/XSS o inyección de prompts** mediante el campo libre `observaciones` o nombres maliciosos | Media | Medio | Validar longitud/caracteres, renderizar siempre como texto plano (`textContent`) y escapar variables en correos; en desarrollo, tratar todo dato de usuario como contenido no fiable. |
| 5 | **Código aparentemente funcional generado por IA con fallos ocultos** (reglas de seguridad abiertas o bug en las 4/5 semanas) | **Alta** | Alto | Método SDD/TDD con casos calculados a mano, suite automática en emuladores y revisión crítica humana obligatoria de cada pieza. |

**Oportunidad principal de la automatización:** sustituir el calendario manual y la hoja de papel en Conserjería por disponibilidad en tiempo real con **liberación automática a los 15 minutos** y trazabilidad de mantenimiento («no apto») evita solapes entre clases, reduce los portátiles ociosos tras ausencias y ofrece a la coordinadora TIC un control fiable del parque de 55 equipos sin carga administrativa extra.
