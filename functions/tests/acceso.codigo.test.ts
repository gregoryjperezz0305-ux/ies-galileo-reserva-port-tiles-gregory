import { describe, expect, it } from "vitest";
import {
  CADUCIDAD_MS,
  evaluarIntento,
  generarCodigo,
  hashCodigo,
  puedeEnviar,
  RegistroCodigo
} from "../src/acceso/codigo";
import { secretoOtp } from "../src/acceso/config";

const AHORA = Date.UTC(2026, 11, 8, 12, 0, 0);

function registro(cambios: Partial<RegistroCodigo> = {}): RegistroCodigo {
  return {
    codigoHash: "hash-bueno",
    caducaEn: AHORA + CADUCIDAD_MS,
    intentos: 0,
    used: false,
    createdAt: AHORA,
    ventanaDesde: AHORA,
    envios: 1,
    ...cambios
  };
}

describe("Pieza 2 · Código de un solo uso (lógica pura)", () => {
  it("genera siempre 6 dígitos, conservando los ceros iniciales", () => {
    for (let i = 0; i < 500; i++) expect(generarCodigo()).toMatch(/^\d{6}$/);
    expect(generarCodigo(() => 42)).toBe("000042");
  });

  it("el hash no contiene el código y depende del correo y del secreto", () => {
    const base = hashCodigo("a@ejemplo.invalid", "123456", "s1");
    expect(base).not.toContain("123456");
    expect(hashCodigo("a@ejemplo.invalid", "123456", "s1")).toBe(base);
    expect(hashCodigo("b@ejemplo.invalid", "123456", "s1")).not.toBe(base);
    expect(hashCodigo("a@ejemplo.invalid", "123456", "s2")).not.toBe(base);
  });

  it("dura 10 minutos justos y ni un milisegundo más", () => {
    const r = registro();
    expect(evaluarIntento(r, "hash-bueno", AHORA + CADUCIDAD_MS).ok).toBe(true);
    expect(evaluarIntento(r, "hash-bueno", AHORA + CADUCIDAD_MS + 1).ok).toBe(false);
  });

  it("es de un solo uso", () => {
    const primero = evaluarIntento(registro(), "hash-bueno", AHORA);
    expect(primero).toEqual({ ok: true, cambios: { used: true } });
    expect(evaluarIntento(registro({ used: true }), "hash-bueno", AHORA).ok).toBe(false);
  });

  it("admite el 5.º intento y se invalida con el 5.º fallo", () => {
    expect(evaluarIntento(registro({ intentos: 4 }), "hash-bueno", AHORA).ok).toBe(true);
    expect(evaluarIntento(registro({ intentos: 3 }), "malo", AHORA).cambios).toEqual({
      intentos: 4,
      used: false
    });
    expect(evaluarIntento(registro({ intentos: 4 }), "malo", AHORA).cambios).toEqual({
      intentos: 5,
      used: true
    });
  });

  it("sin registro no hay acceso", () => {
    expect(evaluarIntento(undefined, "hash-bueno", AHORA)).toEqual({ ok: false });
  });

  it("deja 60 s entre envíos y como máximo 5 por hora", () => {
    expect(puedeEnviar(undefined, AHORA)).toBe(true);
    expect(puedeEnviar(registro(), AHORA + 59_999)).toBe(false);
    expect(puedeEnviar(registro(), AHORA + 60_000)).toBe(true);
    expect(puedeEnviar(registro({ envios: 5 }), AHORA + 61_000)).toBe(false);
    expect(puedeEnviar(registro({ envios: 5 }), AHORA + 3_600_000)).toBe(true);
  });

  it("exige OTP_SECRET fuera del emulador", () => {
    expect(secretoOtp({ OTP_SECRET: "x".repeat(32) })).toBe("x".repeat(32));
    expect(secretoOtp({ FUNCTIONS_EMULATOR: "true" })).toBeTruthy();
    expect(() => secretoOtp({})).toThrow();
    expect(() => secretoOtp({ OTP_SECRET: "corto" })).toThrow();
  });
});
