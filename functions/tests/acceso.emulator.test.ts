import fs from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { App, deleteApp, initializeApp } from "firebase-admin/app";
import { Firestore, getFirestore } from "firebase-admin/firestore";
import { Dependencias, solicitarCodigo, verificarCodigo } from "../src/acceso/servicio";
import { importarUsuariosCsvEnFirestore } from "../src/inventario/repositorio";

const RUTA_CSV_USUARIOS = path.resolve(__dirname, "../../datos-sinteticos/usuarios.csv");
const PROFE = "profesor01@ejemplo.invalid";

describe("Pieza 2 · Servicio de acceso contra Firestore Emulator", () => {
  let app: App;
  let db: Firestore;
  let reloj: number;
  let enviados: Array<{ destino: string; codigo: string }>;
  let deps: Dependencias;

  beforeAll(() => {
    app = initializeApp({ projectId: "demo-reserva-portatiles" }, "test-acceso");
    db = getFirestore(app);
  });

  beforeEach(async () => {
    for (const nombre of ["usuarios", "otp_codigos"]) {
      const snap = await db.collection(nombre).get();
      await Promise.all(snap.docs.map((d) => d.ref.delete()));
    }
    await importarUsuariosCsvEnFirestore(db, fs.readFileSync(RUTA_CSV_USUARIOS, "utf8"), "test");
    reloj = Date.UTC(2026, 11, 8, 12, 0, 0);
    enviados = [];
    deps = {
      db,
      secreto: "secreto-de-pruebas-0123456789abcdef",
      ahora: () => reloj,
      enviarCorreo: async (destino, codigo) => {
        enviados.push({ destino, codigo });
      },
      crearToken: async (uid, claims) => JSON.stringify({ uid, claims })
    };
  });

  afterAll(async () => {
    await deleteApp(app);
  });

  const otroCodigo = (codigo: string) => (codigo === "000000" ? "000001" : "000000");

  it.each([
    ["profesor01@ejemplo.invalid", "profesor"],
    ["coordinadora@ejemplo.invalid", "coordinadora_tic"],
    ["admin@ejemplo.invalid", "admin"]
  ])("%s entra con su código y recibe el rol %s", async (email, rol) => {
    await solicitarCodigo(deps, email);
    expect(enviados).toHaveLength(1);
    const token = await verificarCodigo(deps, email, enviados[0].codigo);
    expect(JSON.parse(token!).claims).toEqual({ rol });
  });

  it("normaliza mayúsculas y espacios del correo", async () => {
    await solicitarCodigo(deps, "  Profesor01@Ejemplo.Invalid ");
    expect(enviados[0].destino).toBe(PROFE);
    expect(await verificarCodigo(deps, "PROFESOR01@ejemplo.invalid", enviados[0].codigo)).toBeTruthy();
  });

  it("guarda el código solo como hash", async () => {
    await solicitarCodigo(deps, PROFE);
    const [doc] = (await db.collection("otp_codigos").get()).docs;
    expect(doc.id).not.toContain("profesor01");
    expect(JSON.stringify(doc.data())).not.toContain(enviados[0].codigo);
  });

  it("Fase 4 · el registro del código no guarda el correo en claro (minimización)", async () => {
    await solicitarCodigo(deps, PROFE);
    const [doc] = (await db.collection("otp_codigos").get()).docs;
    expect(JSON.stringify(doc.data()).toLowerCase()).not.toContain("profesor01");
    expect(doc.data()).not.toHaveProperty("email");
    // Sin ese campo el acceso sigue funcionando.
    expect(await verificarCodigo(deps, PROFE, enviados[0].codigo)).toBeTruthy();
  });

  it.each([
    "desconocido@ejemplo.invalid",
    "profesor.01@ejemplo.invalid",
    "no-es-un-correo",
    "profesor01@ejemplo.invalid\r\nBcc: externo@ejemplo.invalid"
  ])("no envía ni guarda nada para %j, sin lanzar error", async (email) => {
    await expect(solicitarCodigo(deps, email)).resolves.toBeUndefined();
    expect(enviados).toHaveLength(0);
    expect((await db.collection("otp_codigos").get()).size).toBe(0);
  });

  it("un correo que comparte identificador con otro no entra en su cuenta", async () => {
    // Los dos dan el id "profesor01_ejemplo_invalid"; solo el segundo es el de la ficha.
    await solicitarCodigo(deps, "profesor01@ejemplo-.invalid");
    expect(enviados).toHaveLength(0);
    await solicitarCodigo(deps, PROFE);
    expect(enviados).toHaveLength(1);
  });

  it("un usuario desactivado no recibe código, ni puede usar uno ya enviado", async () => {
    const ref = db.collection("usuarios").doc("profesor01_ejemplo_invalid");
    await solicitarCodigo(deps, PROFE);
    await ref.update({ activo: false });
    expect(await verificarCodigo(deps, PROFE, enviados[0].codigo)).toBeNull();
    reloj += 120_000;
    await solicitarCodigo(deps, PROFE);
    expect(enviados).toHaveLength(1);
  });

  it("rechaza un código usado, caducado o de otra persona", async () => {
    await solicitarCodigo(deps, PROFE);
    expect(await verificarCodigo(deps, "profesor02@ejemplo.invalid", enviados[0].codigo)).toBeNull();
    expect(await verificarCodigo(deps, PROFE, enviados[0].codigo)).toBeTruthy();
    expect(await verificarCodigo(deps, PROFE, enviados[0].codigo)).toBeNull();

    reloj += 120_000;
    await solicitarCodigo(deps, PROFE);
    reloj += 10 * 60_000 + 1;
    expect(await verificarCodigo(deps, PROFE, enviados[1].codigo)).toBeNull();
  });

  it("tras 5 fallos ya no vale ni el código correcto, aunque lleguen a la vez", async () => {
    await solicitarCodigo(deps, PROFE);
    const malo = otroCodigo(enviados[0].codigo);
    await Promise.all(Array.from({ length: 5 }, () => verificarCodigo(deps, PROFE, malo)));
    expect(await verificarCodigo(deps, PROFE, enviados[0].codigo)).toBeNull();
  });

  it("dos verificaciones simultáneas solo dan una sesión", async () => {
    await solicitarCodigo(deps, PROFE);
    const [a, b] = await Promise.all([
      verificarCodigo(deps, PROFE, enviados[0].codigo),
      verificarCodigo(deps, PROFE, enviados[0].codigo)
    ]);
    expect([a, b].filter(Boolean)).toHaveLength(1);
  });

  it("limita los reenvíos y no permite recuperar intentos pidiendo sin parar", async () => {
    await solicitarCodigo(deps, PROFE);
    await solicitarCodigo(deps, PROFE);
    expect(enviados).toHaveLength(1);
    for (let i = 0; i < 10; i++) {
      reloj += 61_000;
      await solicitarCodigo(deps, PROFE);
    }
    expect(enviados).toHaveLength(5);
  });

  it("si falla el correo no lanza error y permite reintentar al momento", async () => {
    const roto: Dependencias = { ...deps, enviarCorreo: async () => { throw new Error("SMTP caído"); } };
    await expect(solicitarCodigo(roto, PROFE)).resolves.toBeUndefined();
    await solicitarCodigo(deps, PROFE);
    expect(enviados).toHaveLength(1);
    expect(await verificarCodigo(deps, PROFE, enviados[0].codigo)).toBeTruthy();
  });
});
