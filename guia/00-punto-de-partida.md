# Fase 0 · Punto de partida

**Condición para evaluar las fases siguientes.** Esta fase no puntúa por sí misma, pero si no está hecha no se puede revisar tu trabajo.

## Objetivo

Entender el encargo y dejar listo tu entorno: repositorio, colaborador, agente de IA funcionando, emuladores de Firebase arrancando y diario abierto.

## Lo que vas a construir

```
Profesor ──► Login por código ──► Reservar carro / portátiles ──► Correo de confirmación
                 │                        │                          y recordatorio 24 h
          (solo correos dados de alta)    ▼
                                    Disponibilidad por franja
                                          ▲
Coordinadora TIC ──► Inventario (carros, portátiles, mantenimiento)
                 └─► Préstamos al alumnado (fechas, estado al devolver)

Conserjería ──► QR de recogida y devolución ──► check-in, liberación, incidencias
```

Cinco piezas: **inventario y administración**, **acceso por código y roles**, **reservas y disponibilidad**, **préstamos** y **reglas de uso con correos y check-in**.

### Qué te llega ya hecho

- [`PLAN.md`](../PLAN.md): el acuerdo con la coordinadora TIC. **Es el encargo.**
- [`docs/encargo/transcripcion.md`](../docs/encargo/transcripcion.md): la petición original, sin corregir.
- [`docs/correo_reserva.md`](../docs/correo_reserva.md): el texto del correo que recibe el profesor.
- [`data/inventario_inicial.csv`](../data/inventario_inicial.csv): los 55 portátiles reales, en tres carros (A «Biblioteca» 17, B 15, C «Música» 23).
- [`datos-sinteticos/usuarios.csv`](../datos-sinteticos/usuarios.csv): usuarios ficticios.

> **Ojo con la transcripción.** Es un dictado automático: tiene errores («carro número a»), cifras que se contradicen (¿10 o 20 portátiles por carro?) y reglas que luego se concretaron. Lo vigente es `PLAN.md`; lo que `PLAN.md` deja abierto o no dice, lo decides tú y lo justificas en tu especificación.

## Fichas de conceptos

### Agente de IA

**Qué es.** Un asistente de chat responde y ya está. Un **agente** actúa: lee tus ficheros, escribe código, ejecuta comandos y mira el resultado para decidir el siguiente paso. Por dentro es un bucle: *instrucción → el modelo decide → usa una herramienta → observa el resultado → repite hasta terminar*.

**Para qué te sirve aquí.** Vas a construir una aplicación entera, y un agente puede crear ficheros, ejecutar tus pruebas y corregirse. Pero es probabilístico: puede equivocarse con total seguridad, así que todo lo que hace hay que comprobarlo.

**Ejemplo.** Le pides «crea la pantalla de reservas». El agente crea ficheros, arranca la aplicación, ve que falla un campo y lo corrige. Tú tienes que comprobar que respeta las reglas de `PLAN.md` de verdad.

**Flojo / mejor.**
> Flojo: «Haz la app de reservas».
> Mejor: «Lee `PLAN.md` y propón (sin escribir código aún) la lista de pantallas y datos que necesita la reserva de un carro. Pregúntame lo que dudes».

### Herramientas, MCP y permisos

**Qué es.** Una **herramienta** es una acción que el agente puede ejecutar: leer un fichero, escribir, ejecutar un comando, buscar en internet. **MCP** es un estándar para conectar al agente con herramientas externas (una base de datos, un calendario, un navegador). Los **permisos** controlan qué puede hacer sin preguntarte.

**Para qué te sirve aquí.** Cuanto más puede hacer un agente, más daño puede hacer: borrar ficheros, subir una clave a GitHub o desplegar algo sin querer. Concede permisos con criterio y conecta solo lo que necesitas.

**Ejemplo.** Permitir al agente ejecutar tus pruebas sin preguntar es razonable. Permitirle `git push` o `firebase deploy` sin avisar, no.

**Flojo / mejor.**
> Flojo: dar acceso total a todo «para que no moleste».
> Mejor: permitir lectura y ejecución de pruebas y emuladores; pedir confirmación para escribir fuera de tu código y para cualquier comando de Git o de Firebase que modifique algo.

### Git como red de seguridad

**Qué es.** Un historial de cambios que te permite volver atrás. Con un agente, nunca trabajes en una carpeta sin Git: un cambio mal hecho se deshace en segundos.

**Para qué te sirve aquí.** Además, tu historial es parte de tu evidencia: se ve cuándo hiciste qué y se compara con tu diario.

**Ejemplo.** Haces un commit antes de pedirle un cambio grande. Si sale mal, `git restore` o `git revert` y vuelves.

### Firebase Emulator Suite

**Qué es.** Un conjunto de programas que simulan **en tu ordenador** los servicios de Firebase: Firestore (base de datos), Authentication, Functions y Hosting. Funcionan igual que los reales, sin internet y **sin cuenta de pago**.

**Para qué te sirve aquí.** Desarrollas y pruebas todo sin tocar nada del centro. Desplegar en Firebase de verdad (y las Cloud Functions, que lo exigen) requiere una cuenta de facturación: **no la necesitas tú**, lo hace el profesor con la mejor versión.

**Ejemplo.** `firebase emulators:start` arranca los servicios y una interfaz web para ver los datos. Si borras los datos del emulador, no pierdes nada real.

**Flojo / mejor.**
> Flojo: crear un proyecto de Firebase real «para probar» con datos reales.
> Mejor: trabajar siempre con emuladores y datos sintéticos.

## Tareas

1. **Lee el encargo.** `PLAN.md` y la transcripción. Escribe, con tus palabras y en cinco líneas, qué problema resuelves y para quién.
2. **Prepara tu repositorio** (fork o ZIP a repo propio) y **añade a tu profesor como colaborador**.
3. **Instala lo necesario:** Node.js, Firebase CLI y Docker. Algunos entornos del dominio educativo bloquean instalaciones en rutas estándar: anota qué ha pasado y cómo lo resolviste.
4. **Arranca los emuladores** con una aplicación mínima que escriba y lea un documento en Firestore.
5. **Elige tu agente** (el que prefieras: Claude Code, Gemini CLI, Codex u otro) y haz una prueba sencilla.
6. **Crea tu `docs/diario.md`** a partir de `plantillas/diario.md` y escribe la primera entrada: tu agente, cómo lo has instalado y los permisos que le has dado.
7. **Haz el primer commit** con un `README.md` mínimo.

## Entregables

- Tu repositorio con el profesor como colaborador.
- `README.md` mínimo, con el comando que arranca los emuladores.
- `docs/diario.md` con al menos una entrada.
- Una nota en el diario con el agente elegido, los permisos concedidos y por qué.

## Antes de pasar a la Fase 1

- [ ] Sé explicar con mis palabras qué hace cada una de las cinco piezas.
- [ ] Mis emuladores arrancan y puedo leer y escribir en Firestore.
- [ ] Mi agente funciona y sé qué permisos tiene.
- [ ] Mi repositorio tiene Git y mi profesor puede verlo.
