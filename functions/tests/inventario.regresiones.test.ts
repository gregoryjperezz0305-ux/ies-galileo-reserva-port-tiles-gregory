import { describe, expect, it } from "vitest";
import { parsearInventarioCsv } from "../src/inventario/csv";
import { entornoSemilla } from "../src/scripts/entornoSemilla";
import {
  idDesdeEmail,
  nombreDuplicado,
  ordenParaCarro
} from "../../frontend/src/inventario.js";

describe("Regresión · semilla contra los emuladores ya arrancados", () => {
  it("usa el emulador local por defecto", () => {
    expect(entornoSemilla({})).toEqual({
      projectId: "demo-reserva-portatiles",
      firestoreHost: "127.0.0.1:8080"
    });
  });

  it("se niega a escribir en un proyecto no demo o en un host remoto", () => {
    expect(() => entornoSemilla({ GCLOUD_PROJECT: "centro-real" })).toThrow();
    expect(() => entornoSemilla({ FIRESTORE_EMULATOR_HOST: "firestore.googleapis.com:443" })).toThrow();
  });
});

describe("Regresión · altas repetidas", () => {
  it("una fila repetida del CSV se informa como error y no reemplaza a la primera", () => {
    const res = parsearInventarioCsv(
      ["carro,nombre,numero_serie,numero_educa,notas", "D,CARRO D1,SN-1,ED-1,", "D,Carro d1,SN-2,ED-2,"].join("\n")
    );
    expect(res.portatiles.map((p) => p.numeroSerie)).toEqual(["SN-1"]);
    expect(res.errores).toEqual([expect.objectContaining({ linea: 3 })]);
  });

  it("detecta otro portátil con el mismo nombre en el mismo carro", () => {
    const lista = [{ id: "A_BIBLIO_1", carroId: "A", nombre: "BIBLIO 1" }];
    expect(nombreDuplicado(lista, { id: "", carroId: "A", nombre: "biblio  1" })).toBe(true);
    expect(nombreDuplicado(lista, { id: "A_BIBLIO_1", carroId: "A", nombre: "BIBLIO 1" })).toBe(false);
    expect(nombreDuplicado(lista, { id: "", carroId: "B", nombre: "BIBLIO 1" })).toBe(false);
  });

  it("genera para el correo el mismo identificador que el servidor", () => {
    expect(idDesdeEmail(" Profesor.01@Ejemplo.Invalid ")).toBe("profesor_01_ejemplo_invalid");
  });
});

describe("Regresión · orden de los carros", () => {
  const carros = [{ id: "A", orden: 1 }, { id: "B", orden: 2 }, { id: "C", orden: 5 }];

  it("conserva el orden al editar y pone los nuevos al final", () => {
    expect(ordenParaCarro("A", carros)).toBe(1);
    expect(ordenParaCarro("D", carros)).toBe(6);
    expect(ordenParaCarro("A", [])).toBe(1);
  });
});
