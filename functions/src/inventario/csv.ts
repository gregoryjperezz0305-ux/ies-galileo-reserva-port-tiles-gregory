import {
  Carro,
  ErrorCsv,
  ModoCarro,
  Portatil,
  PortatilIncompleto,
  ResultadoCsvInventario
} from "./tipos";
import { normalizarSlugId, validarPortatilInput } from "./validadores";

function parsearLineaCsv(linea: string): string[] {
  const campos: string[] = [];
  let actual = "";
  let enComillas = false;

  for (let i = 0; i < linea.length; i++) {
    const ch = linea[i];
    if (ch === '"') {
      if (enComillas && linea[i + 1] === '"') {
        actual += '"';
        i++;
      } else {
        enComillas = !enComillas;
      }
    } else if (ch === "," && !enComillas) {
      campos.push(actual.trim());
      actual = "";
    } else {
      actual += ch;
    }
  }
  campos.push(actual.trim());
  return campos;
}

export function parsearInventarioCsv(
  contenidoCsv: string,
  modosPorDefecto: Record<string, ModoCarro> = {}
): ResultadoCsvInventario {
  const limpio = contenidoCsv.replace(/^\uFEFF/, "");
  const lineas = limpio.split(/\r?\n/);

  const carrosMap = new Map<string, Carro>();
  const portatiles: Portatil[] = [];
  const incompletos: PortatilIncompleto[] = [];
  const errores: ErrorCsv[] = [];

  if (lineas.length === 0 || !lineas[0].trim()) {
    return { carros: [], portatiles: [], incompletos: [], errores: [{ linea: 1, motivo: "CSV vacío" }] };
  }

  for (let i = 1; i < lineas.length; i++) {
    const numeroLinea = i + 1;
    const raw = lineas[i].trim();
    if (!raw) continue;

    const cols = parsearLineaCsv(raw);
    if (cols.length < 4) {
      errores.push({
        linea: numeroLinea,
        motivo: "Se esperaban al menos 4 columnas (carro, nombre, numero_serie, numero_educa)"
      });
      continue;
    }

    const [carroRaw, nombreRaw, serieRaw, educaRaw, notasRaw = ""] = cols;

    try {
      const carroId = normalizarSlugId(carroRaw);
      if (!carroId) {
        throw new Error("Identificador de carro vacío");
      }

      if (!carrosMap.has(carroId)) {
        carrosMap.set(carroId, {
          id: carroId,
          nombre: `Carro ${carroId}`,
          modo: modosPorDefecto[carroId] ?? "reserva",
          activo: true,
          orden: carrosMap.size + 1
        });
      }

      const portatil = validarPortatilInput({
        carroId,
        nombre: nombreRaw,
        numeroSerie: serieRaw,
        numeroEduca: educaRaw,
        estado: "disponible",
        notas: notasRaw,
        activo: true
      });
      if (portatiles.some((p) => p.id === portatil.id)) {
        throw new Error(`Equipo repetido en el carro ${carroId}: ${portatil.nombre}`);
      }
      portatiles.push(portatil);

      const faltan: Array<"numeroSerie" | "numeroEduca"> = [];
      if (!portatil.numeroSerie || /serie.*incomplet/i.test(portatil.notas)) {
        faltan.push("numeroSerie");
      }
      if (!portatil.numeroEduca || /educa.*incomplet|sin\s*n[º°]?\s*educa/i.test(portatil.notas)) {
        faltan.push("numeroEduca");
      }
      if (faltan.length > 0) {
        incompletos.push({
          id: portatil.id,
          carroId: portatil.carroId,
          nombre: portatil.nombre,
          faltan,
          notas: portatil.notas
        });
      }
    } catch (err) {
      errores.push({
        linea: numeroLinea,
        motivo: err instanceof Error ? err.message : "Error desconocido al parsear fila"
      });
    }
  }

  return {
    carros: Array.from(carrosMap.values()),
    portatiles,
    incompletos,
    errores
  };
}
