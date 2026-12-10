// Recorrido de la confirmación por correo (Auth + Functions + Firestore emulados).
// La última prueba mira el buzón: necesita Mailpit (npm run mail).
import fs from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { deleteApp, initializeApp as initAdmin } from "firebase-admin/app";
import { getAuth as adminAuth } from "firebase-admin/auth";
import { getFirestore as adminFirestore } from "firebase-admin/firestore";
import { deleteApp as deleteClient, initializeApp } from "firebase/app";
import { connectAuthEmulator, getAuth, signInWithCustomToken } from "firebase/auth";
import { connectFirestoreEmulator, getFirestore } from "firebase/firestore";
import { connectFunctionsEmulator, getFunctions, httpsCallable } from "firebase/functions";
import { importarInventarioCsvEnFirestore, importarUsuariosCsvEnFirestore } from "../src/inventario/repositorio";
import { importarFranjas } from "../src/reservas/franjas";
import { hoyEnMadrid, sumarUnMes } from "../src/reservas/tiempo";

process.env.FIREBASE_AUTH_EMULATOR_HOST ||= "127.0.0.1:9099";
const PROJECT_ID = "demo-reserva-portatiles";
// En Docker Compose Mailpit está en otro contenedor: MAILPIT_API=http://mailpit:8025/api/v1
const MAILPIT = process.env.MAILPIT_API || "http://127.0.0.1:8025/api/v1";
const leer = (ruta: string) => fs.readFileSync(path.resolve(__dirname, "../..", ruta), "utf8");

const admin = initAdmin({ projectId: PROJECT_ID }, "test-uso-e2e");
const adminDb = adminFirestore(admin);
const cliente = initializeApp({ projectId: PROJECT_ID, apiKey: "demo-api-key-solo-emulador" }, "uso-e2e");
const auth = getAuth(cliente);
connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
connectFirestoreEmulator(getFirestore(cliente), "127.0.0.1", 8080);
const functions = getFunctions(cliente);
connectFunctionsEmulator(functions, "127.0.0.1", 5001);

type Respuesta = { reservaId: string; aviso4Semanas: boolean; correo: string };
const crear = httpsCallable<object, Respuesta>(functions, "crearReserva");

const PROFESORA = "profesor03_ejemplo_invalid";
const fecha = sumarUnMes(hoyEnMadrid(Date.now()));
const OBSERVACIONES = "<script>alert(1)</script> traer ratones";

describe("Pieza 5 · Confirmación de reserva de extremo a extremo", () => {
  let respuesta: Respuesta;

  beforeAll(async () => {
    for (const nombre of ["reservas", "cerrojos", "correos_log"]) {
      const snap = await adminDb.collection(nombre).get();
      await Promise.all(snap.docs.map((d) => d.ref.delete()));
    }
    await importarUsuariosCsvEnFirestore(adminDb, leer("datos-sinteticos/usuarios.csv"), "test");
    await importarInventarioCsvEnFirestore(adminDb, leer("data/inventario_inicial.csv"), { actorUid: "test" });
    await importarFranjas(adminDb, JSON.parse(leer("data/franjas.json")), "test");
    await fetch(`${MAILPIT}/messages`, { method: "DELETE" }).catch(() => undefined);
    await signInWithCustomToken(auth, await adminAuth(admin).createCustomToken(PROFESORA, { rol: "profesor" }));
    respuesta = (await crear({ fecha, franjaId: "t3", carroId: "C", tipo: "completo", observaciones: OBSERVACIONES }))
      .data;
  });

  afterAll(async () => {
    await deleteClient(cliente);
    await deleteApp(admin);
  });

  it("la reserva queda confirmada pase lo que pase con el correo, y se anota el envío", async () => {
    expect(respuesta.aviso4Semanas).toBe(false);
    expect((await adminDb.collection("reservas").doc(respuesta.reservaId).get()).data()?.estado).toBe("confirmada");
    const log = (await adminDb.collection("correos_log").doc(`${respuesta.reservaId}_confirmacion`).get()).data();
    expect(["enviado", "pendiente_reintento"]).toContain(log?.estado);
    expect(respuesta.correo).toBe(log?.estado);
  });

  it("el correo llega a Mailpit una sola vez, con las normas y el texto del usuario escapado", async () => {
    const busqueda = await fetch(`${MAILPIT}/search?query=${encodeURIComponent("to:profesor03@ejemplo.invalid")}`).catch(
      () => {
        throw new Error(`Mailpit no responde en ${MAILPIT}. Arráncalo con: npm run mail`);
      }
    );
    const { messages } = await busqueda.json();
    expect(messages).toHaveLength(1);
    const detalle = await (await fetch(`${MAILPIT}/message/${messages[0].ID}`)).json();
    expect(detalle.Subject).toContain(fecha);
    expect(detalle.HTML).not.toContain("<script>");
    expect(detalle.HTML).toContain("&lt;script&gt;");
    expect(detalle.Text).toContain("conectados y cargando");
  });
});
