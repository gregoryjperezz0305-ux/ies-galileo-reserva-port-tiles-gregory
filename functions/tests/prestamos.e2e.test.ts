// Recorrido por las Functions de préstamo (Auth + Functions + Firestore emulados).
import fs from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { deleteApp, initializeApp as initAdmin } from "firebase-admin/app";
import { getAuth as adminAuth } from "firebase-admin/auth";
import { getFirestore as adminFirestore } from "firebase-admin/firestore";
import { deleteApp as deleteClient, initializeApp } from "firebase/app";
import { connectAuthEmulator, getAuth, signInWithCustomToken, signOut } from "firebase/auth";
import { collection, connectFirestoreEmulator, doc, getDoc, getDocs, getFirestore } from "firebase/firestore";
import { connectFunctionsEmulator, getFunctions, httpsCallable } from "firebase/functions";
import { importarInventarioCsvEnFirestore, importarUsuariosCsvEnFirestore } from "../src/inventario/repositorio";
import { hoyEnMadrid } from "../src/reservas/tiempo";

process.env.FIREBASE_AUTH_EMULATOR_HOST ||= "127.0.0.1:9099";
const PROJECT_ID = "demo-reserva-portatiles";
const leer = (ruta: string) => fs.readFileSync(path.resolve(__dirname, "../..", ruta), "utf8");

const admin = initAdmin({ projectId: PROJECT_ID }, "test-prestamos-e2e");
const cliente = initializeApp({ projectId: PROJECT_ID, apiKey: "demo-api-key-solo-emulador" }, "prestamos-e2e");
const auth = getAuth(cliente);
const db = getFirestore(cliente);
const functions = getFunctions(cliente);
connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
connectFirestoreEmulator(db, "127.0.0.1", 8080);
connectFunctionsEmulator(functions, "127.0.0.1", 5001);

const crear = httpsCallable<object, { prestamoId: string }>(functions, "crearPrestamo");
const devolver = httpsCallable<object, object>(functions, "devolverPrestamo");

async function entrar(uid: string, rol: string) {
  await signInWithCustomToken(auth, await adminAuth(admin).createCustomToken(uid, { rol }));
}

const hoy = hoyEnMadrid(Date.now());
const EQUIPO = "A_BIBLIO_1";
const entrada = {
  portatilId: EQUIPO,
  alumnoNombre: "Alumno Ficticio 05",
  alumnoCurso: "3º ESO",
  alumnoGrupo: "B",
  alumnoTelefono: "600 000 005",
  fechaInicio: hoy,
  fechaFin: hoy
};

describe("Pieza 4 · Préstamos de extremo a extremo", () => {
  beforeAll(async () => {
    const adminDb = adminFirestore(admin);
    const prestamos = await adminDb.collection("prestamos").get();
    await Promise.all(prestamos.docs.map((d) => d.ref.delete()));
    await importarUsuariosCsvEnFirestore(adminDb, leer("datos-sinteticos/usuarios.csv"), "test");
    await importarInventarioCsvEnFirestore(adminDb, leer("data/inventario_inicial.csv"), { actorUid: "test" });
    await adminDb.collection("carros").doc("A").update({ modo: "ambos", activo: true });
    await adminDb.collection("portatiles").doc(EQUIPO).update({ estado: "disponible", activo: true });
  });

  afterAll(async () => {
    await deleteClient(cliente);
    await deleteApp(admin);
  });

  it("sin sesión no se puede prestar ni devolver", async () => {
    await signOut(auth);
    await expect(crear(entrada)).rejects.toMatchObject({ code: "functions/unauthenticated" });
    await expect(devolver({ prestamoId: "x", estadoDevolucion: "no_apto" })).rejects.toMatchObject({
      code: "functions/unauthenticated"
    });
  });

  it("un profesor no puede prestar ni leer préstamos", async () => {
    await entrar("profesor01_ejemplo_invalid", "profesor");
    await expect(crear(entrada)).rejects.toMatchObject({ code: "functions/permission-denied" });
    await expect(getDocs(collection(db, "prestamos"))).rejects.toMatchObject({ code: "permission-denied" });
  });

  it("la coordinadora presta, lo ve en préstamos activos y lo devuelve no apto", async () => {
    await entrar("coordinadora_ejemplo_invalid", "coordinadora_tic");
    const { data } = await crear(entrada);
    expect((await getDoc(doc(db, "portatiles", EQUIPO))).data()?.estado).toBe("prestado");
    const lista = await getDocs(collection(db, "prestamos"));
    expect(lista.docs.map((d) => d.id)).toContain(data.prestamoId);

    await devolver({ prestamoId: data.prestamoId, estadoDevolucion: "no_apto" });
    expect((await getDoc(doc(db, "portatiles", EQUIPO))).data()?.estado).toBe("mantenimiento");
    expect((await getDoc(doc(db, "prestamos", data.prestamoId))).data()).toMatchObject({
      estado: "devuelto",
      estadoDevolucion: "no_apto"
    });
  });
});
