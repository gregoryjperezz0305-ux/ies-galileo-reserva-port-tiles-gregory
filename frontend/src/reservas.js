// Lógica pura de las pantallas de reserva (sin DOM ni Firebase, para poder probarla).
// Es solo ayuda para el usuario: quien decide es el servidor.

export function hoyEnMadrid(ahora = Date.now()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Madrid",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(ahora);
}

export function sumarUnMes(fecha) {
  const [anio, mes, dia] = fecha.split("-").map(Number);
  const ultimo = new Date(Date.UTC(anio, mes + 1, 0)).getUTCDate();
  return new Date(Date.UTC(anio, mes, Math.min(dia, ultimo))).toISOString().slice(0, 10);
}

export function horaLimiteCancelacion(horaInicio) {
  const [h, m] = horaInicio.split(":");
  return `${String(Number(h) - 1).padStart(2, "0")}:${m}`;
}

// Equipos de una reserva parcial vigente que ya no se pueden usar.
export function equiposConIncidencia(reserva, portatiles) {
  if (reserva.tipo !== "parcial" || reserva.estado !== "confirmada") return [];
  return reserva.portatilIds
    .map((id) => portatiles.find((p) => p.id === id) ?? { id, nombre: id })
    .filter((p) => p.activo !== true || p.estado !== "disponible" || p.carroId !== reserva.carroId)
    .map((p) => p.nombre);
}

// "AAAA-MM-DD HH:mm" en Madrid: se compara como texto.
export function ahoraEnMadrid(ahora = Date.now()) {
  const hora = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Madrid",
    hourCycle: "h23",
    hour: "2-digit",
    minute: "2-digit"
  }).format(ahora);
  return `${hoyEnMadrid(ahora)} ${hora}`;
}

// Mismo texto que el correo (functions/src/correos/confirmacion.ts).
export const AVISO_4_SEMANAS =
  "Aviso: es la 4.ª semana seguida que reservas este mismo día y franja. " +
  "Según las normas del centro, a la 5.ª semana seguida no se podrá reservar.";
