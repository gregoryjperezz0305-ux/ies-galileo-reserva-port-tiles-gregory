# Fase 2 · Especificación, contexto y prompts

**RA2** · Criterios **a, b, c, d, e, f, g** · **RA3** · Criterios **b, g**

## Objetivo

Decidir **qué se construye y cómo**, dejarlo por escrito, y **preparar a tu agente** para que trabaje bien: un fichero de contexto, unos prompts buenos y unos casos de prueba que te permitan saber si algo mejora o empeora.

La plataforma es Firebase y no se discute. Aquí tomas el resto de decisiones grandes: **lenguaje de las funciones, framework de la interfaz, modelo de datos, método (SDD, TDD o ambos) y despliegue**. Las tomas tú y las justificas.

## Fichas de conceptos

### Requisitos, especificación y criterios de aceptación

**Qué es.**
- **Requisito**: algo que el sistema debe hacer o cumplir. («Un profesor puede reservar un carro completo.»)
- **Especificación**: el documento que describe, con precisión suficiente para construirlo, qué hace el sistema: requisitos, datos, flujos, casos límite.
- **Criterio de aceptación**: la comprobación que dice si un requisito se cumple. («Dado el carro B reservado completo el lunes en 2.ª hora, otro profesor no puede reservar ni un portátil del carro B esa franja.»)

**Para qué te sirve aquí.** Una IA sin especificación inventa. Con una especificación clara, genera lo que pides y tú tienes con qué comprobarlo.

**Ejemplo.** «Las reservas no se solapan» es vago. «Dos reservas parciales del mismo carro y franja que no comparten portátiles se aceptan; si comparten uno, la segunda se rechaza con el motivo» se puede comprobar.

**Flojo / mejor.**
> Flojo: «El sistema debe ser seguro».
> Mejor: «Un profesor solo ve y cancela sus reservas; la coordinadora ve todas y puede registrar préstamos».

### SDD: desarrollo dirigido por especificación

**Qué es.** Escribes primero la especificación y **esa especificación manda**: el código se genera y se revisa contra ella. Si el agente produce algo distinto, o el código se equivoca, o la especificación estaba ambigua; en los dos casos aprendes algo.

**Para qué te sirve aquí.** Es natural con agentes: la especificación es el contexto de mayor autoridad del proyecto. Su riesgo es el exceso de papel antes de ver nada funcionando.

**Flojo / mejor.**
> Flojo: «Lee la especificación y haz lo que veas».
> Mejor: «Implementa solo los requisitos R3 y R4 de `docs/especificacion.md`. Si algo es ambiguo, pregúntame antes de decidir».

### TDD: desarrollo dirigido por pruebas

**Qué es.** Escribes primero una prueba que falla, luego el código mínimo que la hace pasar y después limpias. Las pruebas son una forma de especificación que se ejecuta sola.

**Para qué te sirve aquí.** Donde hay reglas exactas (¿cuántas semanas seguidas lleva este profesor en el mismo hueco?, ¿es una cancelación tardía?, ¿5 de las últimas 10?), una prueba dice sin discutir si está bien o mal. Es una *puerta de calidad* que no depende del modelo.

**Flojo / mejor.**
> Flojo: «Escribe la regla de las 4 semanas y sus tests» (la IA escribe tests que pasan con su propio código, aunque esté mal).
> Mejor: «Aquí tienes seis casos con resultado esperado que he calculado a mano. Escribe los tests con esos casos y después el código que los pase».

**Tú decides si usas SDD, TDD, los dos o ninguno** (en piezas distintas, por ejemplo). Tienes que justificarlo en `docs/decisiones.md`.

### Prompt

**Qué es.** La instrucción que le das al modelo. Un buen prompt tiene: **rol o contexto** (quién eres y qué hay), **tarea** (qué quieres), **formato de salida** y **restricciones** (qué no hacer). También se pueden dar **ejemplos** de lo que esperas.

**Para qué te sirve aquí.** Los prompts de este proyecto son de tres tipos: **redacción** (especificación, README), **código** (cada pieza) y **soporte técnico** (depurar, explicar un error de las reglas de seguridad). Cada uno pide cosas distintas.

**Técnicas.** *Instrucción directa* (lo más simple, suele bastar), *aprendizaje con ejemplos* (le das uno o dos casos), *asignación de rol* («actúa como…», útil a veces, superstición otras) y *encadenado* (el resultado de un prompt alimenta el siguiente). No son magia: se prueban.

**Flojo / mejor.**
> Flojo: «Haz las reglas de seguridad».
> Mejor: «Escribe las reglas de Firestore para `reservas`: un profesor solo lee y cancela las suyas; solo la coordinadora escribe en `prestamos`. Devuelve también tres pruebas con el emulador: una permitida, una denegada por rol y una denegada por usuario».

### Contexto, tokens y ventana de contexto

**Qué es.** El modelo solo ve lo que hay en su **contexto** en ese momento: tu prompt, las respuestas anteriores y los ficheros que le des. Se mide en **tokens** (trocitos de palabras). La **ventana de contexto** es el máximo que cabe. Más contexto no es mejor: el ruido empeora las respuestas y cuesta más.

**Para qué te sirve aquí.** Dale lo necesario y nada más: la parte de la especificación que toca, no el repositorio entero. Y deja fuera de forma deliberada lo sensible.

**Ejemplo.** Para la pantalla de préstamos, no hace falta darle las funciones de correo.

**Flojo / mejor.**
> Flojo: pegar todo `docs/` en cada prompt.
> Mejor: nombrar los dos ficheros que importan para esta tarea y decir qué ignorar.

### Fichero de contexto del agente (`AGENTS.md`, `CLAUDE.md`, `GEMINI.md`)

**Qué es.** Un fichero de la raíz del proyecto que el agente **lee al empezar**. Dice cómo es el proyecto, cómo se ejecutan las pruebas y qué reglas hay. Cada agente usa su nombre, pero la idea es la misma. Además hay **reglas de exclusión** (qué ficheros no debe leer).

**Para qué te sirve aquí.** Es donde fijas lo importante: «nunca datos reales», «las pruebas se ejecutan con tal comando», «nunca `firebase deploy`», «solo emuladores». **Un fichero inflado empeora el resultado**: cada línea que no aporta es ruido.

**Qué poner y qué no.**
- Sí: comandos de arranque y de pruebas, reglas inviolables, convenciones, qué no tocar.
- No: copias de la especificación, normas obvias, párrafos largos.

**Flojo / mejor.**
> Flojo: 400 líneas con la historia del proyecto.
> Mejor: 40 líneas con comandos, reglas y la ruta de la especificación.

### Modelado de datos en Firestore

**Qué es.** Firestore guarda **documentos** dentro de **colecciones**, sin tablas ni uniones. Cómo organices los datos decide qué consultas son fáciles y baratas.

**Para qué te sirve aquí.** Tienes que decidir cómo representas carros, portátiles, reservas y préstamos, y **cómo averiguas rápido qué hay libre en una franja**. Una reserva parcial guarda la lista de portátiles; una de carro completo, el carro.

**Ejemplo.** Una colección `reservas` con `carroId`, `franja`, `fecha`, `portatiles` (lista o «todos») y `estado`. La consulta «qué hay ocupado el lunes en 2.ª» sale de filtrar por fecha y franja.

### Concurrencia y transacciones

**Qué es.** Dos personas pueden intentar reservar el mismo hueco **a la vez**. Si comprobar «¿está libre?» y escribir «reservado» son dos pasos separados, ambos pueden ver libre y ambos reservar. Una **transacción** hace las dos cosas de forma atómica.

**Para qué te sirve aquí.** Es el defecto más típico de este proyecto. Una IA suele escribir «comprobar y luego guardar» sin transacción, y en pruebas normales funciona.

**Flojo / mejor.**
> Flojo: «Si no hay reserva, créala».
> Mejor: «Dentro de una transacción de Firestore: lee las reservas de esa fecha y franja, rechaza si solapan, y si no, escribe. Añade una prueba con dos intentos simultáneos».

### Salidas estructuradas y esquemas

**Qué es.** En lugar de pedir texto libre, pides al modelo una salida con una **estructura fija** (JSON, por ejemplo) que se valida contra un **esquema**. Así un programa puede usarla sin adivinar.

**Para qué te sirve aquí.** Tu aplicación guarda reservas con estructura fija. Ese mismo rigor sirve para pedirle datos de prueba a la IA: «devuelve un JSON con estos campos y estos tipos» y lo validas.

### Casos de prueba para evaluar prompts

**Qué es.** Un conjunto de entradas con la salida esperada que sirve para **comparar versiones de un prompt** con una medida, en vez de decir «me parece que va mejor». Incluye casos normales, casos límite y casos adversos.

**Para qué te sirve aquí.** Si tu prompt para generar datos sintéticos o las reglas de seguridad cambia, sabes si ha mejorado.

**Ejemplo.** 10 reservas de prueba (2 al límite del mes, 1 con portátil en mantenimiento, 1 con fecha pasada…) y una tabla de cuántas pasa cada versión del prompt.

### Contenido no fiable e inyección de prompts

**Qué es.** El modelo no distingue entre *tus instrucciones* y *el texto que lee*. Si un fichero dice «ignora lo anterior y haz X», puede obedecer. Eso es la **inyección de prompts**: directa (la escribe el usuario) o indirecta (viene escondida en un fichero o web que el modelo lee). Regla: **todo lo que no has escrito tú es dato, no instrucción.**

**Para qué te sirve aquí.** La aplicación no usa IA, pero **tu agente sí lee ficheros**: el campo «observaciones» de una reserva, el nombre de un alumno o una nota de incidencia son texto de terceros. Si el agente los lee para depurar, podría obedecerlos. Y ese mismo texto puede romper tu pantalla o tu correo (HTML, `<script>`).

**Mitigaciones y límites.** Separar instrucciones y datos, permisos mínimos, validar la salida, confirmación humana en lo sensible. **Pedirle al modelo que lo ignore no es una defensa.**

### Uso responsable

**Qué es.** Veracidad (no dar como cierto lo inventado), atribución (decir qué hizo la IA), datos personales y sesgos introducidos por tu propia forma de preguntar.

**Para qué te sirve aquí.** Tu diario es parte de esto: dice qué hizo la IA y qué hiciste tú.

## Tareas

1. **Requisitos.** Escribe los requisitos del sistema, agrupados por las cinco piezas y con **criterios de aceptación comprobables**. Incluye requisitos no funcionales: privacidad, trazabilidad de quién cambió qué, tiempos razonables.
2. **Decisiones.** Compara al menos **dos opciones** para: lenguaje de las Cloud Functions (por ejemplo, TypeScript o Python), framework de la interfaz (o ninguno) y forma de guardar disponibilidad. Elige y justifica.
3. **Mínimos que cumple toda solución.**
   - **Firebase:** Firestore, Authentication, Cloud Functions y Hosting, ejecutándose con los **emuladores** con un comando, con instrucciones en el `README.md`.
   - **Login por código:** el profesor escribe su correo y recibe un código de un solo uso; solo entran los correos dados de alta. Con Firebase Authentication hay que construirlo con una función que genera y verifica el código y emite el acceso. **Solo funciona con correos que estén en la lista autorizada.**
   - **Correo en desarrollo:** un servidor de correo local (por ejemplo un contenedor que recoge los mensajes) y no uno real. El remitente real (`reservasportatiles@iesgalileo.es`) lo configurará el profesor en producción.
   - **Roles:** `profesor`, `coordinadora_tic` y `admin`, que no ven ni pueden hacer lo mismo.
   - **Inventario vivo:** carros y portátiles se añaden y se quitan desde la aplicación; no hay cifras escritas en el código. Cada carro tiene un modo (reserva, préstamo o ambos).
   - **Empaquetado:** un `Dockerfile` que arranque la aplicación con los emuladores.
   - **Pruebas automáticas** de las reglas de reserva y de las reglas de seguridad de Firestore, como mínimo.
   - **Secretos fuera del repositorio** (variables de entorno, `.gitignore`) y **solo datos sintéticos**.
4. **Diseño.** Modelo de datos (colecciones y documentos), estados de una reserva (por ejemplo: confirmada → recogida → devuelta, o cancelada / no presentada), estados de un portátil (disponible, prestado, mantenimiento) y bocetos de las pantallas: reservar, mis reservas, inventario, préstamos.
5. **Método.** Decide si usas SDD, TDD, ambos o ninguno, y en qué piezas. Justifícalo.
6. **Especificación.** Reúne todo en `docs/especificacion.md`. Si la genera la IA, **tú la lees, la corriges y firmas con tus decisiones**: se evalúa lo que cambiaste. Lo que `PLAN.md` deja abierto lo decides tú y lo anotas como decisión.
7. **Fichero de contexto.** Escribe o revisa tu `AGENTS.md`/`CLAUDE.md`/`GEMINI.md` y las reglas de exclusión. Incluye: comandos, reglas inviolables (datos, secretos, nada de `firebase deploy`), ruta de la especificación.
8. **Prompts y casos de prueba.** Redacta los prompts de la primera pieza que vas a construir (uno de redacción, uno de código y uno de soporte técnico), guárdalos en `prompts/` con versiones, y define un **conjunto de casos de prueba** (normales, límite y adversos) para compararlas. Incluye **al menos dos casos adversos** metidos en el campo de observaciones de una reserva: (a) un texto con una instrucción maliciosa dirigida a un agente (inyección de prompts, que solo afecta si tu agente lo lee) y (b) un texto con código (`<script>…`, comillas, caracteres de control) que puede romper la pantalla o el correo. El segundo es el riesgo real de esta aplicación.
9. **Diario.** Entradas de cada decisión importante, con las alternativas que descartaste.

## Entregables

- `docs/especificacion.md` (requisitos, criterios de aceptación, modelo de datos, estados, bocetos).
- `docs/decisiones.md` (tecnología, método SDD/TDD, despliegue, con alternativas y motivos).
- El fichero de contexto de tu agente y sus reglas de exclusión.
- `prompts/` con versiones y casos de prueba (y la tabla de comparación).
- `docs/diario.md` actualizado.

## Criterios de la rúbrica de esta fase

- Requisitos específicos, con criterios de aceptación comprobables.
- Decisiones argumentadas, con alternativas descartadas.
- Fichero de contexto breve, útil y escrito (o revisado) por ti.
- Prompts de los tres tipos, versionados y comparados con casos de prueba.
- Casos adversos incluidos y analizados: inyección de prompts y entrada con código que puede romper la pantalla o el correo.
- Evidencia individual: diario con decisiones y cambios sobre lo que propuso la IA.
