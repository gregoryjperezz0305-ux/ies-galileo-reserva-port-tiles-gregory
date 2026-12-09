import { Firestore, Timestamp } from "firebase-admin/firestore";
import { idUsuarioDesdeEmail } from "../inventario/repositorio";
import { RolUsuario } from "../inventario/tipos";
import {
  CADUCIDAD_MS,
  evaluarIntento,
  generarCodigo,
  hashCodigo,
  hashEmail,
  puedeEnviar,
  RegistroCodigo,
  VENTANA_ENVIOS_MS
} from "./codigo";

export interface Dependencias {
  db: Firestore;
  secreto: string;
  enviarCorreo: (destino: string, codigo: string) => Promise<void>;
  crearToken: (uid: string, claims: { rol: RolUsuario }) => Promise<string>;
  ahora?: () => number;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function normalizarEmail(valor: unknown): string | null {
  if (typeof valor !== "string") return null;
  const email = valor.trim().toLowerCase();
  return email.length <= 254 && EMAIL_RE.test(email) ? email : null;
}

/** Devuelve el usuario solo si está en la lista, activo y con ese correo exacto. */
async function usuarioAutorizado(db: Firestore, email: string) {
  const uid = idUsuarioDesdeEmail(email);
  if (!uid) return null;
  const datos = (await db.collection("usuarios").doc(uid).get()).data();
  if (!datos || datos.activo !== true || datos.email !== email) return null;
  return { uid, rol: datos.rol as RolUsuario };
}

function aRegistro(datos: FirebaseFirestore.DocumentData | undefined): RegistroCodigo | undefined {
  if (!datos) return undefined;
  return {
    codigoHash: datos.codigoHash,
    caducaEn: datos.caducaEn.toMillis(),
    intentos: datos.intentos,
    used: datos.used,
    createdAt: datos.createdAt.toMillis(),
    ventanaDesde: datos.ventanaDesde.toMillis(),
    envios: datos.envios
  };
}

/**
 * No devuelve nada ni lanza errores según el correo: quien llama responde siempre lo mismo.
 */
export async function solicitarCodigo(deps: Dependencias, valorEmail: unknown): Promise<void> {
  const email = normalizarEmail(valorEmail);
  if (!email || !(await usuarioAutorizado(deps.db, email))) return;

  const ahora = deps.ahora?.() ?? Date.now();
  const codigo = generarCodigo();
  const codigoHash = hashCodigo(email, codigo, deps.secreto);
  const ref = deps.db.collection("otp_codigos").doc(hashEmail(email, deps.secreto));

  const guardado = await deps.db.runTransaction(async (tx) => {
    const previo = aRegistro((await tx.get(ref)).data());
    if (!puedeEnviar(previo, ahora)) return false;
    const mismaVentana = previo !== undefined && ahora - previo.ventanaDesde < VENTANA_ENVIOS_MS;
    // Sin el correo en claro: el id ya es su HMAC y nadie necesita leerlo de aquí.
    tx.set(ref, {
      codigoHash,
      caducaEn: Timestamp.fromMillis(ahora + CADUCIDAD_MS),
      intentos: 0,
      used: false,
      createdAt: Timestamp.fromMillis(ahora),
      ventanaDesde: Timestamp.fromMillis(mismaVentana ? previo.ventanaDesde : ahora),
      envios: mismaVentana ? previo.envios + 1 : 1
    });
    return true;
  });
  if (!guardado) return;

  try {
    await deps.enviarCorreo(email, codigo);
  } catch (error) {
    // Sin correo ni código en el log (RNF1).
    console.error("No se pudo enviar el código de acceso:", (error as { code?: string }).code ?? "error SMTP");
    // Se anula el código y se levanta la espera de reenvío.
    await ref.update({ used: true, createdAt: Timestamp.fromMillis(0) });
  }
}

/** Devuelve un custom token, o null ante cualquier fallo (sin distinguir el motivo). */
export async function verificarCodigo(
  deps: Dependencias,
  valorEmail: unknown,
  codigo: unknown
): Promise<string | null> {
  const email = normalizarEmail(valorEmail);
  if (!email || typeof codigo !== "string" || !/^\d{6}$/.test(codigo)) return null;

  const ref = deps.db.collection("otp_codigos").doc(hashEmail(email, deps.secreto));
  const hash = hashCodigo(email, codigo, deps.secreto);

  // Transacción: los intentos simultáneos no pueden saltarse el límite ni usar el código dos veces.
  const ok = await deps.db.runTransaction(async (tx) => {
    const registro = aRegistro((await tx.get(ref)).data());
    const resultado = evaluarIntento(registro, hash, deps.ahora?.() ?? Date.now());
    if (resultado.cambios) tx.update(ref, resultado.cambios);
    return resultado.ok;
  });
  if (!ok) return null;

  const usuario = await usuarioAutorizado(deps.db, email);
  return usuario ? deps.crearToken(usuario.uid, { rol: usuario.rol }) : null;
}
