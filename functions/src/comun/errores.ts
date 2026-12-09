export type CodigoError = "invalid-argument" | "not-found" | "permission-denied" | "failed-precondition" | "aborted";

/** Error con un mensaje que se puede enseñar al usuario tal cual (nunca lleva datos personales). */
export class ErrorNegocio extends Error {
  constructor(readonly codigo: CodigoError, mensaje: string) {
    super(mensaje);
  }
}

/** Un identificador del cliente nunca puede cambiar la ruta del documento. */
export function identificador(valor: unknown, campo: string): string {
  if (typeof valor !== "string" || !/^[^/]{1,200}$/.test(valor) || /^(\.\.?|__.*__)$/.test(valor)) {
    throw new ErrorNegocio("invalid-argument", `Falta o no es válido: ${campo}.`);
  }
  return valor;
}
