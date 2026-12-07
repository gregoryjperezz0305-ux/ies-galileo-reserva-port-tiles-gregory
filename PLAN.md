# Reserva y préstamo de portátiles — IES Galileo

Plan acordado con Soraya (coordinadora TIC). Última actualización: 2026-11-19.

## 1. Qué hace la aplicación

1. **Reserva (profesorado):** un profesor reserva un carro completo o portátiles sueltos de un carro, en una franja horaria.
2. **Préstamo (alumnado):** solo la coordinadora TIC registra el préstamo de un portátil, con fechas de inicio y fin.

## 2. Acceso

- Solo correos de Educacyl dados de alta por el desarrollador o por Soraya.
- Sin contraseña: código de un solo uso enviado al correo.
- Roles: **profesor**, **coordinadora TIC** (reservas + préstamos + inventario + usuarios), **admin** (desarrollador).
- Familias y alumnado no tienen acceso.

## 3. Inventario (base de datos viva)

- Carros y portátiles se añaden, quitan o modifican desde un panel. Un cuarto carro es solo darlo de alta.
- Cada carro tiene un modo configurable: reserva, préstamo o ambos. **El carro A admite préstamo y reserva** (confirmado por Soraya).
- Estado del portátil: **disponible**, **prestado**, **mantenimiento**. «Reservado» se calcula por franja a partir de las reservas.
- En mantenimiento no se puede reservar ni prestar.
- Inventario inicial recibido: **A «Biblioteca» 17 portátiles, B 15, C «Música» 23** (55 en total), en `data/inventario_inicial.csv`. Cada portátil tiene nombre, Nº de serie y Nº EDUCA. Faltan datos de algunos (9 de Música sin serie completa, 9 del carro A sin Nº EDUCA, B9 con EDUCA incompleto): se completarán desde el panel.
- «Carro completo» significa todos los portátiles del carro, sea cual sea su número.

## 4. Franjas horarias

Se muestra la hora lectiva entre paréntesis. Los recreos son franja reservable propia. La comida (15:00–15:45) no se puede reservar, en principio.

| Mañana | Horario | Tarde | Horario |
|---|---|---|---|
| 1.ª | 8:15–9:05 | 1.ª | 15:45–16:35 |
| 2.ª | 9:10–10:00 | 2.ª | 16:35–17:25 |
| 3.ª | 10:05–10:55 | 3.ª | 17:25–18:15 |
| Recreo | 10:55–11:20 | Recreo | 18:15–18:35 |
| 4.ª | 11:20–12:10 | 4.ª | 18:35–19:25 |
| 5.ª | 12:15–13:05 | 5.ª | 19:25–20:15 |
| 6.ª | 13:10–14:00 | 6.ª | 20:15–21:05 |
| 7.ª | 14:10–15:00 | | |

## 5. Reglas de reserva

| Regla | Comportamiento |
|---|---|
| Antelación | Hasta un mes vista |
| Carro completo | Bloquea el carro y todos sus portátiles en la franja |
| Reserva parcial | Portátiles concretos; el carro sigue disponible con los libres |
| Uso reiterado | La 4.ª semana seguida (mismo día y hora) sale un **aviso**. A la **5.ª semana seguida** no se permite reservar |
| Cancelación | Hasta 1 hora antes de la franja |
| Penalización | Si en sus **últimas 10 reservas** cancela o no se presenta a 5 o más, **1 semana sin poder reservar** |

## 6. Recogida, devolución y verificación de uso

Flujo presencial: el profesor pasa por Conserjería, recoge la llave y firma la hoja de préstamo; al terminar devuelve la llave y firma la devolución.

- **QR de recogida** (en Conserjería): el profesor lo escanea con su móvil y confirma «Recoger». Hasta 15 min después del inicio de la franja.
- **Liberación automática:** sin check-in a los 15 min, la reserva se libera y cuenta como **no presentado**.
- **No presentado:** suma al contador de cancelaciones (5 de las últimas 10 reservas canceladas o no presentadas = 1 semana sin reservar).
- **QR de devolución:** el profesor confirma la devolución y marca el estado (todo correcto o incidencia). Recuerda que los portátiles deben quedar conectados y cargando.
- **Devolución en mal estado:** la responsabilidad es del profesor que firmó. La incidencia queda en su historial y **Soraya decide caso por caso** si aplica un bloqueo; no es automático.
- **Incidencias técnicas:** enlace al formulario TIC de incidencias (https://forms.cloud.microsoft/e/ayUfBNis7v?origin=lprLink).
- La regla de la 5.ª semana seguida se revisará tras un periodo de uso, por si genera quejas.

## 7. Préstamos

- Soraya elige portátil y fechas; el portátil desaparece de la lista de disponibles.
- Datos del alumno: nombre, curso, grupo y teléfono de contacto.
- Al devolver se registra el estado: **óptimas condiciones**, **pequeños desperfectos** o **no apto** (pasa a mantenimiento).
- Aviso al acercarse la fecha de devolución (a concretar antelación).

## 8. Correos

- Remitente: `reservasportatiles@iesgalileo.es` (Jefatura de Estudios la creará). Mientras, cuenta de pruebas.
- Confirmación al reservar y recordatorio 24 h antes con normas de uso y devolución (texto definitivo: apartado «Parte 3: préstamo y devolución» aportado por Soraya, ver `docs/correo_reserva.md`).

## 9. Tecnología

Firebase (Firestore en tiempo real, Cloud Functions para códigos y recordatorios, Hosting) y envío por Google Workspace.

## 10. Pendiente de recibir

- Datos que faltan del inventario (series y Nº EDUCA), de Soraya.
- Cuenta de correo `reservasportatiles@iesgalileo.es`, que crea Jefatura de Estudios (se gestiona aparte).
