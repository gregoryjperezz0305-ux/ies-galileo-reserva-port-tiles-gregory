const { onRequest } = require("firebase-functions/v2/https");
const { initializeApp } = require("firebase-admin/app");

initializeApp();

// Endpoint mínimo para validar que el emulador de Functions arranca en Fase 0.
exports.estadoEmulador = onRequest((req, res) => {
  res.json({
    ok: true,
    proyecto: "demo-reserva-portatiles",
    mensaje: "Emulador de Cloud Functions activo"
  });
});
