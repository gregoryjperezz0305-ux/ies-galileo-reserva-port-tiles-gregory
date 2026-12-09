// Reglas puras de préstamo al alumnado (sin Firestore, para poder probarlas a mano).
import { fechaValida } from "../reservas/tiempo";

export const ESTADOS_DEVOLUCION = ["optimas_condiciones", "pequenos_desperfectos", "no_apto"] as const;
export type EstadoDevolucion = (typeof ESTADOS_DEVOLUCION)[number];

export interface DatosAlumno {
  alumnoNombre: string;
  alumnoCurso: string;
  alumnoGrupo: string;
  alumnoTelefono: string;
}

const LIMITES: Record<keyof DatosAlumno, { max: number; nombre: string }> = {
  alumnoNombre: { max: 100, nombre: "el nombre del alumno" },
  alumnoCurso: { max: 30, nombre: "el curso" },
  alumnoGrupo: { max: 10, nombre: "el grupo" },
  alumnoTelefono: { max: 20, nombre: "el teléfono" }
};

/** Una sola línea, sin caracteres de control ni espacios de más. */
function textoLimpio(valor: unknown, max: number): string | null {
  if (typeof valor !== "string") return null;
  const limpio = valor.replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029\s]+/g, " ").trim();
  return limpio.length > 0 && limpio.length <= max ? limpio : null;
}

/** Móvil o fijo español de 9 cifras, guardado como «600 000 003». */
function telefonoEspanol(valor: string): string | null {
  const cifras = valor.replace(/\s+/g, "").replace(/^(\+34|0034)/, "");
  if (!/^[6789]\d{8}$/.test(cifras)) return null;
  return `${cifras.slice(0, 3)} ${cifras.slice(3, 6)} ${cifras.slice(6)}`;
}

/** Los motivos nunca repiten el dato recibido: son datos de un menor. */
export function validarAlumno(entrada: unknown): DatosAlumno | { motivo: string } {
  const datos = (entrada ?? {}) as Record<string, unknown>;
  const resultado = {} as DatosAlumno;
  for (const campo of Object.keys(LIMITES) as Array<keyof DatosAlumno>) {
    const { max, nombre } = LIMITES[campo];
    const valor = textoLimpio(datos[campo], max);
    if (valor === null) return { motivo: `Falta ${nombre} o es demasiado largo (máx. ${max}).` };
    resultado[campo] = valor;
  }
  const telefono = telefonoEspanol(resultado.alumnoTelefono);
  if (telefono === null) return { motivo: "El teléfono debe tener 9 cifras (p. ej. 600 000 000)." };
  resultado.alumnoTelefono = telefono;
  return resultado;
}

/**
 * Motivo de rechazo de las fechas, o null si valen. El equipo queda prestado desde
 * que se registra, así que el préstamo no puede haber terminado ya.
 */
export function motivoFechasPrestamo(fechaInicio: unknown, fechaFin: unknown, hoy: string): string | null {
  if (!fechaValida(fechaInicio) || !fechaValida(fechaFin)) {
    return "Las fechas de inicio y fin deben ser fechas válidas.";
  }
  if (fechaFin < fechaInicio) return "La fecha de fin no puede ser anterior a la de inicio.";
  if (fechaFin < hoy) return "Ese préstamo ya habría terminado: la fecha de fin está pasada.";
  return null;
}

export function estadoTrasDevolucion(estado: EstadoDevolucion): "disponible" | "mantenimiento" {
  return estado === "no_apto" ? "mantenimiento" : "disponible";
}

export function admitePrestamo(carro: { activo?: unknown; modo?: unknown } | undefined): boolean {
  return carro?.activo === true && (carro.modo === "prestamo" || carro.modo === "ambos");
}
