import fs from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { App, deleteApp, initializeApp } from "firebase-admin/app";
import { Firestore, getFirestore, Timestamp } from "firebase-admin/firestore";
import { importarInventarioCsvEnFirestore, importarUsuariosCsvEnFirestore } from "../src/inventario/repositorio";
import { crearPrestamo, devolverPrestamo } from "../src/prestamos/servicio";
import { importarFranjas } from "../src/reservas/franjas";
import { consultarDisponibilidad } from "../src/reservas/servicio";

const leer = (ruta: string) => fs.readFileSync(path.resolve(__dirname, "../..", ruta), "utf8");

const COORD = "coordinadora_ejemplo_invalid";
const ADMIN = "admin_ejemplo_invalid";
const ANA = "profesor01_ejemplo_invalid";
// 9 de diciembre de 2026 a las 10:00 en Madrid.
const AHORA = Date.UTC(2026, 11, 9, 9, 0);

const alumno = {
  alumnoNombre: "Alumno Ficticio 03",
  alumnoCurso: "2º ESO",
  alumnoGrupo: "A",
  alumnoTelefono: "600 000 003"
};

describe("Pieza 4 · Servicio de préstamos contra Firestore Emulator", () => {
  let app: App;
  let db: Firestore;
  let equiposA: string[];
  let equiposB: string[];

  beforeAll(() => {
    app = initializeApp({ projectId: "demo-reserva-portatiles" }, "test-prestamos");
    db = getFirestore(app);
  });

  beforeEach(async () => {
    for (const nombre of ["usuarios", "carros", "portatiles", "franjas", "reservas", "cerrojos", "prestamos"]) {
      const snap = await db.collection(nombre).get();
      await Promise.all(snap.docs.map((d) => d.ref.delete()));
    }
    await importarUsuariosCsvEnFirestore(db, leer("datos-sinteticos/usuarios.csv"), "test");
    await importarInventarioCsvEnFirestore(db, leer("data/inventario_inicial.csv"), {
      modosPorDefecto: { A: "ambos" },
      actorUid: "test"
    });
    await importarFranjas(db, JSON.parse(leer("data/franjas.json")), "test");
    const ids = async (carroId: string) =>
      (await db.collection("portatiles").where("carroId", "==", carroId).get()).docs.map((d) => d.id).sort();
    equiposA = await ids("A");
    equiposB = await ids("B");
  });

  afterAll(async () => {
    await deleteApp(app);
  });

  const prestamo = (portatilId: string, extra: object = {}) => ({
    portatilId,
    ...alumno,
    fechaInicio: "2026-12-09",
    fechaFin: "2026-12-15",
    ...extra
  });
  const portatil = async (id: string) => (await db.collection("portatiles").doc(id).get()).data()!;
  const leerPrestamo = async (id: string) => (await db.collection("prestamos").doc(id).get()).data()!;

  it("registra el préstamo con los datos del servidor y deja el equipo prestado", async () => {
    const { prestamoId } = await crearPrestamo(
      db,
      COORD,
      prestamo(equiposA[0], { estado: "devuelto", carroId: "B", registradoPorUid: "otro" }),
      AHORA
    );
    const datos = await leerPrestamo(prestamoId);
    expect(datos).toMatchObject({
      portatilId: equiposA[0],
      carroId: "A",
      ...alumno,
      fechaInicio: "2026-12-09",
      fechaFin: "2026-12-15",
      estado: "activo",
      estadoDevolucion: null,
      registradoPorUid: COORD,
      devueltoPorUid: null,
      devueltoAt: null
    });
    expect(datos.createdAt).toBeInstanceOf(Timestamp);
    expect(await portatil(equiposA[0])).toMatchObject({ estado: "prestado", updatedBy: COORD });
  });

  it("el equipo prestado deja de ofrecerse para reservar y para prestar", async () => {
    await crearPrestamo(db, ADMIN, prestamo(equiposA[0]), AHORA);
    const { carros } = await consultarDisponibilidad(db, "2026-12-10", "m2", AHORA);
    const equipo = carros.find((c) => c.id === "A")!.equipos.find((e) => e.id === equiposA[0]);
    expect(equipo?.situacion).toBe("prestado");
    await expect(crearPrestamo(db, COORD, prestamo(equiposA[0]), AHORA)).rejects.toMatchObject({
      codigo: "failed-precondition"
    });
  });

  it("solo la coordinadora TIC o el admin pueden prestar", async () => {
    await expect(crearPrestamo(db, ANA, prestamo(equiposA[0]), AHORA)).rejects.toMatchObject({
      codigo: "permission-denied"
    });
    await db.collection("usuarios").doc(COORD).update({ activo: false });
    await expect(crearPrestamo(db, COORD, prestamo(equiposA[0]), AHORA)).rejects.toMatchObject({
      codigo: "permission-denied"
    });
    expect((await db.collection("prestamos").get()).size).toBe(0);
    expect((await portatil(equiposA[0])).estado).toBe("disponible");
  });

  it("no presta equipos de carros solo de reserva, inactivos, en mantenimiento o dados de baja", async () => {
    await expect(crearPrestamo(db, COORD, prestamo(equiposB[0]), AHORA)).rejects.toMatchObject({
      codigo: "failed-precondition"
    });
    await db.collection("portatiles").doc(equiposA[1]).update({ estado: "mantenimiento" });
    await db.collection("portatiles").doc(equiposA[2]).update({ activo: false });
    for (const id of [equiposA[1], equiposA[2]]) {
      await expect(crearPrestamo(db, COORD, prestamo(id), AHORA)).rejects.toMatchObject({
        codigo: "failed-precondition"
      });
    }
    await db.collection("carros").doc("A").update({ activo: false });
    await expect(crearPrestamo(db, COORD, prestamo(equiposA[0]), AHORA)).rejects.toMatchObject({
      codigo: "failed-precondition"
    });
    await db.collection("carros").doc("B").update({ modo: "prestamo" });
    await expect(crearPrestamo(db, COORD, prestamo(equiposB[0]), AHORA)).resolves.toHaveProperty("prestamoId");
  });

  it("rechaza datos o fechas no válidos sin guardar nada", async () => {
    const malos = [
      prestamo(equiposA[0], { fechaFin: "2026-12-08", fechaInicio: "2026-12-01" }),
      prestamo(equiposA[0], { fechaFin: "2026-12-10", fechaInicio: "2026-12-11" }),
      prestamo(equiposA[0], { alumnoTelefono: "123" }),
      prestamo(equiposA[0], { alumnoNombre: "" }),
      prestamo("../usuarios/x")
    ];
    for (const entrada of malos) {
      await expect(crearPrestamo(db, COORD, entrada, AHORA)).rejects.toMatchObject({ codigo: "invalid-argument" });
    }
    await expect(crearPrestamo(db, COORD, prestamo("NO_EXISTE"), AHORA)).rejects.toMatchObject({
      codigo: "not-found"
    });
    expect((await db.collection("prestamos").get()).size).toBe(0);
  });

  it("de 4 préstamos simultáneos del mismo portátil acepta exactamente uno", async () => {
    const resultados = await Promise.allSettled(
      [COORD, ADMIN, COORD, ADMIN].map((uid) => crearPrestamo(db, uid, prestamo(equiposA[0]), AHORA))
    );
    expect(resultados.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect((await db.collection("prestamos").get()).size).toBe(1);
  });

  it("devolución en óptimas condiciones: equipo disponible y teléfono borrado", async () => {
    const { prestamoId } = await crearPrestamo(db, COORD, prestamo(equiposA[0]), AHORA);
    await devolverPrestamo(db, ADMIN, { prestamoId, estadoDevolucion: "optimas_condiciones" });
    const datos = await leerPrestamo(prestamoId);
    expect(datos).toMatchObject({
      estado: "devuelto",
      estadoDevolucion: "optimas_condiciones",
      devueltoPorUid: ADMIN,
      alumnoNombre: alumno.alumnoNombre
    });
    expect(datos.devueltoAt).toBeInstanceOf(Timestamp);
    expect("alumnoTelefono" in datos).toBe(false);
    expect(await portatil(equiposA[0])).toMatchObject({ estado: "disponible", updatedBy: ADMIN });
  });

  it("con pequeños desperfectos vuelve a disponible y conserva el teléfono", async () => {
    const { prestamoId } = await crearPrestamo(db, COORD, prestamo(equiposA[0]), AHORA);
    await devolverPrestamo(db, COORD, { prestamoId, estadoDevolucion: "pequenos_desperfectos" });
    expect((await leerPrestamo(prestamoId)).alumnoTelefono).toBe("600 000 003");
    expect((await portatil(equiposA[0])).estado).toBe("disponible");
  });

  it("«no apto» manda el equipo a mantenimiento: ni se reserva ni se presta", async () => {
    const { prestamoId } = await crearPrestamo(db, COORD, prestamo(equiposA[0]), AHORA);
    await devolverPrestamo(db, COORD, { prestamoId, estadoDevolucion: "no_apto" });
    expect(await leerPrestamo(prestamoId)).toMatchObject({ estado: "devuelto", estadoDevolucion: "no_apto" });
    expect((await portatil(equiposA[0])).estado).toBe("mantenimiento");
    const { carros } = await consultarDisponibilidad(db, "2026-12-10", "m2", AHORA);
    expect(carros.find((c) => c.id === "A")!.equipos.find((e) => e.id === equiposA[0])?.situacion).toBe(
      "mantenimiento"
    );
    await expect(crearPrestamo(db, COORD, prestamo(equiposA[0]), AHORA)).rejects.toMatchObject({
      codigo: "failed-precondition"
    });
  });

  it("no devuelve dos veces, ni con un estado inventado, ni lo hace un profesor", async () => {
    const { prestamoId } = await crearPrestamo(db, COORD, prestamo(equiposA[0]), AHORA);
    await expect(
      devolverPrestamo(db, COORD, { prestamoId, estadoDevolucion: "regular" })
    ).rejects.toMatchObject({ codigo: "invalid-argument" });
    await expect(
      devolverPrestamo(db, ANA, { prestamoId, estadoDevolucion: "no_apto" })
    ).rejects.toMatchObject({ codigo: "permission-denied" });
    await expect(
      devolverPrestamo(db, COORD, { prestamoId: "no-existe", estadoDevolucion: "no_apto" })
    ).rejects.toMatchObject({ codigo: "not-found" });

    await devolverPrestamo(db, COORD, { prestamoId, estadoDevolucion: "pequenos_desperfectos" });
    await expect(
      devolverPrestamo(db, COORD, { prestamoId, estadoDevolucion: "no_apto" })
    ).rejects.toMatchObject({ codigo: "failed-precondition" });
    expect((await portatil(equiposA[0])).estado).toBe("disponible");
  });

  it("los errores no repiten los datos del alumno", async () => {
    const entrada = prestamo(equiposB[0], { alumnoTelefono: "600 000 042" });
    const error = await crearPrestamo(db, COORD, entrada, AHORA).catch((e) => e);
    expect(String(error.message)).not.toContain("Alumno Ficticio");
    expect(String(error.message)).not.toContain("000 042");
  });
});
