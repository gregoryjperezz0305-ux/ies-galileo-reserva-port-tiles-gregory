// Reglas puras de reserva, con casos calculados a mano.
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  limpiarObservaciones,
  motivoFueraDePlazo,
  resolverSeleccion,
  sePuedeCancelar,
  situacionCarro
} from "../src/reservas/reglas";
import { hoyEnMadrid, inicioEnMadrid, sumarUnMes } from "../src/reservas/tiempo";
import { Franja } from "../src/reservas/tipos";
import * as web from "../../frontend/src/reservas.js";

const franjas: Franja[] = JSON.parse(
  fs.readFileSync(path.resolve(__dirname, "../../data/franjas.json"), "utf8")
);
const franja = (id: string) => franjas.find((f) => f.id === id)!;

// 8 de diciembre de 2026 a las 09:00 en Madrid (UTC+1).
const AHORA = Date.UTC(2026, 11, 8, 8, 0);

describe("Pieza 3 · Catálogo de franjas (PLAN.md §4)", () => {
  it("tiene la mañana, la tarde, los recreos y la comida", () => {
    const horario = [...franjas]
      .sort((a, b) => a.orden - b.orden)
      .map((f) => `${f.id} ${f.horaInicio}-${f.horaFin}`);
    expect(horario).toEqual([
      "m1 08:15-09:05",
      "m2 09:10-10:00",
      "m3 10:05-10:55",
      "m-recreo 10:55-11:20",
      "m4 11:20-12:10",
      "m5 12:15-13:05",
      "m6 13:10-14:00",
      "m7 14:10-15:00",
      "comida 15:00-15:45",
      "t1 15:45-16:35",
      "t2 16:35-17:25",
      "t3 17:25-18:15",
      "t-recreo 18:15-18:35",
      "t4 18:35-19:25",
      "t5 19:25-20:15",
      "t6 20:15-21:05"
    ]);
  });

  it("solo la comida no es reservable y los recreos están marcados", () => {
    expect(franjas.filter((f) => !f.reservable).map((f) => f.id)).toEqual(["comida"]);
    expect(franjas.filter((f) => f.esRecreo).map((f) => f.id)).toEqual(["m-recreo", "t-recreo"]);
  });
});

describe("Pieza 3 · Fechas en Europe/Madrid", () => {
  it("convierte la hora local en un instante, en invierno y en verano", () => {
    expect(inicioEnMadrid("2026-12-10", "09:10")).toBe(Date.UTC(2026, 11, 10, 8, 10));
    expect(inicioEnMadrid("2026-06-10", "09:10")).toBe(Date.UTC(2026, 5, 10, 7, 10));
    // El día del cambio de hora (28 de marzo de 2027) ya es UTC+2 por la mañana.
    expect(inicioEnMadrid("2027-03-28", "08:15")).toBe(Date.UTC(2027, 2, 28, 6, 15));
  });

  it("«hoy» es el de Madrid, no el de UTC", () => {
    expect(hoyEnMadrid(Date.UTC(2026, 11, 8, 23, 30))).toBe("2026-12-09");
  });

  it("un mes vista es el mismo día del mes siguiente o su último día", () => {
    expect(sumarUnMes("2026-12-08")).toBe("2027-01-08");
    expect(sumarUnMes("2027-01-31")).toBe("2027-02-28");
    expect(sumarUnMes("2028-01-31")).toBe("2028-02-29");
    expect(sumarUnMes("2027-03-31")).toBe("2027-04-30");
  });

  it("la interfaz calcula los mismos límites que el servidor", () => {
    expect(web.hoyEnMadrid(Date.UTC(2026, 11, 8, 23, 30))).toBe("2026-12-09");
    for (const fecha of ["2026-12-08", "2027-01-31", "2028-01-31", "2027-03-31"]) {
      expect(web.sumarUnMes(fecha)).toBe(sumarUnMes(fecha));
    }
  });
});

describe("Pieza 3 · Ventana de reserva", () => {
  it("acepta desde la siguiente franja de hoy hasta el mismo día del mes siguiente", () => {
    expect(motivoFueraDePlazo("2026-12-08", franja("m2"), AHORA)).toBeNull();
    expect(motivoFueraDePlazo("2027-01-08", franja("m1"), AHORA)).toBeNull();
  });

  it("rechaza lo ya empezado, lo pasado y lo que supera un mes", () => {
    expect(motivoFueraDePlazo("2026-12-08", franja("m1"), AHORA)).toMatch(/empezado/);
    expect(motivoFueraDePlazo("2026-12-07", franja("t6"), AHORA)).toMatch(/empezado/);
    expect(motivoFueraDePlazo("2027-01-09", franja("m1"), AHORA)).toMatch(/2027-01-08/);
  });

  it("una franja que empieza justo ahora ya no se puede reservar", () => {
    const justo = inicioEnMadrid("2026-12-08", "09:10");
    expect(motivoFueraDePlazo("2026-12-08", franja("m2"), justo)).toMatch(/empezado/);
    expect(motivoFueraDePlazo("2026-12-08", franja("m2"), justo - 1)).toBeNull();
  });

  it("rechaza la franja de comida", () => {
    expect(motivoFueraDePlazo("2026-12-10", franja("comida"), AHORA)).toMatch(/no se puede reservar/);
  });
});

describe("Pieza 3 · Cancelación hasta 1 hora antes", () => {
  const inicio = inicioEnMadrid("2026-12-10", "09:10");
  const minuto = 60_000;

  it("permite con 60 minutos o más y rechaza por debajo", () => {
    expect(sePuedeCancelar("2026-12-10", "09:10", inicio - 61 * minuto)).toBe(true);
    expect(sePuedeCancelar("2026-12-10", "09:10", inicio - 60 * minuto)).toBe(true);
    expect(sePuedeCancelar("2026-12-10", "09:10", inicio - 60 * minuto + 1)).toBe(false);
    expect(sePuedeCancelar("2026-12-10", "09:10", inicio + minuto)).toBe(false);
  });

  it("la interfaz indica la hora límite", () => {
    expect(web.horaLimiteCancelacion("09:10")).toBe("08:10");
    expect(web.horaLimiteCancelacion("15:45")).toBe("14:45");
  });
});

// Carro de 15 equipos: el 14 en mantenimiento y el 15 prestado.
const equipos = Array.from({ length: 15 }, (_, i) => ({
  id: `B_${i + 1}`,
  carroId: "B",
  nombre: `B${i + 1}`,
  activo: true,
  estado: i === 13 ? "mantenimiento" : i === 14 ? "prestado" : "disponible"
}));
const parcial = (ids: string[]) => ({ carroId: "B", tipo: "parcial" as const, portatilIds: ids });

describe("Pieza 3 · Disponibilidad de un carro", () => {
  it("con 3 reservados quedan 10 libres y ya no admite carro completo", () => {
    const carro = situacionCarro("B", equipos, [parcial(["B_1", "B_2", "B_3"])]);
    expect([carro.libres, carro.total, carro.completaPosible]).toEqual([10, 15, false]);
    const situacion = (id: string) => carro.equipos.find((e) => e.id === id)!.situacion;
    expect([situacion("B_1"), situacion("B_4"), situacion("B_14"), situacion("B_15")]).toEqual([
      "reservado",
      "libre",
      "mantenimiento",
      "prestado"
    ]);
  });

  it("una reserva de carro completo no deja nada libre", () => {
    const carro = situacionCarro("B", equipos, [{ carroId: "B", tipo: "completo", portatilIds: [] }]);
    expect([carro.libres, carro.completaPosible, carro.reservadoCompleto]).toEqual([0, false, true]);
  });

  it("ordena los equipos por número, omite las bajas e ignora otros carros", () => {
    const carro = situacionCarro(
      "B",
      [...equipos, { id: "B_16", carroId: "B", nombre: "B16", activo: false, estado: "disponible" }],
      [{ carroId: "A", tipo: "completo", portatilIds: ["A_1"] }]
    );
    expect(carro.equipos.map((e) => e.nombre).slice(0, 3)).toEqual(["B1", "B2", "B3"]);
    expect([carro.total, carro.libres, carro.completaPosible]).toEqual([15, 13, true]);
  });

  it("un equipo reservado sigue ocupado aunque lo hayan movido de carro", () => {
    const carro = situacionCarro("B", equipos, [{ carroId: "A", tipo: "parcial", portatilIds: ["B_1"] }]);
    expect(carro.equipos[0].situacion).toBe("reservado");
    expect(carro.completaPosible).toBe(false);
  });
});

describe("Pieza 3 · Selección de equipos", () => {
  const conReserva = situacionCarro("B", equipos, [parcial(["B_1"])]);
  const sinReservas = situacionCarro("B", equipos, []);

  it("carro completo toma todos los equipos operativos", () => {
    const r = resolverSeleccion("completo", undefined, sinReservas);
    expect("portatilIds" in r && r.portatilIds).toHaveLength(13);
  });

  it("carro completo se rechaza si hay cualquier reserva en ese carro", () => {
    expect(resolverSeleccion("completo", undefined, conReserva)).toHaveProperty("motivo");
  });

  it("parcial acepta solo equipos libres de ese carro, sin repetidos", () => {
    expect(resolverSeleccion("parcial", ["B_2", "B_3"], conReserva)).toEqual({ portatilIds: ["B_2", "B_3"] });
    for (const mala of [[], ["B_1"], ["B_14"], ["B_15"], ["A_1"], ["B_2", "B_2"], "B_2", [7]]) {
      expect(resolverSeleccion("parcial", mala, conReserva)).toHaveProperty("motivo");
    }
  });
});

describe("Pieza 3 · Observaciones", () => {
  it("son opcionales, admiten 300 caracteres y rechazan 301", () => {
    expect(limpiarObservaciones(undefined)).toBe("");
    expect(limpiarObservaciones("x".repeat(300))).toHaveLength(300);
    expect(limpiarObservaciones("x".repeat(301))).toBeNull();
    expect(limpiarObservaciones({ toString: () => "x" })).toBeNull();
  });

  it("sustituye saltos de línea y caracteres de control; el HTML queda como texto", () => {
    expect(limpiarObservaciones(" <b>ok</b>\r\nBcc: x@ejemplo.invalid\t\u0000 ")).toBe(
      "<b>ok</b> Bcc: x@ejemplo.invalid"
    );
  });
});

describe("Pieza 3 · Aviso de incidencia en una reserva parcial", () => {
  const reserva = { tipo: "parcial", estado: "confirmada", carroId: "B", portatilIds: ["B_1", "B_2"] };

  it("señala los equipos que han dejado de estar operativos", () => {
    const ahora = [
      { id: "B_1", nombre: "B1", carroId: "B", activo: true, estado: "mantenimiento" },
      { id: "B_2", nombre: "B2", carroId: "B", activo: true, estado: "disponible" }
    ];
    expect(web.equiposConIncidencia(reserva, ahora)).toEqual(["B1"]);
    expect(web.equiposConIncidencia({ ...reserva, estado: "cancelada" }, ahora)).toEqual([]);
    expect(web.equiposConIncidencia({ ...reserva, tipo: "completo" }, ahora)).toEqual([]);
  });
});
