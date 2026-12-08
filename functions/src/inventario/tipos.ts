export type ModoCarro = "reserva" | "prestamo" | "ambos";
export type EstadoPortatil = "disponible" | "prestado" | "mantenimiento";
export type RolUsuario = "profesor" | "coordinadora_tic" | "admin";

export interface Carro {
  id: string;
  nombre: string;
  modo: ModoCarro;
  activo: boolean;
  orden: number;
}

export interface Portatil {
  id: string;
  carroId: string;
  nombre: string;
  numeroSerie: string;
  numeroEduca: string;
  estado: EstadoPortatil;
  notas: string;
  activo: boolean;
}

export interface UsuarioAutorizado {
  id?: string;
  email: string;
  nombre: string;
  rol: RolUsuario;
  activo: boolean;
}

export interface PortatilIncompleto {
  id: string;
  carroId: string;
  nombre: string;
  faltan: Array<"numeroSerie" | "numeroEduca">;
  notas: string;
}

export interface ErrorCsv {
  linea: number;
  motivo: string;
}

export interface ResultadoCsvInventario {
  carros: Carro[];
  portatiles: Portatil[];
  incompletos: PortatilIncompleto[];
  errores: ErrorCsv[];
}
