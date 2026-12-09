# Especificación técnica y funcional · Reserva y préstamo de portátiles

Documento rector del sistema para el proyecto del **IES Galileo** (`PLAN.md`), siguiendo desarrollo dirigido por especificación (**SDD**) y pruebas (**TDD**) en reglas de negocio y seguridad.

Los puntos abiertos o ambiguos en [`PLAN.md`](../PLAN.md) quedan fijados explícitamente con **`Decisión:`**.

---

## 1. Requisitos funcionales por pieza

### Pieza 1 · Inventario y administración

| ID | Requisito | Criterios de aceptación comprobables |
| --- | --- | --- |
| **R1.1** | Gestión viva de carros (`crear`, `editar`, `activar/desactivar`) | **Dado** un usuario `coordinadora_tic` o `admin`, **cuando** crea el carro «D» en modo `reserva`, **entonces** aparece inmediatamente en la lista de carros reservables sin desplegar ni modificar código. |
| **R1.2** | Modo configurable por carro (`reserva`, `prestamo`, `ambos`) | **Dado** el carro A en modo `ambos` y el carro B en modo `reserva`, **cuando** se abre la pantalla de Préstamos, **entonces** solo se ofrecen portátiles de carros con modo `prestamo` o `ambos`. |
| **R1.3** | Gestión viva de portátiles (`carroId`, `nombre`, `numeroSerie`, `numeroEduca`, `estado`, `notas`) | **Dado** un portátil `BIBLIO 4` pasado a estado `mantenimiento`, **cuando** un profesor consulta disponibilidad o la coordinadora intenta prestarlo, **entonces** no aparece como seleccionable. |
| **R1.4** | Carga inicial desde CSV (`data/inventario_inicial.csv`) con informe de incompletos | **Dado** el CSV de 55 portátiles, **cuando** se ejecuta la importación inicial (idempotente), **entonces** se crean los 3 carros (A: `ambos`, B: `reserva`, C: `reserva`), los 55 portátiles y se listan los equipos con `numeroSerie` o `numeroEduca` vacío o incompleto (p. ej. B9 y los 9 de Música/A). |
| **R1.5** | Gestión de usuarios autorizados y roles (`profesor`, `coordinadora_tic`, `admin`) | **Dado** un `admin` o `coordinadora_tic`, **cuando** da de alta `nuevo@ejemplo.invalid` con rol `profesor`, **entonces** ese correo puede solicitar código OTP; si se desactiva (`activo: false`), deja de poder iniciar sesión. **Decisión:** `coordinadora_tic` puede crear/editar usuarios con rol `profesor`, pero solo `admin` puede asignar o revocar el rol `admin`. |

### Pieza 2 · Acceso por código y roles

| ID | Requisito | Criterios de aceptación comprobables |
| --- | --- | --- |
| **R2.1** | Solicitud de código de un solo uso (OTP) sin fuga de existencia | **Dado** un correo cualquiera, **cuando** solicita acceso, **entonces** la UI muestra siempre el mismo mensaje neutro («Si tu correo está autorizado, recibirás un código»); si está autorizado y activo, se envía un código numérico de 6 dígitos al servidor de correo local (Mailpit). **Decisión:** mínimo 60 s entre envíos y máximo 5 códigos por hora y correo (si no, pedir otro código reiniciaría los intentos sin límite). La respuesta tarda como mínimo 1,5 s para que el tiempo no delate qué correos están en la lista. |
| **R2.2** | Validación segura de OTP (caducidad, un uso, límite de intentos) | **Dado** un OTP generado, **cuando** pasan >10 minutos, se introduce mal 5 veces seguidas o ya fue usado, **entonces** el acceso se rechaza con error claro y se invalida el código; **cuando** es válido, la Cloud Function emite un `Custom Token` de Firebase Auth con el `rol` en sus claims. **Decisión:** caducidad de 10 minutos y máximo 5 intentos por código. El mensaje de rechazo es único para todos los casos: distinguirlos revelaría si el correo está autorizado. |
| **R2.3** | Aislamiento estricto por rol | **Dado** un usuario autenticado con rol `profesor`, **cuando** intenta acceder a rutas o colecciones de `inventario`, `prestamos`, `usuarios` o `incidencias` ajenas, **entonces** tanto la interfaz como las `firestore.rules` deniegan la operación (`PERMISSION_DENIED`). **Decisión:** el profesorado sí puede *leer* `carros` y `portatiles` (lo necesita para reservar), pero no escribirlos ni abrir la pantalla de inventario. Las reglas exigen además que su ficha siga activa y con el rol del token. |

### Pieza 3 · Reservas y disponibilidad

| ID | Requisito | Criterios de aceptación comprobables |
| --- | --- | --- |
| **R3.1** | Franjas horarias como dato configurable | **Dado** el catálogo de franjas de `PLAN.md` §4 (mañana 1.ª–7.ª + recreo; tarde 1.ª–6.ª + recreo; comida 15:00–15:45 `reservable: false`), **cuando** el docente elige una fecha, **entonces** la franja de comida aparece bloqueada y las horas lectivas se muestran junto a su etiqueta. **Decisión:** el horario está en `data/franjas.json`; `npm run seed` lo carga en `franjas` y nunca pisa lo ya cambiado. |
| **R3.2** | Ventana temporal de reserva (no pasado, máximo 1 mes vista) | **Dado** `hoy` en zona `Europe/Madrid`, **cuando** se intenta reservar en una fecha/franja ya iniciada o posterior a `hoy + 1 mes de calendario`, **entonces** la petición se rechaza con motivo explícito. **Decisión:** «un mes vista» significa el mismo día del mes siguiente (p. ej. del 8 de diciembre al 8 de enero inclusive; si el mes siguiente tiene menos días, su último día). |
| **R3.3** | Reserva de carro completo vs. parcial y exclusión de equipos no disponibles | **Dado** un carro con 15 portátiles (1 en `mantenimiento` y 1 `prestado`), **cuando** el profesor A reserva 3 portátiles concretos en una franja, **entonces** el profesor B sigue viendo el carro disponible con los 10 restantes; **cuando** el profesor A reserva «carro completo», **entonces** ningún otro profesor puede reservar ni un portátil de ese carro en esa franja. **Decisión:** «carro completo» exige que no haya ninguna reserva en ese carro y franja, anota los equipos operativos en ese momento y bloquea el carro entero, incluidos los que se añadan después. Puede reservar cualquier rol. |
| **R3.4** | Control atómico de concurrencia (sin doble reserva) | **Dado** el último portátil libre o un carro disponible en una franja, **cuando** dos usuarios envían simultáneamente una solicitud de reserva solapada, **entonces** la transacción de Firestore acepta exactamente una y rechaza la segunda indicando conflicto de disponibilidad. **Decisión:** las reservas solo las escriben las Functions; la transacción lee y escribe además un documento testigo `cerrojos/{fecha}_{franjaId}_{carroId}`. |
| **R3.5** | «Mis reservas» y consulta de disponibilidad por franja | **Dado** un profesor autenticado, **cuando** abre «Mis reservas», **entonces** ve sus reservas futuras y pasadas con su estado, botones de acción permitidos y motivo si está bloqueado temporalmente. **Decisión:** si un portátil con reserva parcial futura pasa a `mantenimiento` o `prestado`, la reserva se marca con aviso de incidencia para que la coordinadora reasigne otro equipo libre. **Decisión:** como cada docente solo lee sus reservas, la disponibilidad la devuelve la Function `consultarDisponibilidad` sin nombres ni observaciones (se refresca al cambiar el hueco, al reservar o cancelar, al cambiar el inventario o con «Actualizar»). El aviso de incidencia no se guarda: se calcula al mostrar la reserva. |

### Pieza 4 · Préstamos al alumnado

| ID | Requisito | Criterios de aceptación comprobables |
| --- | --- | --- |
| **R4.1** | Alta de préstamo exclusiva de `coordinadora_tic` / `admin` | **Dado** un portátil en estado `disponible` perteneciente a un carro con `modo` `prestamo` o `ambos`, **cuando** la coordinadora registra un préstamo con alumno (`nombre`, `curso`, `grupo`, `teléfono`), `fechaInicio` y `fechaFin` (`fechaFin >= fechaInicio`), **entonces** el portátil pasa a `prestado` y deja de aparecer en reservas y préstamos disponibles. **Decisión:** el préstamo y el cambio del portátil los hace la Function `crearPrestamo` en una sola transacción; el equipo queda prestado desde que se registra, así que se admite un inicio futuro o pasado, pero no un fin anterior a hoy. Teléfono español de 9 cifras, guardado como «600 000 000». **Decisión:** `prestado` solo lo ponen y lo quitan préstamo y devolución: `firestore.rules` impide elegirlo, quitarlo o borrar un equipo prestado desde el inventario. |
| **R4.2** | Devolución con tres estados y paso automático a mantenimiento | **Dado** un préstamo activo, **cuando** la coordinadora registra devolución como `no_apto`, **entonces** el préstamo pasa a `devuelto` y el portátil pasa automáticamente a `mantenimiento` (no reservable ni prestable); si es `optimas_condiciones` o `pequenos_desperfectos`, el portátil vuelve a `disponible`. **Decisión:** lo hace la Function `devolverPrestamo` en una transacción; un préstamo ya devuelto no se puede devolver otra vez. |
| **R4.3** | Minimización de datos de menores en devolución | **Dado** un préstamo devuelto en `optimas_condiciones`, **cuando** se confirma la devolución, **entonces** se elimina el campo `alumnoTelefono` del documento de préstamo inmediatamente. **Decisión:** con `pequenos_desperfectos` o `no_apto` se conserva, por si hay que contactar con la familia. Ningún mensaje de error repite los datos del alumno. |

### Pieza 5 · Reglas de uso, check-in y correos

**Alcance mínimo obligatorio:**

| ID | Requisito | Criterios de aceptación comprobables |
| --- | --- | --- |
| **R5.1** | Aviso de uso reiterado en la 4.ª semana seguida | **Dado** un docente con reservas activas/completadas (no canceladas ni no presentadas) en el mismo día de la semana y misma `franjaId` las 3 semanas inmediatamente anteriores (hace 7, 14 y 21 días), **cuando** reserva la 4.ª semana seguida, **entonces** la reserva se crea y devuelve `aviso4Semanas: true` mostrando el aviso de `PLAN.md`. **Decisión:** se evalúa por `(uidProfesor, diaSemana, franjaId)` con saltos exactos de 7 días independientemente del carro. **Decisión:** cuentan `confirmada`, `recogida` y `devuelta`; la búsqueda se hace dentro de la transacción de la reserva. En el nivel mínimo también avisa la 5.ª semana o más (el bloqueo es R5.4). |
| **R5.2** | Cancelación hasta 1 hora antes | **Dado** una reserva `confirmada`, **cuando** el docente intenta cancelarla faltando ≥60 minutos para el inicio de la franja, **entonces** pasa a `cancelada` y libera los equipos; si faltan ≤59 minutos, la cancelación se rechaza. **Decisión:** se construye ya en la Pieza 3. Solo cancela quien hizo la reserva. |
| **R5.3** | Correo de confirmación al reservar | **Dado** una reserva creada con éxito, **cuando** finaliza la transacción, **entonces** se envía un correo con el texto de [`docs/correo_reserva.md`](correo_reserva.md) al servidor local (Mailpit) escapando cualquier campo de usuario; si falla el SMTP, **la reserva se mantiene guardada** y se registra `pendiente_reintento` en `correos_log`. **Decisión:** el texto de las normas vive en `functions/src/correos/normas.ts` y una prueba comprueba que coincide con el documento; los QR se omiten hasta R5.6. El asunto solo lleva fecha y franja. Se escapan también los nombres del inventario. En `correos_log` el id es `{reservaId}_confirmacion`, no se reenvía lo ya enviado y `ultimoError` guarda solo el código del fallo, nunca su mensaje (puede llevar direcciones). |

**Alcance de ampliación:**

| ID | Requisito | Criterios de aceptación comprobables |
| --- | --- | --- |
| **R5.4** | Bloqueo en la 5.ª semana seguida | **Dado** un docente con 4 semanas seguidas previas en el mismo día y franja, **cuando** intenta reservar la 5.ª semana seguida, **entonces** la reserva se rechaza salvo desbloqueo excepcional de la coordinadora. |
| **R5.5** | Penalización por cancelaciones/no presentados (5 de últimas 10) | **Dado** un docente cuyas últimas 10 reservas finalizadas/canceladas suman ≥5 en estado `cancelada` o `no_presentada`, **when** alcanza el 5.º evento, **entonces** se fija `bloqueadoHasta = ahora + 7 días` y no puede crear nuevas reservas hasta esa fecha. **Decisión:** cuenta tanto `cancelada` como `no_presentada` conforme a `PLAN.md` §5. |
| **R5.6** | Check-in/devolución por QR y liberación automática (+15 min) | **Dado** una reserva `confirmada`, **cuando** el profesor escanea el QR de recogida hasta 15 min después del inicio de la franja, **entonces** pasa a `recogida`; si no hace check-in a los +15 min, una tarea programada la pasa a `no_presentada` y libera los equipos. Al escanear el QR de devolución marca `ok` o `incidencia` (quedando registrada para revisión manual de Soraya). **Decisión:** el QR apunta a una ruta web autenticada (`/qr?accion=recoger|devolver&carro=...`) que valida al titular en esa franja. |
| **R5.7** | Recordatorio programado 24 h antes y aviso de fin de préstamo | **Dado** una reserva `confirmada` que empieza entre 23 y 25 horas después, **cuando** corre la función programada, **entonces** envía un único correo recordatorio (idempotente mediante `correos_log`) con las normas de `docs/correo_reserva.md`. **Decisión:** el aviso de préstamo al alumnado se dispara 48 h antes de `fechaFin` para la coordinadora TIC. |

---

## 2. Requisitos no funcionales

- **RNF1 · Privacidad:** Cero datos personales reales en el repositorio o entornos de prueba; sin contraseñas; prohibido registrar `email`, `nombre` o `alumnoTelefono` en logs o respuestas de error; eliminación del teléfono del alumno al devolver en buen estado.
- **RNF2 · Seguridad y control de acceso:** Autorización verificada tanto en Cloud Functions como en `firestore.rules` por `rol` y propiedad (`uid`); `observaciones` limitado a 300 caracteres y renderizado siempre como texto plano (`textContent` / escape HTML en correos); secretos exclusivamente en variables de entorno.
- **RNF3 · Trazabilidad:** Toda alta/baja/cambio de inventario, préstamo, incidencia o bloqueo registra `uid` autor y marca temporal del servidor (`serverTimestamp`).
- **RNF4 · Fiabilidad y tolerancia a fallos:** Las operaciones de reserva usan transacciones atómicas; un fallo en el envío SMTP nunca destruye una reserva confirmada ni corrompe contadores.
- **RNF5 · Rendimiento y operación local:** Consulta de disponibilidad en local en < 1 segundo; arranque completo con un comando en emuladores y empaquetado reproducible en `Dockerfile`.

---

## 3. Modelo de datos en Firestore

- **`usuarios/{uid}`**: `email` (string, único en minúsculas), `nombre` (string), `rol` (`'profesor'|'coordinadora_tic'|'admin'`), `activo` (boolean), `bloqueadoHasta` (timestamp|null), `createdAt` (timestamp), `updatedBy` (string).
- **`otp_codigos/{emailHash}`** *(solo servidor)*: `email` (string), `codigoHash` (string), `caducaEn` (timestamp), `intentos` (number), `used` (boolean), `createdAt` (timestamp), `ventanaDesde` (timestamp), `envios` (number). El identificador y `codigoHash` son HMAC con `OTP_SECRET`.
- **`carros/{carroId}`**: `nombre` (string), `modo` (`'reserva'|'prestamo'|'ambos'`), `activo` (boolean), `orden` (number), `updatedAt` (timestamp), `updatedBy` (string).
- **`portatiles/{portatilId}`**: `carroId` (string), `nombre` (string), `numeroSerie` (string), `numeroEduca` (string), `estado` (`'disponible'|'prestado'|'mantenimiento'`), `notas` (string), `activo` (boolean), `updatedAt` (timestamp), `updatedBy` (string).
- **`franjas/{franjaId}`**: `turno` (`'manana'|'tarde'`), `etiqueta` (string), `horaInicio` (`'HH:mm'`), `horaFin` (`'HH:mm'`), `reservable` (boolean), `esRecreo` (boolean), `orden` (number).
- **`reservas/{reservaId}`**: `uidProfesor` (string), `profesorNombre` (string), `carroId` (string), `tipo` (`'completo'|'parcial'`), `portatilIds` (string[]), `fecha` (`'YYYY-MM-DD'`), `franjaId` (string), `estado` (`'confirmada'|'recogida'|'devuelta'|'cancelada'|'no_presentada'`), `observaciones` (string), `aviso4Semanas` (boolean), `createdAt` (timestamp), `canceladaAt` (timestamp|null), `checkInAt` (timestamp|null), `devolucionAt` (timestamp|null), `estadoDevolucion` (`'ok'|'incidencia'|null`).
- **`prestamos/{prestamoId}`**: `portatilId` (string), `carroId` (string), `alumnoNombre` (string), `alumnoCurso` (string), `alumnoGrupo` (string), `alumnoTelefono` (string|null), `fechaInicio` (`'YYYY-MM-DD'`), `fechaFin` (`'YYYY-MM-DD'`), `estado` (`'activo'|'devuelto'`), `estadoDevolucion` (`'optimas_condiciones'|'pequenos_desperfectos'|'no_apto'|null`), `registradoPorUid` (string), `devueltoPorUid` (string|null), `createdAt` (timestamp), `devueltoAt` (timestamp|null).
- **`incidencias/{incidenciaId}`**: `origen` (`'reserva'|'prestamo'|'manual'`), `referenciaId` (string), `portatilId` (string|null), `uidProfesor` (string|null), `descripcion` (string), `revisada` (boolean), `bloqueoAplicado` (boolean), `createdAt` (timestamp).
- **`cerrojos/{fecha}_{franjaId}_{carroId}`** *(solo servidor)*: `actualizado` (timestamp). Solo sirve para serializar reservas simultáneas.
- **`correos_log/{logId}`** *(solo servidor)*: `reservaId` (string), `tipo` (`'confirmacion'|'recordatorio_24h'|'aviso_devolucion'`), `estado` (`'enviado'|'pendiente_reintento'|'error'`), `intentos` (number), `ultimoError` (string|null), `createdAt` (timestamp), `enviadoAt` (timestamp|null).

---

## 4. Estados del portátil y de la reserva

### Portátil (`portatiles.estado`)
```text
                  [préstamo creado]
  disponible  ───────────────────────►  prestado
      ▲  ▲                                  │
      │  └──── [devolución OK / desp.] ─────┘
      │                                     │ [devolución "no_apto"]
      │ [reparado por TIC]                  ▼
      └──────────────────────────────  mantenimiento
```
*(«Reservado» nunca se guarda en `portatiles.estado`: se calcula por `(fecha, franjaId)` según las reservas activas `confirmada` o `recogida`.)*

### Reserva (`reservas.estado`)
```text
                  [QR recogida <= +15 min]          [QR devolución]
  confirmada  ────────────────────────────► recogida ──────────────► devuelta
      │
      ├── [cancelación >= 1 h antes] ─────► cancelada
      │
      └── [sin check-in a los +15 min] ───► no_presentada
```

---

## 5. Bocetos en texto de las pantallas

### Pantalla 1 · Reservar (`/reservar`)
```text
+-------------------------------------------------------------------+
| IES Galileo · Reservar portátiles      [Mis reservas] [Salir]     |
+-------------------------------------------------------------------+
| Fecha: [2026-12-10 v] (hasta 2027-01-08)                          |
| Franja: [Mañana · 2.ª (9:10-10:00) v]  (15:00-15:45 no reservable)|
+-------------------------------------------------------------------+
| Carro A «Biblioteca» (modo: ambos) · 14/17 libres                 |
|  ( ) Carro completo   (x) Portátiles sueltos:                     |
|  [x] BIBLIO 1   [ ] BIBLIO 2   [!] BIBLIO 3 (mantenimiento)       |
|  [P] BIBLIO 4 (prestado)   [R] BIBLIO 5 (reservado en franja)     |
|                                                                   |
| Observaciones (máx. 300 chars, sin datos de alumnos):             |
| [ Necesito ratones adicionales                                  ] |
|                                                                   |
| [!] Aviso: llevas 3 semanas seguidas en este hueco (4.ª aviso).   |
|                                          [ Confirmar reserva ]    |
+-------------------------------------------------------------------+
```

### Pantalla 2 · Mis reservas (`/mis-reservas`)
```text
+-------------------------------------------------------------------+
| Mis reservas · Ana Lorente (profesor)                             |
| Estado de uso: Sin bloqueos · 1 aviso de uso reiterado            |
+-------------------------------------------------------------------+
| Próximas                                                          |
| - 2026-12-10 · 2.ª (9:10-10:00) · Carro A: BIBLIO 1               |
|   Estado: Confirmada                    [Cancelar (hasta 8:10)]   |
|                                                                   |
| Historial reciente                                                |
| - 2026-12-03 · 2.ª (9:10-10:00) · Carro A completo                |
|   Estado: Devuelta (OK)                                           |
+-------------------------------------------------------------------+
```

### Pantalla 3 · Inventario y administración (`/inventario`, solo TIC / admin)
```text
+-------------------------------------------------------------------+
| Panel TIC · Inventario y usuarios    [Importar CSV inicial]       |
+-------------------------------------------------------------------+
| Carros:                                                           |
|  [A · Biblioteca | Modo: ambos v | Activo] [+ Añadir carro]       |
|                                                                   |
| Portátiles del Carro A:                     [+ Añadir portátil]   |
|  BIBLIO 1 | Serie: P2R...1767 | EDUCA: [Falta!] | [disponible v]  |
|  BIBLIO 3 | Serie: P2R...5777 | EDUCA: ED47...  | [mantenimiento] |
|                                                                   |
| Alertas de datos incompletos: 19 equipos sin Serie o EDUCA        |
+-------------------------------------------------------------------+
| Usuarios autorizados: [email] [nombre] [rol v] [Dar de alta]      |
+-------------------------------------------------------------------+
```

### Pantalla 4 · Préstamos al alumnado (`/prestamos`, solo TIC / admin)
```text
+-------------------------------------------------------------------+
| Préstamos al alumnado (Coordinadora TIC)                          |
+-------------------------------------------------------------------+
| Nuevo préstamo                                                    |
|  Portátil disponible (modos prestamo/ambos): [A · BIBLIO 2 v]     |
|  Alumno (nombre): [________________] Curso: [____] Grupo: [__]    |
|  Teléfono contacto: [___________]                                 |
|  Inicio: [2026-12-08]   Fin prevista: [2026-12-22]  [Registrar]   |
+-------------------------------------------------------------------+
| Préstamos activos                                                 |
| - BIBLIO 4 -> Alumno Ficticio 03 (2º ESO A) · Fin: 2026-12-15     |
|   Devolver: [Estado: óptimas / desperfectos / no apto v] [Cerrar] |
+-------------------------------------------------------------------+
```
*(La ruta de acceso `/login` muestra únicamente correo, envío de código OTP y verificación de 6 dígitos; la ruta `/qr` gestiona recogida y devolución de Conserjería con sesión activa.)*
