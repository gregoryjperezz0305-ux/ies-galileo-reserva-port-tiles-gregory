// Reglas del código de un solo uso. Lógica pura: sin Firestore, correo ni reloj propio.
import { createHmac, randomInt } from "node:crypto";

export const CADUCIDAD_MS = 10 * 60_000;
export const MAX_INTENTOS = 5;
export const ESPERA_REENVIO_MS = 60_000;
export const VENTANA_ENVIOS_MS = 60 * 60_000;
export const MAX_ENVIOS_POR_VENTANA = 5;

/** Tiempos en milisegundos desde época. */
export interface RegistroCodigo {
  codigoHash: string;
  caducaEn: number;
  intentos: number;
  used: boolean;
  createdAt: number;
  ventanaDesde: number;
  envios: number;
}

export function generarCodigo(azar: (max: number) => number = randomInt): string {
  return String(azar(1_000_000)).padStart(6, "0");
}

function hmac(secreto: string, texto: string): string {
  return createHmac("sha256", secreto).update(texto).digest("hex");
}

export function hashEmail(email: string, secreto: string): string {
  return hmac(secreto, `email:${email}`);
}

export function hashCodigo(email: string, codigo: string, secreto: string): string {
  return hmac(secreto, `codigo:${email}:${codigo}`);
}

export function puedeEnviar(previo: RegistroCodigo | undefined, ahora: number): boolean {
  if (!previo) return true;
  if (ahora - previo.createdAt < ESPERA_REENVIO_MS) return false;
  if (ahora - previo.ventanaDesde >= VENTANA_ENVIOS_MS) return true;
  return previo.envios < MAX_ENVIOS_POR_VENTANA;
}

export function evaluarIntento(
  registro: RegistroCodigo | undefined,
  hash: string,
  ahora: number
): { ok: boolean; cambios?: Partial<Pick<RegistroCodigo, "intentos" | "used">> } {
  if (!registro || registro.used || ahora > registro.caducaEn || registro.intentos >= MAX_INTENTOS) {
    return { ok: false };
  }
  // Se comparan dos HMAC: el tiempo de comparación no revela nada del código.
  if (registro.codigoHash === hash) {
    return { ok: true, cambios: { used: true } };
  }
  const intentos = registro.intentos + 1;
  return { ok: false, cambios: { intentos, used: intentos >= MAX_INTENTOS } };
}
