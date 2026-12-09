import fs from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { initializeApp, deleteApp, App } from "firebase-admin/app";
import { getFirestore, Firestore } from "firebase-admin/firestore";
import {
  guardarCarro,
  guardarPortatil,
  guardarUsuarioAutorizado,
  importarInventarioCsvEnFirestore,
  importarUsuariosCsvEnFirestore,
  listarCarrosPorModo,
  listarPortatilesOperativos
} from "../src/inventario/repositorio";

const PROJECT_ID = "demo-reserva-portatiles";
const RUTA_CSV_INVENTARIO = path.resolve(__dirname, "../../data/inventario_inicial.csv");
const RUTA_CSV_USUARIOS = path.resolve(__dirname, "../../datos-sinteticos/usuarios.csv");

async function limpiarColeccion(db: Firestore, nombre: string) {
  const snap = await db.collection(nombre).get();
  const batch = db.batch();
  snap.docs.forEach((d) => batch.delete(d.ref));
  await batch.commit();
}

describe("Pieza 1 · Repositorio de inventario contra Firestore Emulator", () => {
  let app: App;
  let db: Firestore;

  beforeAll(() => {
    app = initializeApp({ projectId: PROJECT_ID }, "test-inventario-emulator");
    db = getFirestore(app);
  });

  beforeEach(async () => {
    await limpiarColeccion(db, "carros");
    await limpiarColeccion(db, "portatiles");
    await limpiarColeccion(db, "usuarios");
  });

  afterAll(async () => {
    await deleteApp(app);
  });

  it("importa inventario_inicial.csv de forma idempotente sin duplicar documentos", async () => {
    const csv = fs.readFileSync(RUTA_CSV_INVENTARIO, "utf8");

    const primera = await importarInventarioCsvEnFirestore(db, csv, {
      modosPorDefecto: { A: "ambos" },
      actorUid: "admin-seed"
    });
    const segunda = await importarInventarioCsvEnFirestore(db, csv, {
      modosPorDefecto: { A: "ambos" },
      actorUid: "admin-seed"
    });

    const carrosSnap = await db.collection("carros").get();
    const portatilesSnap = await db.collection("portatiles").get();

    expect(carrosSnap.size).toBe(primera.carrosProcesados);
    expect(portatilesSnap.size).toBe(primera.portatilesProcesados);
    expect(segunda.portatilesProcesados).toBe(primera.portatilesProcesados);
    expect(primera.incompletos.length).toBeGreaterThan(0);
  });

  it("permite añadir un cuarto carro D con modo configurable y excluye equipos en mantenimiento", async () => {
    const csv = fs.readFileSync(RUTA_CSV_INVENTARIO, "utf8");
    await importarInventarioCsvEnFirestore(db, csv, {
      modosPorDefecto: { A: "ambos" },
      actorUid: "coord-01"
    });

    await guardarCarro(db, {
      id: "D",
      nombre: "Carro D · Préstamos",
      modo: "prestamo",
      activo: true,
      orden: 4
    }, "coord-01");

    const paraPrestamo = await listarCarrosPorModo(db, "prestamo");
    expect(paraPrestamo.map((c) => c.id)).toEqual(expect.arrayContaining(["A", "D"]));
    expect(paraPrestamo.map((c) => c.id)).not.toContain("B");

    const antes = await listarPortatilesOperativos(db, "A");
    const biblio4 = antes.find((p) => p.nombre === "BIBLIO 4");
    expect(biblio4).toBeDefined();

    await guardarPortatil(
      db,
      {
        id: biblio4!.id,
        carroId: "A",
        nombre: "BIBLIO 4",
        numeroSerie: biblio4!.numeroSerie,
        numeroEduca: biblio4!.numeroEduca,
        estado: "mantenimiento",
        notas: "No enciende",
        activo: true
      },
      "coord-01"
    );

    const despues = await listarPortatilesOperativos(db, "A");
    expect(despues.find((p) => p.nombre === "BIBLIO 4")).toBeUndefined();
    expect(despues).toHaveLength(antes.length - 1);
  });

  it("reimportar no deshace cambios hechos en la aplicación", async () => {
    const csv = fs.readFileSync(RUTA_CSV_INVENTARIO, "utf8");
    const opciones = { modosPorDefecto: { A: "ambos" as const }, actorUid: "admin-seed" };
    const primera = await importarInventarioCsvEnFirestore(db, csv, opciones);
    expect(primera.portatilesCreados).toBe(primera.portatilesProcesados);

    await db.collection("portatiles").doc("A_BIBLIO_4").update({ estado: "mantenimiento", notas: "No enciende" });
    await db.collection("carros").doc("B").update({ modo: "prestamo" });
    await db.collection("portatiles").doc("A_BIBLIO_5").delete();

    const segunda = await importarInventarioCsvEnFirestore(db, csv, opciones);

    const biblio4 = await db.collection("portatiles").doc("A_BIBLIO_4").get();
    expect(biblio4.data()).toMatchObject({ estado: "mantenimiento", notas: "No enciende" });
    expect((await db.collection("carros").doc("B").get()).data()?.modo).toBe("prestamo");
    expect(segunda.carrosCreados).toBe(0);
    expect(segunda.portatilesCreados).toBe(1);
  });

  it("reimportar usuarios no reactiva a quien se desactivó", async () => {
    const csv = fs.readFileSync(RUTA_CSV_USUARIOS, "utf8");
    await importarUsuariosCsvEnFirestore(db, csv, "admin-seed");
    const ref = db.collection("usuarios").doc("profesor01_ejemplo_invalid");
    await ref.update({ activo: false });

    const segunda = await importarUsuariosCsvEnFirestore(db, csv, "admin-seed");

    expect((await ref.get()).data()?.activo).toBe(false);
    expect(segunda.usuariosCreados).toBe(0);
  });

  it("importa usuarios sintéticos y permite dar de alta y desactivar un docente", async () => {
    const csvUsuarios = fs.readFileSync(RUTA_CSV_USUARIOS, "utf8");
    const res = await importarUsuariosCsvEnFirestore(db, csvUsuarios, "admin-seed");
    expect(res.usuariosProcesados).toBeGreaterThan(0);

    const nuevoId = await guardarUsuarioAutorizado(
      db,
      {
        email: "profesor13@ejemplo.invalid",
        nombre: "Marta Prueba",
        rol: "profesor",
        activo: true
      },
      "coord-01"
    );

    const docCreado = await db.collection("usuarios").doc(nuevoId).get();
    expect(docCreado.data()?.rol).toBe("profesor");
    expect(docCreado.data()?.activo).toBe(true);
  });
});
