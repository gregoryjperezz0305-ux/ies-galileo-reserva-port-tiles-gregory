// Lógica pura de la pantalla de inventario (sin DOM ni Firebase, para poder probarla).

export function normalizarSlug(texto) {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

// Debe coincidir con idUsuarioDesdeEmail del servidor.
export function idDesdeEmail(email) {
  return email.trim().toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
}

export function ordenParaCarro(id, carros) {
  const existente = carros.find((c) => c.id === id);
  if (existente) return existente.orden;
  return Math.max(0, ...carros.map((c) => c.orden || 0)) + 1;
}

export function nombreDuplicado(portatiles, { id, carroId, nombre }) {
  const clave = normalizarSlug(nombre);
  return portatiles.some(
    (p) => p.id !== id && p.carroId === carroId && normalizarSlug(p.nombre) === clave
  );
}
