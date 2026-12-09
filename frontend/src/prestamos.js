// Lógica pura de la pantalla de préstamos (sin DOM ni Firebase, para poder probarla).
// Es solo ayuda para la coordinadora: quien decide es el servidor.

const DIA_MS = 86_400_000;

// Equipos que se pueden prestar ahora: disponibles, de alta y de un carro activo que presta.
export function portatilesPrestables(carros, portatiles) {
  const prestan = new Set(
    carros.filter((c) => c.activo === true && (c.modo === "prestamo" || c.modo === "ambos")).map((c) => c.id)
  );
  return portatiles
    .filter((p) => p.activo === true && p.estado === "disponible" && prestan.has(p.carroId))
    .sort((a, b) => a.carroId.localeCompare(b.carroId) || a.nombre.localeCompare(b.nombre, "es", { numeric: true }));
}

// "vencido" si ya pasó la fecha de fin, "proximo" si vence en 2 días o menos.
export function plazoPrestamo(fechaFin, hoy) {
  const dias = (Date.parse(`${fechaFin}T00:00:00Z`) - Date.parse(`${hoy}T00:00:00Z`)) / DIA_MS;
  if (dias < 0) return "vencido";
  return dias <= 2 ? "proximo" : "en_plazo";
}
