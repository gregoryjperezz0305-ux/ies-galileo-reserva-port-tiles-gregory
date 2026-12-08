import { HttpsError, onCall, onRequest } from "firebase-functions/v2/https";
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
