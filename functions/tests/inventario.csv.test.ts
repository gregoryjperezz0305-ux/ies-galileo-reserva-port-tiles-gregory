import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parsearInventarioCsv } from "../src/inventario/csv";
import {
  validarCarroInput,
  validarPortatilInput,
  validarUsuarioInput
} from "../src/inventario/validadores";

const RUTA_CSV_INICIAL = path.resolve(__dirname, "../../data/inventario_inicial.csv");

describe("Pieza 1 · Parser CSV de inventario inicial", () => {
  it("parsea data/inventario_inicial.csv dinámicamente sin cifras fijas y detecta incompletos", () => {
    const contenido = fs.readFileSync(RUTA_CSV_INICIAL, "utf8");
    const resultado = parsearInventarioCsv(contenido, { A: "ambos" });

    expect(resultado.errores).toEqual([]);
    expect(resultado.carros.map((c) => c.id)).toEqual(["A", "B", "C"]);
    expect(resultado.carros.find((c) => c.id === "A")?.modo).toBe("ambos");
    expect(resultado.carros.find((c) => c.id === "B")?.modo).toBe("reserva");

    const filasNoVacias = contenido
      .trim()
      .split(/\r?\n/)
      .slice(1)
      .filter((l) => l.trim().length > 0);
    expect(resultado.portatiles).toHaveLength(filasNoVacias.length);

    const b9 = resultado.incompletos.find((item) => item.nombre === "CARRO B9");
    expect(b9).toBeDefined();
    expect(b9?.faltan).toContain("numeroEduca");

    const musica3 = resultado.incompletos.find((item) => item.nombre === "MÚSICA 3");
    expect(musica3).toBeDefined();
    expect(musica3?.faltan).toEqual(expect.arrayContaining(["numeroSerie", "numeroEduca"]));
  });

  it("admite nuevos carros (por ejemplo D) sin límite fijo y reporta filas malformadas", () => {
    const csvSintetico = [
      "carro,nombre,numero_serie,numero_educa,notas",
      "D,CARRO D1,SN-D001,ED-D001,",
      "D,CARRO D2,SN-D002,ED-D002,con funda",
      "FILA_SIN_COMAS"
    ].join("\n");

    const resultado = parsearInventarioCsv(csvSintetico, { D: "prestamo" });
    expect(resultado.carros).toEqual([
      expect.objectContaining({ id: "D", modo: "prestamo", activo: true })
    ]);
    expect(resultado.portatiles).toHaveLength(2);
    expect(resultado.errores).toHaveLength(1);
    expect(resultado.errores[0].linea).toBe(4);
  });
});

describe("Pieza 1 · Validadores de carros, portátiles y usuarios", () => {
  it("valida modos de carro y rechaza caracteres de control en nombres", () => {
    expect(() =>
      validarCarroInput({ id: "D", nombre: "Carro D", modo: "reserva", activo: true })
    ).not.toThrow();

    expect(() =>
      validarCarroInput({ id: "D", nombre: "Carro\r\nD", modo: "reserva", activo: true })
    ).toThrow();

    expect(() =>
      validarCarroInput({ id: "D", nombre: "Carro D", modo: "otro" as never, activo: true })
    ).toThrow();
  });

  it("acepta 300 caracteres en notas, rechaza 301 y conserva texto XSS como dato plano", () => {
    const exacto300 = "x".repeat(300);
    const exceso301 = "x".repeat(301);

    const valido = validarPortatilInput({
      carroId: "A",
      nombre: "BIBLIO 1",
      numeroSerie: "SN-1",
      numeroEduca: "ED-1",
      estado: "disponible",
      notas: exacto300
    });
    expect(valido.notas).toHaveLength(300);

    expect(() =>
      validarPortatilInput({
        carroId: "A",
        nombre: "BIBLIO 1",
        numeroSerie: "SN-1",
        numeroEduca: "ED-1",
        estado: "disponible",
        notas: exceso301
      })
    ).toThrow();

    const conXss = validarPortatilInput({
      carroId: "A",
      nombre: "BIBLIO 1",
      numeroSerie: "SN-1",
      numeroEduca: "ED-1",
      estado: "mantenimiento",
      notas: "<script>alert('xss')</script> \"comillas\""
    });
    expect(conXss.notas).toContain("<script>");

    expect(() =>
      validarPortatilInput({
        carroId: "A",
        nombre: "BIBLIO\0",
        numeroSerie: "SN-1",
        numeroEduca: "ED-1",
        estado: "disponible",
        notas: ""
      })
    ).toThrow();
  });

  it("normaliza correos a minúsculas y valida roles permitidos", () => {
    const usuario = validarUsuarioInput({
      email: "  Profesor01@Ejemplo.Invalid ",
      nombre: "Ana Lorente",
      rol: "profesor",
      activo: true
    });
    expect(usuario.email).toBe("profesor01@ejemplo.invalid");

    expect(() =>
      validarUsuarioInput({
        email: "correo-invalido",
        nombre: "Ana",
        rol: "profesor",
        activo: true
      })
    ).toThrow();
  });
});
