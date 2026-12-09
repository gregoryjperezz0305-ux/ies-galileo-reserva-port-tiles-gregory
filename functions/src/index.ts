import { CallableRequest, HttpsError, onCall, onRequest } from "firebase-functions/v2/https";
import { onSchedule } from "firebase-functions/v2/scheduler";
import { initializeApp, getApps } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { secretoOtp } from "./acceso/config";
import { enviarCodigoPorSmtp } from "./acceso/correo";
import {
  Dependencias,
  solicitarCodigo as solicitar,
  verificarCodigo as verificar
} from "./acceso/servicio";
import { ErrorNegocio } from "./comun/errores";
import { purgarDatosCaducados as purgar } from "./privacidad/purga";
import { enviarConfirmacion } from "./correos/servicio";
import { crearEnviadorSmtp } from "./correos/smtp";
import { crearPrestamo as prestar, devolverPrestamo as devolver } from "./prestamos/servicio";
import {
  cancelarReserva as cancelar,
  consultarDisponibilidad as consultar,
  crearReserva as crear
} from "./reservas/servicio";

if (getApps().length === 0) {
  initializeApp();
}

const MENSAJE_NEUTRO = "Si tu correo está autorizado, recibirás un código.";
const MENSAJE_RECHAZO =
  "Código incorrecto o caducado. Si han pasado 10 minutos o has fallado 5 veces, pide uno nuevo.";
// Suelo de respuesta para que el tiempo no delate qué correos están en la lista.
const RESPUESTA_MINIMA_MS = 1500;

function dependencias(): Dependencias {
  return {
    db: getFirestore(),
    secreto: secretoOtp(process.env),
    enviarCorreo: enviarCodigoPorSmtp,
    crearToken: (uid, claims) => getAuth().createCustomToken(uid, claims)
  };
}

export const estadoEmulador = onRequest((req, res) => {
  res.json({
    ok: true,
    proyecto: process.env.GCLOUD_PROJECT || "demo-reserva-portatiles",
    mensaje: "Emulador de Cloud Functions activo"
  });
});

export const solicitarCodigo = onCall(async (request) => {
  const deps = dependencias();
  await Promise.all([
    solicitar(deps, request.data?.email).catch(() => console.error("Fallo al solicitar un código de acceso")),
    new Promise((fin) => setTimeout(fin, RESPUESTA_MINIMA_MS))
  ]);
  return { mensaje: MENSAJE_NEUTRO };
});

export const verificarCodigo = onCall(async (request) => {
  const token = await verificar(dependencias(), request.data?.email, request.data?.codigo);
  if (!token) {
    throw new HttpsError("unauthenticated", MENSAJE_RECHAZO);
  }
  return { token };
});

/** Exige sesión y que la ficha siga activa con el rol del token, igual que firestore.rules. */
async function conSesion<T>(request: CallableRequest, accion: (uid: string) => Promise<T>): Promise<T> {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "Inicia sesión para continuar.");
  }
  const { uid, token } = request.auth;
  const ficha = (await getFirestore().collection("usuarios").doc(uid).get()).data();
  if (ficha?.activo !== true || ficha.rol !== token.rol) {
    throw new HttpsError("permission-denied", "Tu cuenta no está autorizada.");
  }
  try {
    return await accion(uid);
  } catch (error) {
    if (error instanceof ErrorNegocio) throw new HttpsError(error.codigo, error.message);
    throw error;
  }
}

export const consultarDisponibilidad = onCall((request) =>
  conSesion(request, () => consultar(getFirestore(), request.data?.fecha, request.data?.franjaId))
);

// El correo sale con la reserva ya guardada: si el SMTP falla, queda pendiente de reintento.
export const crearReserva = onCall((request) =>
  conSesion(request, async (uid) => {
    const resultado = await crear(getFirestore(), uid, request.data);
    const correo = await enviarConfirmacion(getFirestore(), resultado.reservaId, (m) => crearEnviadorSmtp()(m));
    return { ...resultado, correo };
  })
);

export const cancelarReserva = onCall((request) =>
  conSesion(request, async (uid) => {
    await cancelar(getFirestore(), uid, request.data?.reservaId);
    return { ok: true };
  })
);

// Solo coordinadora TIC o admin: el servicio lo vuelve a comprobar dentro de la transacción.
export const crearPrestamo = onCall((request) =>
  conSesion(request, (uid) => prestar(getFirestore(), uid, request.data))
);

export const devolverPrestamo = onCall((request) =>
  conSesion(request, async (uid) => {
    await devolver(getFirestore(), uid, request.data);
    return { ok: true };
  })
);

// Conservación limitada (docs/datos.md): cada noche se borra o anonimiza lo caducado.
// En los emuladores no se dispara sola (no hay Pub/Sub); su lógica se prueba en privacidad.emulator.test.ts.
export const purgarCaducados = onSchedule({ schedule: "every day 03:00", timeZone: "Europe/Madrid" }, async () => {
  const resultado = await purgar(getFirestore());
  console.log("Purga de datos caducados", resultado);
});
