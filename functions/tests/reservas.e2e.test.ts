// Recorrido por las Functions de reserva (Auth + Functions + Firestore emulados). No usa correo.
import fs from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { deleteApp, initializeApp as initAdmin } from "firebase-admin/app";
import { getAuth as adminAuth } from "firebase-admin/auth";
import { getFirestore as adminFirestore } from "firebase-admin/firestore";
import { deleteApp as deleteClient, initializeApp } from "firebase/app";
import { connectAuthEmulator, getAuth, signInWithCustomToken, signOut } from "firebase/auth";
import { collection, connectFirestoreEmulator, getDocs, getFirestore, query, where } from "firebase/firestore";
import { connectFunctionsEmulator, getFunctions, httpsCallable } from "firebase/functions";
import { importarInventarioCsvEnFirestore, importarUsuariosCsvEnFirestore } from "../src/inventario/repositorio";
import { importarFranjas } from "../src/reservas/franjas";
import { hoyEnMadrid, sumarUnMes } from "../src/reservas/tiempo";

process.env.FIREBASE_AUTH_EMULATOR_HOST ||= "127.0.0.1:9099";
const PROJECT_ID = "demo-reserva-portatiles";
const leer = (ruta: string) => fs.readFileSync(path.resolve(__dirname, "../..", ruta), "utf8");

const admin = initAdmin({ projectId: PROJECT_ID }, "test-reservas-e2e");
const cliente = initializeApp({ projectId: PROJECT_ID, apiKey: "demo-api-key-solo-emulador" }, "reservas-e2e");
const auth = getAuth(cliente);
const db = getFirestore(cliente);
const functions = getFunctions(cliente);
connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
connectFirestoreEmulator(db, "127.0.0.1", 8080);
connectFunctionsEmulator(functions, "127.0.0.1", 5001);

const disponibilidad = httpsCallable<object, any>(functions, "consultarDisponibilidad");
const crear = httpsCallable<object, { reservaId: string }>(functions, "crearReserva");
const cancelar = httpsCallable<object, object>(functions, "cancelarReserva");

async function entrar(uid: string, rol: string) {
  await signInWithCustomToken(auth, await adminAuth(admin).createCustomToken(uid, { rol }));
}

// Dentro de la ventana se ejecute el día que se ejecute.
const fecha = sumarUnMes(hoyEnMadrid(Date.now()));
const hueco = { fecha, franjaId: "t2" };

describe("Pieza 3 · Reservas de extremo a extremo", () => {
  beforeAll(async () => {
    const adminDb = adminFirestore(admin);
    for (const nombre of ["reservas", "cerrojos"]) {
      const snap = await adminDb.collection(nombre).get();
      await Promise.all(snap.docs.map((d) => d.ref.delete()));
    }
    await importarUsuariosCsvEnFirestore(adminDb, leer("datos-sinteticos/usuarios.csv"), "test");
    await importarInventarioCsvEnFirestore(adminDb, leer("data/inventario_inicial.csv"), { actorUid: "test" });
    await importarFranjas(adminDb, JSON.parse(leer("data/franjas.json")), "test");
  });

  afterAll(async () => {
    await deleteClient(cliente);
    await deleteApp(admin);
  });

  it("sin sesión no se puede consultar ni reservar", async () => {
    await signOut(auth);
    for (const llamada of [disponibilidad(hueco), crear(hueco), cancelar({ reservaId: "x" })]) {
      await expect(llamada).rejects.toMatchObject({ code: "functions/unauthenticated" });
    }
  });

  it("un token con un rol que no es el de la ficha no sirve", async () => {
    await entrar("profesor01_ejemplo_invalid", "admin");
    await expect(disponibilidad(hueco)).rejects.toMatchObject({ code: "functions/permission-denied" });
  });

  it("el profesor reserva, ve solo lo suyo, choca con otro y cancela", async () => {
    await entrar("profesor01_ejemplo_invalid", "profesor");
    const { data } = await crear({ ...hueco, carroId: "B", tipo: "completo" });
    const mias = await getDocs(
      query(collection(db, "reservas"), where("uidProfesor", "==", "profesor01_ejemplo_invalid"))
    );
    expect(mias.docs.map((d) => d.id)).toEqual([data.reservaId]);
    await expect(getDocs(collection(db, "reservas"))).rejects.toMatchObject({ code: "permission-denied" });

    await entrar("profesor02_ejemplo_invalid", "profesor");
    await expect(crear({ ...hueco, carroId: "B", tipo: "completo" })).rejects.toMatchObject({
      code: "functions/aborted"
    });
    await expect(cancelar({ reservaId: data.reservaId })).rejects.toMatchObject({ code: "functions/not-found" });

    await entrar("profesor01_ejemplo_invalid", "profesor");
    await cancelar({ reservaId: data.reservaId });
    const carros = (await disponibilidad(hueco)).data.carros;
    expect(carros.find((c: { id: string }) => c.id === "B").reservadoCompleto).toBe(false);
  });
});
