import fs from "node:fs";
import path from "node:path";
import { initializeApp, getApps } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import {
  importarInventarioCsvEnFirestore,
  importarUsuariosCsvEnFirestore
} from "../inventario/repositorio";

const PROJECT_ID = process.env.GCLOUD_PROJECT || "demo-reserva-portatiles";

async function ejecutarSemilla() {
  if (!process.env.FIRESTORE_EMULATOR_HOST) {
    throw new Error(
      "FIRESTORE_EMULATOR_HOST no está definido. Ejecuta este script únicamente contra los emuladores locales."
    );
  }

  if (getApps().length === 0) {
    initializeApp({ projectId: PROJECT_ID });
  }
  const db = getFirestore();

  const rutaInventario = path.resolve(__dirname, "../../../data/inventario_inicial.csv");
  const rutaUsuarios = path.resolve(__dirname, "../../../datos-sinteticos/usuarios.csv");

  const csvInventario = fs.readFileSync(rutaInventario, "utf8");
  const resInventario = await importarInventarioCsvEnFirestore(db, csvInventario, {
    modosPorDefecto: { A: "ambos" },
    actorUid: "semilla-local"
  });

  const csvUsuarios = fs.readFileSync(rutaUsuarios, "utf8");
  const resUsuarios = await importarUsuariosCsvEnFirestore(db, csvUsuarios, "semilla-local");

  console.log(
    JSON.stringify(
      {
        ok: true,
        proyecto: PROJECT_ID,
        carrosProcesados: resInventario.carrosProcesados,
        portatilesProcesados: resInventario.portatilesProcesados,
        incompletosCount: resInventario.incompletos.length,
        incompletos: resInventario.incompletos,
        erroresCsv: resInventario.errores,
        usuariosProcesados: resUsuarios.usuariosProcesados
      },
      null,
      2
    )
  );
}

ejecutarSemilla().catch((err) => {
  console.error("Error ejecutando semilla de inventario:", err);
  process.exit(1);
});
