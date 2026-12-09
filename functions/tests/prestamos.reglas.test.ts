// Reglas puras de préstamo al alumnado, con casos calculados a mano.
import { describe, expect, it } from "vitest";
import {
  admitePrestamo,
  estadoTrasDevolucion,
  motivoFechasPrestamo,
  validarAlumno
} from "../src/prestamos/reglas";
import * as web from "../../frontend/src/prestamos.js";

const alumno = {
  alumnoNombre: "Alumno Ficticio 03",
  alumnoCurso: "2º ESO",
  alumnoGrupo: "A",
  alumnoTelefono: "600 000 003"
};

describe("Pieza 4 · Datos del alumno", () => {
  it("acepta los datos del CSV sintético y normaliza el teléfono", () => {
    expect(validarAlumno(alumno)).toEqual(alumno);
    expect(validarAlumno({ ...alumno, alumnoTelefono: "600000003" })).toMatchObject({
      alumnoTelefono: "600 000 003"
    });
    expect(validarAlumno({ ...alumno, alumnoTelefono: "+34 600 000 003" })).toMatchObject({
      alumnoTelefono: "600 000 003"
    });
  });

  it("recorta espacios y deja el texto en una sola línea", () => {
    expect(validarAlumno({ ...alumno, alumnoNombre: "  Alumno\nFicticio 03 " })).toMatchObject({
      alumnoNombre: "Alumno Ficticio 03"
    });
  });

  it("rechaza campos vacíos, demasiado largos o de otro tipo", () => {
    for (const campo of ["alumnoNombre", "alumnoCurso", "alumnoGrupo", "alumnoTelefono"]) {
      expect(validarAlumno({ ...alumno, [campo]: "" })).toHaveProperty("motivo");
      expect(validarAlumno({ ...alumno, [campo]: "   " })).toHaveProperty("motivo");
      expect(validarAlumno({ ...alumno, [campo]: 7 })).toHaveProperty("motivo");
    }
    expect(validarAlumno({ ...alumno, alumnoNombre: "x".repeat(101) })).toHaveProperty("motivo");
    expect(validarAlumno({ ...alumno, alumnoCurso: "x".repeat(31) })).toHaveProperty("motivo");
    expect(validarAlumno({ ...alumno, alumnoGrupo: "x".repeat(11) })).toHaveProperty("motivo");
    expect(validarAlumno(undefined)).toHaveProperty("motivo");
  });

  it("solo admite teléfonos españoles de 9 cifras", () => {
    for (const telefono of ["60000000", "6000000031", "500 000 003", "600-abc-003", "+33 600 000 003"]) {
      expect(validarAlumno({ ...alumno, alumnoTelefono: telefono })).toHaveProperty("motivo");
    }
  });

  it("el motivo de rechazo no repite el dato del alumno", () => {
    const r = validarAlumno({ ...alumno, alumnoTelefono: "600 000 00X" });
    expect(JSON.stringify(r)).not.toContain("600 000 00X");
  });
});

describe("Pieza 4 · Fechas del préstamo (hoy = 2026-12-09)", () => {
  const HOY = "2026-12-09";

  it("acepta un préstamo de un solo día y uno que ya empezó", () => {
    expect(motivoFechasPrestamo("2026-12-09", "2026-12-09", HOY)).toBeNull();
    expect(motivoFechasPrestamo("2026-12-01", "2026-12-15", HOY)).toBeNull();
    expect(motivoFechasPrestamo("2026-12-20", "2027-01-20", HOY)).toBeNull();
  });

  it("rechaza fin anterior al inicio", () => {
    expect(motivoFechasPrestamo("2026-12-15", "2026-12-14", HOY)).toMatch(/fin/i);
  });

  it("rechaza un préstamo que ya habría terminado", () => {
    expect(motivoFechasPrestamo("2026-12-01", "2026-12-08", HOY)).toMatch(/terminado|pasad/i);
  });

  it("rechaza fechas mal escritas o imposibles", () => {
    expect(motivoFechasPrestamo("2026-02-30", "2026-12-15", HOY)).toMatch(/fecha/i);
    expect(motivoFechasPrestamo("2026-12-10", "15/12/2026", HOY)).toMatch(/fecha/i);
    expect(motivoFechasPrestamo(undefined, "2026-12-15", HOY)).toMatch(/fecha/i);
  });
});

describe("Pieza 4 · Estado del portátil y del carro", () => {
  it("solo «no apto» manda el equipo a mantenimiento", () => {
    expect(estadoTrasDevolucion("optimas_condiciones")).toBe("disponible");
    expect(estadoTrasDevolucion("pequenos_desperfectos")).toBe("disponible");
    expect(estadoTrasDevolucion("no_apto")).toBe("mantenimiento");
  });

  it("solo prestan los carros activos en modo préstamo o ambos", () => {
    expect(admitePrestamo({ activo: true, modo: "prestamo" })).toBe(true);
    expect(admitePrestamo({ activo: true, modo: "ambos" })).toBe(true);
    expect(admitePrestamo({ activo: true, modo: "reserva" })).toBe(false);
    expect(admitePrestamo({ activo: false, modo: "ambos" })).toBe(false);
    expect(admitePrestamo(undefined)).toBe(false);
  });
});

describe("Pieza 4 · Lógica de la pantalla de préstamos", () => {
  const carros = [
    { id: "A", nombre: "Biblioteca", modo: "ambos", activo: true },
    { id: "B", nombre: "B", modo: "reserva", activo: true },
    { id: "D", nombre: "D", modo: "prestamo", activo: false }
  ];
  const portatiles = [
    { id: "A_2", carroId: "A", nombre: "BIBLIO 2", estado: "disponible", activo: true },
    { id: "A_1", carroId: "A", nombre: "BIBLIO 1", estado: "disponible", activo: true },
    { id: "A_3", carroId: "A", nombre: "BIBLIO 3", estado: "mantenimiento", activo: true },
    { id: "A_4", carroId: "A", nombre: "BIBLIO 4", estado: "prestado", activo: true },
    { id: "A_5", carroId: "A", nombre: "BIBLIO 5", estado: "disponible", activo: false },
    { id: "B_1", carroId: "B", nombre: "B1", estado: "disponible", activo: true },
    { id: "D_1", carroId: "D", nombre: "D1", estado: "disponible", activo: true }
  ];

  it("ofrece solo equipos disponibles de carros que prestan, en orden", () => {
    expect(web.portatilesPrestables(carros, portatiles).map((p: { id: string }) => p.id)).toEqual(["A_1", "A_2"]);
  });

  it("marca los préstamos vencidos y los que vencen en 2 días", () => {
    expect(web.plazoPrestamo("2026-12-08", "2026-12-09")).toBe("vencido");
    expect(web.plazoPrestamo("2026-12-09", "2026-12-09")).toBe("proximo");
    expect(web.plazoPrestamo("2026-12-11", "2026-12-09")).toBe("proximo");
    expect(web.plazoPrestamo("2026-12-12", "2026-12-09")).toBe("en_plazo");
    expect(web.plazoPrestamo("2027-01-01", "2026-12-31")).toBe("proximo");
  });
});
