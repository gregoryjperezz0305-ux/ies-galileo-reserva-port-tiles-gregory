// Reglas de reserva sin Firestore, para poder probar cada borde.
import { hoyEnMadrid, inicioEnMadrid, restarDias, sumarUnMes } from "./tiempo";
import { EquipoEnHueco, Franja, Ocupacion, SituacionCarro, TipoReserva } from "./tipos";

const ANTELACION_CANCELACION_MS = 60 * 60_000;
export const MAX_OBSERVACIONES = 300;

/** Motivo por el que ese día y franja no admiten reservas, o null si las admiten. */
export function motivoFueraDePlazo(
  fecha: string,
  franja: Pick<Franja, "horaInicio" | "reservable">,
  ahora: number
): string | null {
  if (!franja.reservable) return "Esa franja no se puede reservar.";
  if (inicioEnMadrid(fecha, franja.horaInicio) <= ahora) return "Esa franja ya ha empezado o ha pasado.";
  const limite = sumarUnMes(hoyEnMadrid(ahora));
  if (fecha > limite) return `Solo se puede reservar con un mes de antelación (hasta el ${limite}).`;
  return null;
}

export function sePuedeCancelar(fecha: string, horaInicio: string, ahora: number): boolean {
  return inicioEnMadrid(fecha, horaInicio) - ahora >= ANTELACION_CANCELACION_MS;
}

interface EquipoInventario {
  id: string;
  carroId: string;
  nombre: string;
  estado: string;
  activo?: boolean;
}

/** `ocupaciones` son las reservas en vigor de todos los carros en ese día y franja. */
export function situacionCarro(
  carroId: string,
  portatiles: EquipoInventario[],
  ocupaciones: Ocupacion[]
): SituacionCarro {
  const reservadoCompleto = ocupaciones.some((o) => o.carroId === carroId && o.tipo === "completo");
  // Por identificador, no por carro: un equipo movido de carro sigue comprometido.
  const reservados = new Set(ocupaciones.flatMap((o) => o.portatilIds));

  const equipos: EquipoEnHueco[] = portatiles
    .filter((p) => p.carroId === carroId && p.activo !== false)
    .sort((a, b) => a.nombre.localeCompare(b.nombre, "es", { numeric: true }))
    .map((p) => ({
      id: p.id,
      nombre: p.nombre,
      situacion:
        p.estado === "prestado" || p.estado === "mantenimiento"
          ? p.estado
          : reservadoCompleto || reservados.has(p.id)
            ? "reservado"
            : "libre"
    }));

  const libres = equipos.filter((e) => e.situacion === "libre").length;
  const hayReservas =
    ocupaciones.some((o) => o.carroId === carroId) || equipos.some((e) => e.situacion === "reservado");
  return {
    equipos,
    total: equipos.length,
    libres,
    reservadoCompleto,
    completaPosible: !hayReservas && libres > 0
  };
}

export function resolverSeleccion(
  tipo: TipoReserva,
  pedidos: unknown,
  carro: SituacionCarro
): { portatilIds: string[] } | { motivo: string } {
  const libres = new Set(carro.equipos.filter((e) => e.situacion === "libre").map((e) => e.id));

  if (tipo === "completo") {
    return carro.completaPosible
      ? { portatilIds: [...libres] }
      : { motivo: "El carro completo ya no está disponible en esa franja." };
  }

  if (!Array.isArray(pedidos) || pedidos.length === 0 || new Set(pedidos).size !== pedidos.length) {
    return { motivo: "Elige al menos un portátil, sin repetirlos." };
  }
  if (!pedidos.every((id) => libres.has(id))) {
    return { motivo: "Alguno de los portátiles elegidos ya no está disponible." };
  }
  return { portatilIds: pedidos as string[] };
}

/** Texto en una sola línea, o null si no es válido. */
export function limpiarObservaciones(valor: unknown): string | null {
  if (valor === undefined || valor === null) return "";
  if (typeof valor !== "string" || valor.length > MAX_OBSERVACIONES) return null;
  return valor.replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]+/g, " ").trim();
}

/** Las 3 semanas inmediatamente anteriores: mismo día de la semana, 7, 14 y 21 días antes. */
export function semanasAnteriores(fecha: string): string[] {
  return [7, 14, 21].map((dias) => restarDias(fecha, dias));
}

/**
 * La reserva sería la 4.ª semana seguida (o más) si hay reservas que cuentan en las 3
 * semanas anteriores. `fechasPrevias` son las del mismo docente y franja, ya filtradas.
 */
export function esCuartaSemanaSeguida(fecha: string, fechasPrevias: string[]): boolean {
  const previas = new Set(fechasPrevias);
  return semanasAnteriores(fecha).every((f) => previas.has(f));
}
