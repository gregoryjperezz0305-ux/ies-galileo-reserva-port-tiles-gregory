# Fase 1 · Decisión y riesgos

**RA1** · Criterios que trabajas: **b, c, d, e, f**. *(El criterio a, hitos históricos de la IA, se evalúa en otra actividad.)*

## Objetivo

Antes de escribir una línea, decidir con cabeza **qué papel tiene la IA en este proyecto, qué datos se manejan y qué riesgos hay**. Sin dramatismo, pero sin ingenuidad: aquí hay datos de profesorado y, en los préstamos, **datos de alumnado menor de edad** (nombre, curso, grupo y teléfono de contacto).

## Fichas de conceptos

### Datos personales y categorías especiales (RGPD)

**Qué es.** Un dato personal es cualquier información sobre una persona identificable: nombre, correo, teléfono, pero también un identificador que, combinado con otra tabla, lleva a una persona. Hay **categorías especiales** (salud, por ejemplo) que exigen más protección. Los datos de **menores** merecen especial cuidado aunque no sean categoría especial.

**Para qué te sirve aquí.** Los profesores se identifican por su correo. Los préstamos guardan el teléfono de contacto de un alumno. Y el historial de reservas, cancelaciones y «no presentados» dice cosas de un profesor concreto: es un dato personal con efectos (bloquea reservas).

**Ejemplo.** El correo de un profesor es dato personal. El número de serie de un portátil no lo es. «Pequeños desperfectos» al devolver un portátil, asociado a un alumno, sí pasa a ser dato personal.

**Flojo / mejor.**
> Flojo: pegar en el chat de una IA la lista real de profesores «para que pruebe el login».
> Mejor: usar `datos-sinteticos/usuarios.csv` o inventar otros.

### Base legal y minimización

**Qué es.** Para tratar datos personales hace falta una **base legal** (una razón que lo permita). La **minimización** dice que solo se recogen los datos estrictamente necesarios para el fin.

**Para qué te sirve aquí.** No decides tú cuál es la base legal del centro, pero sí tienes que **identificar qué datos recoges y justificar por qué cada uno es necesario**. Si un dato no hace falta, no se pide.

**Ejemplo.** ¿Hace falta guardar el teléfono del alumno una vez devuelto el portátil? ¿Y el nombre completo, o basta curso y grupo? Esas preguntas son tuyas; las dudas se anotan para la coordinadora TIC.

**Flojo / mejor.**
> Flojo: «Guardo todo por si acaso».
> Mejor: una tabla con cada dato, de dónde sale, para qué se usa y cuánto tiempo se conserva.

### Anonimizar frente a seudonimizar

**Qué es.**
- **Anonimizar**: se elimina toda forma de identificar a la persona, de manera irreversible. Un dato verdaderamente anónimo ya no es un dato personal.
- **Seudonimizar**: se sustituye lo que identifica por un código, pero existe una tabla que permite volver atrás. **Sigue siendo dato personal.**

**Para qué te sirve aquí.** Un identificador interno de usuario (`uid` de Firebase) es seudónimo: el correo está en otra parte. Si en un informe de uso solo muestras «profesor 17», sigue siendo identificable para quien tenga la tabla.

**Ejemplo.** Cambiar «Ana Lorente» por `uid-0042` y guardar aparte quién es `uid-0042` es seudonimizar. Inventar 12 profesores sin relación con ninguno real es generar **datos sintéticos**.

**Flojo / mejor.**
> Flojo: «Sustituye los nombres por códigos y ya es anónimo».
> Mejor: «Genera 12 profesores ficticios con correos de un dominio inexistente».

### Datos sintéticos

**Qué es.** Datos inventados que **imitan la estructura** de los reales, sin corresponder a ninguna persona.

**Para qué te sirve aquí.** Con ellos desarrollas, pruebas y depuras sin riesgo, y puedes dárselos a una IA.

**Ejemplo.** Un préstamo del portátil `CARRO B 4` al alumno «Alumno Ficticio 3, 2º DAW, grupo A, teléfono 600 000 003» que **no existió**, pero tiene el formato de uno real.

### Alucinación y límites de los modelos

**Qué es.** Los modelos de lenguaje generan el texto más probable, no el verdadero. Pueden **inventar** funciones de librerías, opciones de configuración o normas legales con total aplomo. También tienen un **corte de conocimiento** y Firebase cambia a menudo.

**Para qué te sirve aquí.** Un agente puede inventar una opción de `firebase.json` o describir mal las reglas de seguridad de Firestore. Todo dato técnico o legal que vaya a decidir algo se comprueba en la documentación oficial.

**Ejemplo.** Que un agente diga que «las Cloud Functions se pueden desplegar sin cuenta de facturación» es una afirmación que debes verificar en la documentación vigente.

**Flojo / mejor.**
> Flojo: «¿Qué dice el RGPD sobre datos de menores?» y fiarte.
> Mejor: pedir la referencia exacta y comprobarla tú en el texto oficial.

### IA, aprendizaje automático y ramas (en este encargo)

**Qué es.** La IA es el campo general; el **aprendizaje automático** son sistemas que aprenden de datos; las **redes neuronales** y el **aprendizaje profundo** son un tipo de aprendizaje automático. Un **modelo generativo de lenguaje** (el que hay detrás de tu agente) es aprendizaje profundo aplicado al **procesamiento del lenguaje natural**.

**Para qué te sirve aquí.** Te ayuda a ver qué tipo de IA usas (un LLM como herramienta de desarrollo) y a justificar por qué la aplicación **no** la usa: las reglas de reserva son exactas y deben dar el mismo resultado siempre.

## Tareas

1. **Inventario de datos.** Haz una tabla con todos los datos que recogerá o producirá tu aplicación (usuarios, reservas, préstamos, incidencias, registros de acceso…):

   | Dato | De dónde sale | ¿Es personal? | ¿De menores o categoría especial? | Para qué se usa | ¿Es necesario? | Cuánto se conserva |
   | --- | --- | --- | --- | --- | --- | --- |

2. **Base legal y minimización.** Escribe qué base legal crees que ampara el tratamiento y **marca como hipótesis** lo que no puedas confirmar (hay que consultarlo con el centro). Elimina del inventario todo dato que no sea necesario.
3. **¿Qué hace la IA y qué no?** Rellena esta matriz para cada tarea del proyecto: comprobar disponibilidad, aplicar la regla de las 4 semanas, decidir una penalización, redactar el correo de confirmación, generar el recordatorio, sugerir qué carro reservar, validar el estado al devolver…

   | Tarea | ¿Código determinista o IA? | Riesgo | ¿Datos reales implicados? | Decisión y por qué |
   | --- | --- | --- | --- | --- |

   Responde explícitamente: **¿qué le puedes dar a la IA mientras desarrollas?** (pista: la respuesta es una lista corta).
4. **Plan de datos sintéticos.** Decide con qué datos trabajarás, cómo cumples que nada real llegue a tu repositorio ni a tu agente, y qué datos extra tienes que inventar (alumnos para los préstamos, reservas de prueba).
5. **Lectura crítica.** Lee [`docs/encargo/transcripcion.md`](../docs/encargo/transcripcion.md) y [`PLAN.md`](../PLAN.md) y señala **tres incoherencias, ambigüedades o reglas que no se sostienen** (en la transcripción, en el plan o entre los dos), con tu razonamiento y cómo propones resolverlas.
6. **Mapa de la IA.** En un párrafo: qué ramas y tipos de IA aparecen en tu proyecto (tu agente) y cuáles has decidido no usar dentro de la aplicación.
7. **Riesgos y oportunidades.** Lista los cinco principales (por ejemplo: fuga de teléfonos de alumnos, doble reserva por concurrencia, penalización injusta por un fallo del sistema, correos que no llegan…) con probabilidad, impacto y cómo los mitigas. Incluye al menos una oportunidad real que aporta automatizar.
8. **Diario.** Al menos dos entradas con prompts reales de esta fase (por ejemplo, el que usaste para generar datos sintéticos o para revisar tu inventario).

## Entregables

- `docs/fase1-decision-riesgos.md` con las tareas 1 a 7 (unas tres páginas, sin relleno).
- `docs/datos.md` con el inventario y el plan de datos sintéticos.
- `datos-sinteticos/` con lo que hayas generado (solo datos inventados).
- `docs/diario.md` actualizado.

## Criterios de la rúbrica de esta fase

Resumen; el detalle con puntos está en la [rúbrica](rubrica.md).

- Inventario de datos completo, con datos de menores identificados y minimización aplicada.
- Matriz de decisión razonada, con IA solo donde compensa y sin datos reales.
- Diferencia clara entre anonimizar y seudonimizar aplicada a tus datos.
- Lectura crítica con argumentos y no con opiniones.
- Riesgos y oportunidades concretos del proyecto, no genéricos.
- Evidencia individual: commits y diario coherentes.
