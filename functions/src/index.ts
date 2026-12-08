import { onRequest } from "firebase-functions/v2/https";
import { initializeApp, getApps } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { idUsuarioDesdeEmail } from "./inventario/repositorio";

if (getApps().length === 0) {
  initializeApp();
}

const db = getFirestore();

export const estadoEmulador = onRequest((req, res) => {
  res.json({
    ok: true,
    proyecto: process.env.GCLOUD_PROJECT || "demo-reserva-portatiles",
    mensaje: "Emulador de Cloud Functions activo"
  });
});

/**
 * Endpoint temporal exclusivo para pruebas locales en emulador antes de construir
 * la Pieza 2 (login por código OTP). Rechaza cualquier ejecución fuera de emulador.
 */
export const iniciarSesionEmulador = onRequest({ cors: true }, async (req, res) => {
  if (process.env.FUNCTIONS_EMULATOR !== "true") {
    res.status(403).json({ error: "Disponible únicamente en el emulador local." });
    return;
  }

  if (req.method !== "POST") {
    res.status(405).json({ error: "Método no permitido" });
    return;
  }

  const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
  if (!email) {
    res.status(400).json({ error: "Correo obligatorio" });
    return;
  }

  const docId = idUsuarioDesdeEmail(email);
  const userSnap = await db.collection("usuarios").doc(docId).get();
  if (!userSnap.exists || userSnap.data()?.activo !== true) {
    res.status(403).json({ error: "Correo no autorizado o inactivo" });
    return;
  }

  const data = userSnap.data()!;
  const customToken = await getAuth().createCustomToken(docId, {
    rol: data.rol,
    email: data.email
  });

  res.json({
    token: customToken,
    usuario: {
      uid: docId,
      email: data.email,
      nombre: data.nombre,
      rol: data.rol
    }
  });
});
