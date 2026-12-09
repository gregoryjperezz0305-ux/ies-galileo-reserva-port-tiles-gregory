import {
  Carro,
  EstadoPortatil,
  ModoCarro,
  Portatil,
  RolUsuario,
  UsuarioAutorizado
} from "./tipos";

const MODOS_VALIDOS = new Set<ModoCarro>(["reserva", "prestamo", "ambos"]);
const ESTADOS_VALIDOS = new Set<EstadoPortatil>(["disponible", "prestado", "mantenimiento"]);
const ROLES_VALIDOS = new Set<RolUsuario>(["profesor", "coordinadora_tic", "admin"]);
const CONTROL_UNA_LINEA_RE = /[\u0000-\u001F\u007F]/;
const CONTROL_NOTAS_RE = /[\u0000\r]/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const MAX_LONGITUD_NOTAS = 300;

function exigirTextoUnaLinea(valor: unknown, campo: string, obligatorio = true): string {
  if (typeof valor !== "string") {
    throw new Error(`El campo ${campo} debe ser texto.`);
  }
  const limpio = valor.trim();
  if (obligatorio && limpio.length === 0) {
    throw new Error(`El campo ${campo} es obligatorio.`);
  }
  if (CONTROL_UNA_LINEA_RE.test(limpio)) {
    throw new Error(`El campo ${campo} contiene caracteres de control no permitidos.`);
  }
  return limpio;
}

export function normalizarSlugId(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

export function validarCarroInput(input: Partial<Carro>): Carro {
  const id = normalizarSlugId(exigirTextoUnaLinea(input.id ?? input.nombre, "id"));
  const nombre = exigirTextoUnaLinea(input.nombre ?? id, "nombre");
  if (!input.modo || !MODOS_VALIDOS.has(input.modo)) {
    throw new Error(`Modo de carro inválido: ${String(input.modo)}`);
  }
  const orden = typeof input.orden === "number" && Number.isFinite(input.orden) ? input.orden : 1;
  return {
    id,
    nombre,
    modo: input.modo,
    activo: input.activo ?? true,
    orden
  };
}

export function validarPortatilInput(input: Partial<Portatil>): Portatil {
  const carroId = normalizarSlugId(exigirTextoUnaLinea(input.carroId, "carroId"));
  const nombre = exigirTextoUnaLinea(input.nombre, "nombre");
  const numeroSerie = exigirTextoUnaLinea(input.numeroSerie ?? "", "numeroSerie", false);
  const numeroEduca = exigirTextoUnaLinea(input.numeroEduca ?? "", "numeroEduca", false);

  if (!input.estado || !ESTADOS_VALIDOS.has(input.estado)) {
    throw new Error(`Estado de portátil inválido: ${String(input.estado)}`);
  }

  const notasRaw = input.notas ?? "";
  if (typeof notasRaw !== "string") {
    throw new Error("El campo notas debe ser texto.");
  }
  if (CONTROL_NOTAS_RE.test(notasRaw)) {
    throw new Error("El campo notas contiene caracteres de control no permitidos.");
  }
  const notas = notasRaw.trim();
  if (notas.length > MAX_LONGITUD_NOTAS) {
    throw new Error(`El campo notas no puede superar ${MAX_LONGITUD_NOTAS} caracteres.`);
  }

  const id = input.id
    ? exigirTextoUnaLinea(input.id, "id")
    : `${carroId}_${normalizarSlugId(nombre)}`;

  return {
    id,
    carroId,
    nombre,
    numeroSerie,
    numeroEduca,
    estado: input.estado,
    notas,
    activo: input.activo ?? true
  };
}

export function validarUsuarioInput(input: Partial<UsuarioAutorizado>): UsuarioAutorizado {
  const email = exigirTextoUnaLinea(input.email, "email").toLowerCase();
  if (!EMAIL_RE.test(email)) {
    throw new Error(`Correo electrónico inválido: ${email}`);
  }
  const nombre = exigirTextoUnaLinea(input.nombre, "nombre");
  if (!input.rol || !ROLES_VALIDOS.has(input.rol)) {
    throw new Error(`Rol inválido: ${String(input.rol)}`);
  }

  return {
    id: input.id ? exigirTextoUnaLinea(input.id, "id") : undefined,
    email,
    nombre,
    rol: input.rol,
    activo: input.activo ?? true
  };
}

export function escaparHtml(texto: string): string {
  return texto
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
