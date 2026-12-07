# Fase 3 · Desarrollo con agentes

**RA3** · Criterios **a, c, d, e, f, h, i**

## Objetivo

Construir las **cinco piezas** con ayuda de tu agente, comprobando de forma automática y a mano todo lo que genera. Aquí se ve si lo has entendido: la IA escribe, tú decides si vale.

## Fichas de conceptos

### Skill (instrucción reutilizable)

**Qué es.** Un paquete de instrucciones que el agente carga **cuando hace falta** para una tarea repetitiva: pasos, criterios, a veces scripts. Es como un procedimiento de trabajo que le das una vez y reutilizas. Cada agente las llama de una forma, pero la idea es la misma.

**Para qué te sirve aquí.** Hay tareas que repetirás: generar datos sintéticos válidos, cargar el inventario en el emulador, preparar una entrada del diario. **Tienes que escribir o revisar al menos una skill** y justificar por qué compensa.

**Ejemplo.** Una skill «cargar-inventario» que, dado el CSV, crea los carros y portátiles en el emulador y avisa de los datos incompletos.

**Flojo / mejor.**
> Flojo: «Haz una skill para el proyecto» (demasiado ancho).
> Mejor: «Escribe una skill que lea `data/inventario_inicial.csv` y cargue carros y portátiles en el emulador de Firestore, y que liste los que tengan serie o EDUCA incompletos. Incluye un CSV correcto y otro con una fila mal».

### Revisión crítica del código generado

**Qué es.** Leer, ejecutar y probar lo que genera la IA antes de aceptarlo, y rechazarlo si hace falta. El código generado suele **funcionar en apariencia**: pasa el caso feliz y falla en los límites.

**Para qué te sirve aquí.** Fallos típicos: comprobar disponibilidad sin transacción (doble reserva), reglas de Firestore demasiado abiertas, errores de zona horaria o de cambio de hora al calcular «hasta un mes» o «misma hora hace 4 semanas», secretos escritos en el código, dependencias que no existen, texto de usuario sin escapar en el correo.

**Lista breve para revisar.**
- ¿Hace lo que pide la especificación, o solo lo que parece?
- ¿Qué pasa con entradas vacías, fechas raras, dos usuarios a la vez?
- ¿Hay claves o datos personales a la vista?
- ¿Hay dependencias que no conoces? ¿Existen y son de fiar?
- ¿Se entiende? ¿Podrías mantenerlo?

**Flojo / mejor.**
> Flojo: «Revisa el código» (la IA dirá que está bien).
> Mejor: «Revisa `reservas.ts` buscando solo errores de concurrencia y de fechas en cambios de mes y de hora. Dame cada error con el caso que lo provoca».

### Comprobaciones deterministas y puertas de calidad

**Qué es.** Comprobaciones **automáticas que no dependen del modelo**: formateo, análisis estático y **pruebas**. Una **puerta de calidad** impide que se incorpore lo que no las pasa.

**Para qué te sirve aquí.** El agente es probabilístico, las pruebas no. Si una regla de reserva cambia, una prueba lo detecta. Configura que las pruebas se ejecuten antes de cada commit o *pull request*.

**El bucle de corrección.** Producir → comprobar → corregir → repetir, con un **tope de intentos** y devolviendo el fallo concreto (qué prueba, qué evidencia). Si en tres intentos no sale, el humano decide.

**Qué se automatiza y qué no.** Disponibilidad, plazos y contadores: sí. «¿Es justa esta penalización en este caso?»: lo decide una persona (la coordinadora TIC).

### Varios agentes y trabajo en paralelo

**Qué es.** Puedes lanzar varios agentes a la vez, cada uno con su tarea, con estados (trabajando, esperando, terminado). Funciona si **no tocan los mismos ficheros**.

**Para qué te sirve aquí.** Por ejemplo, uno para el inventario y otro para los correos, en ramas distintas. Si se pisan, tendrás conflictos que resolver.

### Git, ramas y *pull requests*

**Qué es.** Una *pull request* (PR) es la petición de unir una rama a otra, con una descripción y una revisión. Es el sitio natural para **explicar qué cambias y por qué**.

**Para qué te sirve aquí.** Tu profesor te revisará por ahí. **Una PR buena** dice qué problema resuelve, qué pruebas hay, qué decidiste y qué dudas quedan. Hazte **tú** la revisión antes de unir.

## Las cinco piezas

Construye en este orden, o en otro justificado. Cada pieza trae los requisitos del encargo y cómo saber que está bien; tus **criterios de aceptación definitivos** son los de tu especificación. Todas las reglas están en [`PLAN.md`](../PLAN.md).

### Pieza 1 · Inventario y administración

- Carros y portátiles son **datos**: se crean, editan y dan de baja desde la aplicación. Un cuarto carro es solo darlo de alta.
- Cada carro tiene un **modo** (reserva, préstamo o ambos). Cada portátil tiene nombre, número de serie, número EDUCA y **estado**: `disponible`, `prestado` o `mantenimiento`.
- En mantenimiento un portátil no se puede reservar ni prestar. «Reservado» **no** es un estado del portátil: depende de la franja y se calcula a partir de las reservas.
- Carga inicial desde [`data/inventario_inicial.csv`](../data/inventario_inicial.csv), con avisos de los datos incompletos.
- Gestión de usuarios autorizados y sus roles (coordinadora TIC y admin).
- **Se sabe que está bien si:** la coordinadora ficticia añade un portátil, lo pasa a mantenimiento y deja de aparecer como reservable sin tocar código.

### Pieza 2 · Acceso por código y roles

- El usuario escribe su correo; si está en la lista autorizada, recibe un **código de un solo uso** con caducidad corta y un número limitado de intentos.
- Un correo no autorizado **no revela** que no lo está (misma respuesta que uno autorizado).
- Tres roles: `profesor`, `coordinadora_tic`, `admin`.
- **Se sabe que está bien si:** un correo autorizado entra con el código recibido en el servidor de correo local; un código usado, caducado o ajeno se rechaza; y un profesor no accede a las pantallas de la coordinadora.

### Pieza 3 · Reservas y disponibilidad

- **Franjas:** mañana de 1.ª a 7.ª y tarde de 1.ª a 6.ª, con los recreos como franja propia y la hora de comida no reservable (ver `PLAN.md` §4). El horario es **un dato**, no está escrito en el código.
- **Carro completo:** bloquea el carro y todos sus portátiles en esa franja. **Reserva parcial:** portátiles concretos; el carro sigue disponible con los libres.
- **Un mes vista como máximo.** No se reserva en el pasado.
- **Sin doble reserva**, ni siquiera con dos intentos simultáneos (transacción).
- Pantallas: reservar, ver disponibilidad por franja y «mis reservas».
- **Se sabe que está bien si:** las combinaciones carro completo / parcial / solapes dan el resultado correcto en las pruebas, incluido el intento simultáneo.

### Pieza 4 · Préstamos

- Solo la **coordinadora TIC** presta. Elige el portátil y las **fechas** de inicio y fin; el portátil pasa a `prestado` y desaparece de la lista de disponibles mientras dure.
- Datos del alumno: nombre, curso, grupo y teléfono de contacto. **Minimiza** lo que guardas (Fase 1).
- Al devolver se registra el estado: **óptimas condiciones**, **pequeños desperfectos** o **no apto**; «no apto» pasa el portátil a `mantenimiento`.
- **Se sabe que está bien si:** un préstamo ficticio bloquea el portátil, la devolución en «no apto» lo manda a mantenimiento y un profesor no puede ver ni crear préstamos.

### Pieza 5 · Reglas de uso, check-in y correos

Se divide en **mínimo** y **ampliación**.

**Mínimo**
- **Aviso de uso reiterado:** si un profesor reserva el mismo día de la semana y la misma hora durante **4 semanas seguidas**, se le avisa al reservar. Es una función pura, con pruebas.
- **Correo de confirmación** al reservar, con el texto de [`docs/correo_reserva.md`](../docs/correo_reserva.md), enviado al servidor de correo local.
- **Cancelación** hasta 1 hora antes de la franja.

**Ampliación**
- **Bloqueo en la 5.ª semana seguida** en el mismo hueco.
- **Penalización:** si en sus últimas 10 reservas cancela o no se presenta a 5 o más, 1 semana sin poder reservar.
- **Check-in:** el profesor confirma «Recoger» (QR) hasta 15 minutos después del inicio; si no, la reserva se libera y cuenta como **no presentado**. Al devolver confirma el estado e indica incidencias.
- **Recordatorio programado** 24 horas antes, con las normas de uso y devolución.
- **Se sabe que está bien si:** las pruebas cubren los casos límite de cada contador (3, 4 y 5 semanas; 4 y 5 de 10; cancelación a 61 y a 59 minutos) y los correos no se envían dos veces.

## Tareas

1. **Construye las piezas** siguiendo tu especificación, con commits pequeños y una *pull request* por pieza (aunque la unas tú).
2. **Pruebas automáticas.** Un comando que ejecute las pruebas de reglas y de seguridad contra los emuladores.
3. **Revisión crítica.** Anota **al menos tres defectos reales** del código generado: qué era, cómo lo detectaste y cómo lo corregiste.
4. **Skill.** Escribe o revisa al menos una y justifica por qué compensa.
5. **Agentes y permisos.** Describe en `docs/agentes.md` tu flujo de trabajo: qué agente usas, con qué herramientas conectadas y qué permisos, y si repartes tareas entre varios.
6. **Documentación.** Mantén el `README.md` al día. El cierre se entrega con la Fase 4.
7. **Diario.** Por cada pieza, los prompts clave, lo que corregiste y por qué.

## Entregables

- La aplicación funcionando de extremo a extremo con los emuladores, con **un comando**.
- Pruebas automáticas que se ejecutan con un comando.
- `docs/revision-critica.md` con los defectos encontrados.
- La skill y su justificación.
- `docs/agentes.md`.
- Historial de Git y *pull requests* legibles.
- `docs/diario.md` actualizado.

## Criterios de la rúbrica de esta fase

- Piezas 1 a 4 y mínimo de la 5 funcionando de extremo a extremo; la ampliación suma, no sustituye al mínimo.
- Pruebas que cubren reglas y seguridad y detectan fallos reales.
- Revisión crítica con defectos reales, no inventados.
- Skill útil, probada y justificada.
- Evidencia individual: historial y diario legibles y coherentes.
