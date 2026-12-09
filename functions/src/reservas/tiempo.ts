// Fechas del centro: siempre en Europe/Madrid, sea cual sea la zona del servidor.
const ZONA = "Europe/Madrid";

const partes = new Intl.DateTimeFormat("en-US", {
  timeZone: ZONA,
  hourCycle: "h23",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit"
});

function enMadrid(instante: number) {
  const p = Object.fromEntries(partes.formatToParts(instante).map((x) => [x.type, x.value]));
  return {
    fecha: `${p.year}-${p.month}-${p.day}`,
    comoUtc: Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute)
  };
}

export function hoyEnMadrid(ahora: number): string {
  return enMadrid(ahora).fecha;
}

export function fechaValida(valor: unknown): valor is string {
  if (typeof valor !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(valor)) return false;
  const instante = Date.parse(`${valor}T00:00:00Z`);
  return !Number.isNaN(instante) && new Date(instante).toISOString().startsWith(valor);
}

/** Mismo día del mes siguiente, o su último día si es más corto. */
export function sumarUnMes(fecha: string): string {
  const [anio, mes, dia] = fecha.split("-").map(Number);
  const ultimo = new Date(Date.UTC(anio, mes + 1, 0)).getUTCDate();
  return new Date(Date.UTC(anio, mes, Math.min(dia, ultimo))).toISOString().slice(0, 10);
}

/** Instante en el que son las `hora` (HH:mm) del día `fecha` en Madrid. */
export function inicioEnMadrid(fecha: string, hora: string): number {
  const deseado = Date.parse(`${fecha}T${hora}:00Z`);
  const desfase = (instante: number) => enMadrid(instante).comoUtc - instante;
  // Dos pasadas para acertar también en los días de cambio de hora.
  return deseado - desfase(deseado - desfase(deseado));
}

/** `fecha` menos `dias` días de calendario. */
export function restarDias(fecha: string, dias: number): string {
  return new Date(Date.parse(`${fecha}T00:00:00Z`) - dias * 86_400_000).toISOString().slice(0, 10);
}
