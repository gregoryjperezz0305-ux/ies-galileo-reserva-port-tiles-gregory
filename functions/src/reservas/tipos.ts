export interface Franja {
  id: string;
  turno: "manana" | "tarde";
  etiqueta: string;
  horaInicio: string;
  horaFin: string;
  reservable: boolean;
  esRecreo: boolean;
  orden: number;
}

export type TipoReserva = "completo" | "parcial";
export type EstadoReserva = "confirmada" | "recogida" | "devuelta" | "cancelada" | "no_presentada";

/** Lo que una reserva en vigor ocupa en un hueco. */
export interface Ocupacion {
  carroId: string;
  tipo: TipoReserva;
  portatilIds: string[];
}

export interface EquipoEnHueco {
  id: string;
  nombre: string;
  situacion: "libre" | "reservado" | "prestado" | "mantenimiento";
}

export interface SituacionCarro {
  equipos: EquipoEnHueco[];
  total: number;
  libres: number;
  reservadoCompleto: boolean;
  completaPosible: boolean;
}
