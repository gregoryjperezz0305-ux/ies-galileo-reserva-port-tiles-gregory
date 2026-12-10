// Recorrido completo: Functions + Auth + Firestore emulados y Mailpit real (docker compose up -d).
import fs from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { deleteApp, initializeApp as initAdmin } from "firebase-admin/app";
import { getFirestore as adminFirestore } from "firebase-admin/firestore";
import { deleteApp as deleteClient, initializeApp } from "firebase/app";
import { connectAuthEmulator, getAuth, signInWithCustomToken } from "firebase/auth";
import { collection, connectFirestoreEmulator, doc, getDoc, getDocs, getFirestore } from "firebase/firestore";
import { connectFunctionsEmulator, getFunctions, httpsCallable } from "firebase/functions";
import { importarUsuariosCsvEnFirestore } from "../src/inventario/repositorio";

const PROJECT_ID = "demo-reserva-portatiles";
// En Docker Compose Mailpit está en otro contenedor: MAILPIT_API=http://mailpit:8025/api/v1
const MAILPIT = process.env.MAILPIT_API || "http://127.0.0.1:8025/api/v1";

const admin = initAdmin({ projectId: PROJECT_ID }, "test-acceso-e2e");
const cliente = initializeApp({ projectId: PROJECT_ID, apiKey: "demo-api-key-solo-emulador" });
const auth = getAuth(cliente);
const db = getFirestore(cliente);
const functions = getFunctions(cliente);
connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
connectFirestoreEmulator(db, "127.0.0.1", 8080);
connectFunctionsEmulator(functions, "127.0.0.1", 5001);

const solicitar = httpsCallable<{ email: string }, { mensaje: string }>(functions, "solicitarCodigo");
const verificar = httpsCallable<{ email: string; codigo: string }, { token: string }>(functions, "verificarCodigo");

async function correosPara(email: string): Promise<Array<{ ID: string; Subject: string }>> {
  const res = await fetch(`${MAILPIT}/search?query=${encodeURIComponent(`to:${email}`)}`);
  return (await res.json()).messages;
}

async function codigoRecibido(email: string): Promise<string> {
  const [mensaje] = await correosPara(email);
  const detalle = await (await fetch(`${MAILPIT}/message/${mensaje.ID}`)).json();
  return /\b\d{6}\b/.exec(detalle.Text)![0];
}

describe("Pieza 2 · Acceso de extremo a extremo", () => {
  beforeAll(async () => {
    await fetch(`${MAILPIT}/messages`, { method: "DELETE" }).catch(() => {
      throw new Error(`Mailpit no responde en ${MAILPIT}. Arráncalo con: npm run mail`);
    });
    const csv = fs.readFileSync(path.resolve(__dirname, "../../datos-sinteticos/usuarios.csv"), "utf8");
    await importarUsuariosCsvEnFirestore(adminFirestore(admin), csv, "test");
  });

  afterAll(async () => {
    await deleteClient(cliente);
    await deleteApp(admin);
  });

  it("responde igual a un correo autorizado y a uno que no lo está", async () => {
    const si = await solicitar({ email: "profesor02@ejemplo.invalid" });
    const no = await solicitar({ email: "desconocido@ejemplo.invalid" });
    expect(no.data).toEqual(si.data);
    expect(await correosPara("profesor02@ejemplo.invalid")).toHaveLength(1);
    expect(await correosPara("desconocido@ejemplo.invalid")).toHaveLength(0);

    const errorDe = (email: string) => verificar({ email, codigo: "abc" }).catch((e) => [e.code, e.message]);
    expect(await errorDe("desconocido@ejemplo.invalid")).toEqual(await errorDe("profesor02@ejemplo.invalid"));
  });

  it("el profesor entra con el código del correo y solo ve lo suyo", async () => {
    const email = "profesor01@ejemplo.invalid";
    await solicitar({ email });
    const { data } = await verificar({ email, codigo: await codigoRecibido(email) });
    const { user } = await signInWithCustomToken(auth, data.token);

    expect((await user.getIdTokenResult()).claims.rol).toBe("profesor");
    await expect(getDoc(doc(db, "usuarios", user.uid))).resolves.toBeDefined();
    await expect(getDocs(collection(db, "carros"))).resolves.toBeDefined();
    await expect(getDocs(collection(db, "usuarios"))).rejects.toMatchObject({ code: "permission-denied" });
    await expect(getDocs(collection(db, "prestamos"))).rejects.toMatchObject({ code: "permission-denied" });
  });
});
