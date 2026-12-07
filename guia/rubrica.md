# Rúbrica

## Cómo se calcula la nota

Cada fase se puntúa de **0 a 10** y combina dos partes con el mismo peso:

| Parte | Peso | Qué mide |
| --- | :---: | --- |
| **Producto** | 50 % (5 puntos) | Lo que entregas: documentos, código, pruebas |
| **Evidencia individual** | 50 % (5 puntos) | Cómo has trabajado: tus commits y *pull requests* y tu diario |

Aunque el proyecto es individual, la nota de producto y la de evidencia se tratan por separado: un producto que funciona sin rastro de cómo lo hiciste no obtiene la nota máxima.

- Un **RA se supera con 5 o más**, sin redondear. Para superar el módulo hay que superar **todos** los RA: no se compensan entre sí.
- Cada RA se evalúa con el hito que lo evidencia: **RA1 → Fase 1**, **RA2 → Fase 2**, **RA3 → Fases 2 y 3**, **RA4 (c, f, g) → Fase 4**. Salvo que el profesorado indique otra cosa por escrito, los hitos que evidencian un mismo RA pesan igual.
- **No hay fechas aquí**: cada entrega tiene su límite en la tarea de Teams.
- **Copiar** o dejar copiar califica esa entrega con 0. Usar IA no es copiar.

## Cómo se puntúa cada criterio

Cada criterio vale un número de puntos (columna «Pts»). Se concede:

- **Completo** (todos los puntos): cumple lo que pide, razonado y comprobado.
- **Parcial** (la mitad): está, pero incompleto, genérico o sin comprobar.
- **Insuficiente** (0): falta, o es incorrecto.

Se pueden conceder valores intermedios cuando lo justifique el trabajo.

---

## Fase 1 · Decisión y riesgos (RA1: b, c, d, e, f)

### Producto (5 puntos)

| Criterio | CE | Pts | Se concede el máximo si… |
| --- | :---: | :---: | --- |
| Inventario de datos | d, f | 1 | Recoge todos los datos del proyecto, identifica los personales y los de menores, y justifica cuáles son necesarios |
| Base legal y minimización | f | 0,75 | Identifica la base legal como hipótesis razonada, marca lo que hay que confirmar y elimina lo innecesario (por ejemplo, qué se conserva del alumno tras la devolución) |
| Matriz de decisión de IA | b, e, f | 1 | Cada tarea tiene su decisión (código o IA) razonada, con riesgos, y responde qué puede recibir la IA en desarrollo |
| Anonimizar frente a seudonimizar y datos sintéticos | d, f | 0,75 | Distingue ambos conceptos, los aplica a sus datos y garantiza que nada real llega al repositorio ni al agente |
| Lectura crítica | e | 0,75 | Señala tres incoherencias o ambigüedades entre la transcripción y `PLAN.md` con argumentos y una propuesta de resolución |
| Mapa de la IA y riesgos/oportunidades | b, c, f | 0,75 | Sitúa correctamente los tipos y ramas de IA del proyecto; lista cinco riesgos concretos con mitigación y al menos una oportunidad real |

### Evidencia individual (5 puntos)

| Criterio | Pts | Se concede el máximo si… |
| --- | :---: | --- |
| Commits y *pull requests* | 2,5 | Historial de la fase comprensible, con mensajes claros y trabajo repartido en el tiempo |
| Diario | 2,5 | Al menos dos entradas con prompts reales, con lo que revisaste y decidiste, coherentes con los commits |

---

## Fase 2 · Especificación, contexto y prompts (RA2: a–g · RA3: b, g)

### Producto (5 puntos)

| Criterio | CE | Pts | Se concede el máximo si… |
| --- | :---: | :---: | --- |
| Requisitos y criterios de aceptación | RA2 c; RA3 g | 1 | Requisitos específicos y comprobables, funcionales y no funcionales, agrupados por pieza |
| Decisiones de tecnología, diseño y despliegue | RA2 c | 0,75 | Compara al menos dos opciones, justifica y cumple los mínimos técnicos |
| Método SDD/TDD y diseño | RA3 g | 0,5 | Decisión razonada del método y modelo de datos, estados y bocetos coherentes con la especificación |
| Fichero de contexto y exclusiones | RA3 b | 0,75 | Breve, útil, escrito o revisado por el alumno, con reglas inviolables y reglas de exclusión |
| Prompts de los tres tipos | RA2 a, b, d | 1 | Redacción, código y soporte técnico, versionados, con técnica justificada y salida estructurada cuando proceda |
| Casos de prueba y caso adverso | RA2 e, f, g | 1 | Conjunto con casos normales, límite y adversos; compara versiones con una medida; analiza la inyección de prompts; considera el uso responsable |

### Evidencia individual (5 puntos)

| Criterio | Pts | Se concede el máximo si… |
| --- | :---: | --- |
| Commits y *pull requests* | 2,5 | Cada documento y decisión tiene su historial; se ve qué cambió el alumno respecto a lo que propuso la IA |
| Diario | 2,5 | Cada decisión importante tiene su entrada con alternativas descartadas |

---

## Fase 3 · Desarrollo con agentes (RA3: a, c, d, e, f, h, i)

### Producto (5 puntos)

| Criterio | CE | Pts | Se concede el máximo si… |
| --- | :---: | :---: | --- |
| Las cinco piezas funcionan de extremo a extremo | h | 1,5 | Inventario, acceso por código, reservas, préstamos y el mínimo de la Pieza 5 cumplen sus criterios de aceptación y el flujo completo se ejecuta en local con un comando. El nivel mínimo bien hecho alcanza el máximo; la ampliación de la Pieza 5 (bloqueo, penalización, check-in, recordatorio programado) suma pero no sustituye |
| Pruebas automáticas | e | 1 | Se ejecutan con un comando, cubren las reglas de reserva y las reglas de seguridad, y detectan fallos reales (incluido un intento de reserva simultáneo) |
| Revisión crítica del código generado | h | 1 | Documenta al menos tres defectos reales, con cómo los detectó y los corrigió |
| Skill | c | 0,5 | Al menos una, útil, probada y justificada |
| Agentes, herramientas y permisos | a, d, f | 0,5 | Describe el flujo de trabajo del agente, y justifica herramientas conectadas, permisos y reparto entre agentes, si los hay |
| Documentación y control de versiones | i | 0,5 | README, hallazgos y limpieza del [cierre](05-cierre.md) completos (se entregan con la Fase 4); el historial documenta el trabajo |

### Evidencia individual (5 puntos)

| Criterio | Pts | Se concede el máximo si… |
| --- | :---: | --- |
| Commits y *pull requests* | 2,5 | Historial legible de todo el desarrollo; PR descritas y con autorrevisión |
| Diario | 2,5 | Cada pieza tiene sus prompts clave, lo que se corrigió y por qué, coherente con los commits |

---

## Fase 4 · Calidad, seguridad y despliegue (RA4: c, f, g)

### Producto (5 puntos)

| Criterio | CE | Pts | Se concede el máximo si… |
| --- | :---: | :---: | --- |
| Secretos | c | 1 | Ninguna credencial en el código ni en el historial; `.env.example` y `.gitignore` correctos |
| Tratamiento de errores | f | 1 | Los fallos principales (correo, código caducado, solape simultáneo, portátil en mantenimiento) fallan con claridad, sin perder datos, y hay pruebas |
| Privacidad y seguridad | g | 1 | Reglas de Firestore por rol con pruebas de acceso permitido y denegado, login por código robusto, sin datos personales en *logs*, coherente con el inventario de la Fase 1 |
| Contenedor | c, f | 1,5 | El `Dockerfile` construye, arranca con los emuladores y pasa las pruebas dentro del contenedor |
| Plan de despliegue | g | 0,5 | Describe variables, creación del proyecto y del sitio de Hosting, requisitos de facturación de las funciones, despliegue de reglas y funciones y configuración del remitente real |

### Evidencia individual (5 puntos)

| Criterio | Pts | Se concede el máximo si… |
| --- | :---: | --- |
| Commits y *pull requests* | 2,5 | Se ve la revisión de seguridad y sus correcciones en el historial |
| Diario | 2,5 | Recoge los defectos encontrados y las decisiones de despliegue |

---

## Para el profesorado: cómo se revisa la evidencia individual

- **Commits:** autoría, frecuencia, tamaño y claridad de los mensajes; que haya trabajo repartido en el tiempo y no un único volcado final.
- ***Pull requests*:** descripción, pruebas, decisiones y respuestas a comentarios.
- **Diario:** coherencia con los commits (una entrada sin commits asociados, o commits grandes sin entrada, son señales de alerta); honestidad (un diario sin fallos no es creíble).
- Si el historial y el diario no cuadran con lo entregado, se pide una aclaración al alumno antes de calificar.
