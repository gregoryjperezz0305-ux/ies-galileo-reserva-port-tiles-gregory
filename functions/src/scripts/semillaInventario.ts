import fs from "node:fs";
import path from "node:path";
import { initializeApp, getApps } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import {
  importarInventarioCsvEnFirestore,
  importarUsuariosCsvEnFirestore
} from "../inventario/repositorio";
import { importarFranjas } from "../reservas/franjas";
import { entornoSemilla } from "./entornoSemilla";

// Uso: npm run seed [-- ruta/a/otro_inventario.csv]
// Necesita los emuladores ya arrancados (npm start): los datos viven en ellos.
async function ejecutarSemilla() {
  const { projectId, firestoreHost } = entornoSemilla(process.env);
  process.env.FIRESTORE_EMULATOR_HOST = firestoreHost;

  await fetch(`http://${firestoreHost}/`).catch(() => {
    throw new Error(`No hay emulador de Firestore en ${firestoreHost}. Arranca antes con: npm start`);
  });

  if (getApps().length === 0) {
    initializeApp({ projectId });
  }
  const db = getFirestore();

  const rutaInventario = process.argv[2]
    ? path.resolve(process.env.INIT_CWD || process.cwd(), process.argv[2])
    : path.resolve(__dirname, "../../../data/inventario_inicial.csv");
  const rutaUsuarios = path.resolve(__dirname, "../../../datos-sinteticos/usuarios.csv");

  const inventario = await importarInventarioCsvEnFirestore(db, fs.readFileSync(rutaInventario, "utf8"), {
    modosPorDefecto: { A: "ambos" },
    actorUid: "semilla-local"
  });
  const usuarios = await importarUsuariosCsvEnFirestore(
    db,
    fs.readFileSync(rutaUsuarios, "utf8"),
    "semilla-local"
  );

  const rutaFranjas = path.resolve(__dirname, "../../../data/franjas.json");
  const franjasCreadas = await importarFranjas(db, JSON.parse(fs.readFileSync(rutaFranjas, "utf8")), "semilla-local");

  console.log(JSON.stringify({ ok: true, proyecto: projectId, ...inventario, ...usuarios, franjasCreadas }, null, 2));
}

ejecutarSemilla().catch((err) => {
  console.error("Error ejecutando la semilla:", err.message);
  process.exit(1);
});
