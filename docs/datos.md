# Inventario, minimización y plan de datos sintéticos

Documento de la **Fase 1** (`guia/01-decision-y-riesgos.md`) para el proyecto de reserva y préstamo de portátiles del IES Galileo.

---

## 1. Inventario de datos de la aplicación

| Dato | De dónde sale | ¿Es personal? | ¿De menores o categoría especial? | Para qué se usa | ¿Es necesario? | Cuánto se conserva |
| --- | --- | --- | --- | --- | --- | --- |
| `email` del profesorado / TIC / admin | Alta por admin o coordinadora TIC | **Sí** | No | Autenticación por código (OTP) y envío de confirmación / recordatorio | **Sí** | Mientras el docente siga en activo en el centro (baja al finalizar curso si no continúa) |
| `nombre` del docente | Alta de usuario autorizado | **Sí** | No | Identificar al responsable en reservas, Conserjería y panel de gestión | **Sí** | Igual que el `email` autorizado |
| `rol` (`profesor`, `coordinadora_tic`, `admin`) | Asignado por admin o coordinadora TIC | **Sí** (asociado a `uid`) | No | Control de acceso en interfaz y reglas de Firestore | **Sí** | Mientras exista la cuenta |
| `uid` de Firebase Auth | Generado automáticamente por Firebase Auth | **Sí** (seudónimo) | No | Clave interna para enlazar reservas, cancelaciones e incidencias sin exponer el correo | **Sí** | Mientras exista la cuenta |
| Código OTP (`codigo_hash`, `caduca_en`, `intentos`, `usado`) | Generado por Cloud Function al pedir acceso | **Sí** (vinculado al `email`) | No | Validar el inicio de sesión de un solo uso | **Sí** | Se elimina o expira a los 10–15 minutos |
| Carros y portátiles (`carro`, `nombre`, `modo`, `numero_serie`, `numero_educa`, `estado`) | Carga inicial (`data/inventario_inicial.csv`) y panel TIC | **No** (equipos del centro) | No | Gestión de inventario vivo y cálculo de disponibilidad | **Sí** | Toda la vida útil del equipo |
| Franjas horarias (`turno`, `etiqueta`, `inicio`, `fin`, `reservable`) | Configuración del centro (`PLAN.md` §4) | **No** | No | Mostrar y validar huecos reservables | **Sí** | Curso escolar vigente |
| Reserva (`uid_profesor`, `fecha`, `franja`, `carro`, `portatiles`, `estado`, `created_at`) | Formulario del profesor | **Sí** | No | Evitar solapes, mostrar «mis reservas», calcular regla de 4/5 semanas y penalizaciones | **Sí** | Curso escolar vigente (para historial de uso y auditoría de curso) |
| Confirmación QR (`check_in_at`, `devolucion_at`, `estado_devolucion`) | Escaneo de QR en Conserjería | **Sí** (asociado a docente) | No | Liberación automática a los 15 min, control de «no presentado» y responsabilidad | **Sí** | Curso escolar vigente |
| `observaciones` de reserva o incidencia | Texto introducido por el docente o coordinadora | **Sí** (puede incluir datos o incidencias del docente) | No (salvo que escriban datos de terceros; se prohíbe en el aviso) | Anotar desperfectos técnicos o incidencias de entrega | **Opcional** (limitado a 300 caracteres) | Hasta resolución de la incidencia o fin de curso |
| Penalización (`bloqueado_hasta`, contador últimas 10 reservas) | Calculado por Cloud Function a partir de reservas | **Sí** (evalúa conducta laboral) | No | Aplicar bloqueo temporal de 1 semana tras ≥5 cancelaciones/no presentados en 10 reservas | **Sí** (regla de `PLAN.md`) | Solo ventana móvil de las últimas 10 reservas; el bloqueo expira en 7 días |
| Préstamo: `alumno_nombre`, `alumno_curso`, `alumno_grupo` | Coordinadora TIC al prestar un equipo | **Sí** | **Sí (alumnado menor de edad)** | Saber qué alumno tiene un equipo asignado y en qué aula localizarlo | **Sí** | Duración del préstamo + **30 días** tras devolución correcta *(hipótesis a confirmar)* |
| Préstamo: `alumno_telefono` | Coordinadora TIC al prestar un equipo | **Sí** | **Sí (dato de contacto de menor o familia)** | Contactar de urgencia si vence la fecha o falta un equipo | **Sí** | **Se borra en cuanto el equipo se devuelve en «óptimas condiciones»** (o al cerrar incidencia si hay desperfectos) *(hipótesis)* |
| Préstamo: `fecha_inicio`, `fecha_fin`, `estado_devolucion` | Coordinadora TIC | **Sí** (ligado al préstamo) | **Sí** (asociado al menor mientras exista vínculo) | Controlar disponibilidad del portátil y detectar equipos «no aptos» | **Sí** | Curso escolar (desvinculado de datos de contacto tras devolución) |
| Registros de envío de correo (`tipo`, `reserva_id`, `estado_envio`, `fecha`) | Cloud Functions | **Sí** (referencia indirecta) | No | Evitar envíos duplicados y diagnosticar fallos SMTP | **Sí** | 30 días *(hipótesis)* |
| Logs de aplicación (`funcion`, `error`, `timestamp`) | Cloud Functions / emuladores | **No** (si no incluyen `email`, `nombre` ni `telefono`) | No | Depuración técnica | **Sí** | 30 días |

---

## 2. Minimización aplicada

Para cumplir el principio de minimización del RGPD sin perder funcionalidad de `PLAN.md`:

1. **Datos eliminados o no recogidos:**
   - **Sin contraseñas:** acceso mediante OTP de un solo uso; no se almacenan hashes de contraseñas.
   - **Sin cuentas ni acceso de alumnado ni familias:** no se recogen correos de alumnos, DNI/NIE, dirección postal ni teléfono de progenitores diferenciado; solo un único teléfono de contacto operativo mientras dure el préstamo.
   - **Sin código OTP en claro:** en Firestore solo se guarda el hash del código y su fecha de caducidad, nunca el código legible.
   - **Sin datos personales en logs ni mensajes de error:** ni correos completos, ni nombres de menores ni teléfonos pueden volcarse a `console.log` o trazas de Functions.
2. **Reducción del tiempo de conservación en préstamos (menores):**
   - Una vez registrado el retorno en estado **óptimas condiciones**, el teléfono de contacto deja de ser necesario y debe suprimirse de inmediato.
   - Al terminar el curso escolar, los préstamos cerrados sin incidencias pendientes se purgan o anonimizan estadísticamente (conservando solo totales por carro/mes para memoria TIC, sin nombre ni teléfono).
3. **Campos libres acotados:**
   - `observaciones` y notas de incidencia se limitan en longitud (p. ej. 300 caracteres), con aviso expreso de no introducir nombres de alumnos ni datos de salud.

---

## 3. Plan de datos sintéticos

### Conjunto de datos ficticios en `datos-sinteticos/`
- [`datos-sinteticos/usuarios.csv`](../datos-sinteticos/usuarios.csv): 12 docentes (`profesor01`–`profesor12`), 1 coordinadora TIC (`coordinadora`) y 1 administrador (`admin`) con dominio reservado **`@ejemplo.invalid`** (RFC 2606) para impedir cualquier envío real por error.
- [`datos-sinteticos/alumnos.csv`](../datos-sinteticos/alumnos.csv): **15 alumnos inventados** (`Alumno Ficticio 01` a `Alumno Ficticio 15`) repartidos entre ESO, Bachillerato y DAW, con teléfonos ficticios en el rango `600 000 001`–`600 000 015`.
- [`data/inventario_inicial.csv`](../data/inventario_inicial.csv): inventario real de los 55 portátiles en 3 carros (A: 17, B: 15, C: 23). Al ser exclusivamente hardware (números de serie y EDUCA del centro, sin personas), sí puede usarse en desarrollo y pruebas.

### Datos sintéticos adicionales para las pruebas (Fases 2 y 3)
- Reservas sintéticas en emulador para cubrir: carro completo vs. parcial, solapes simultáneos, límite de 1 mes vista, 3/4/5 semanas seguidas en el mismo hueco, cancelación a 61 min y a 59 min, y 4/5 cancelaciones o «no presentados» sobre las últimas 10 reservas.
- Préstamos sintéticos con los tres estados de devolución (`óptimas condiciones`, `pequeños desperfectos`, `no apto`).
- Cargas adversas en `observaciones` (etiquetas `<script>`, comillas e intentos de inyección de prompts) para validar saneamiento y escape.

### Garantías para que nunca entre nada real en el repositorio ni al agente
1. **Reglas explícitas en [`GEMINI.md`](../GEMINI.md):** prohibición expresa de pegar o introducir correos `@educa.jcyl.es`, nombres reales de claustro/alumnado o teléfonos reales en código, prompts, pruebas o diario.
2. **Exclusión en Git (`.gitignore`):** `.env`, `.env.*` (salvo `.env.example`), exports de emuladores y logs de depuración nunca se versionan.
3. **Dominio y numeración seguros:** todos los correos de prueba usan `.invalid` y los teléfonos usan `600 000 0XX`, imposibles de confundir con datos reales.
4. **Servidor de correo local en desarrollo:** ningún correo sale a internet durante las pruebas.
