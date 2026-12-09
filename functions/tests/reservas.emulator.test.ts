import fs from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { App, deleteApp, initializeApp } from "firebase-admin/app";
import { Firestore, getFirestore, Timestamp } from "firebase-admin/firestore";
import { importarInventarioCsvEnFirestore, importarUsuariosCsvEnFirestore } from "../src/inventario/repositorio";
import { importarFranjas } from "../src/reservas/franjas";
import { cancelarReserva, consultarDisponibilidad, crearReserva } from "../src/reservas/servicio";
import { inicioEnMadrid } from "../src/reservas/tiempo";

const leer = (ruta: string) => fs.readFileSync(path.resolve(__dirname, "../..", ruta), "utf8");

const ANA = "profesor01_ejemplo_invalid";
const BRUNO = "profesor02_ejemplo_invalid";
const AHORA = Date.UTC(2026, 11, 8, 8, 0);
const FECHA = "2026-12-10";

describe("Pieza 3 · Servicio de reservas contra Firestore Emulator", () => {
  let app: App;
  let db: Firestore;
  let equiposB: string[];

  beforeAll(() => {
    app = initializeApp({ projectId: "demo-reserva-portatiles" }, "test-reservas");
    db = getFirestore(app);
  });

  beforeEach(async () => {
    for (const nombre of ["usuarios", "carros", "portatiles", "franjas", "reservas", "cerrojos"]) {
      const snap = await db.collection(nombre).get();
      await Promise.all(snap.docs.map((d) => d.ref.delete()));
    }
    await importarUsuariosCsvEnFirestore(db, leer("datos-sinteticos/usuarios.csv"), "test");
    await importarInventarioCsvEnFirestore(db, leer("data/inventario_inicial.csv"), {
      modosPorDefecto: { A: "ambos" },
      actorUid: "test"
    });
    await importarFranjas(db, JSON.parse(leer("data/franjas.json")), "test");
    const snap = await db.collection("portatiles").where("carroId", "==", "B").get();
    equiposB = snap.docs.map((d) => d.id).sort();
  });

  afterAll(async () => {
    await deleteApp(app);
  });

  const hueco = { carroId: "B", fecha: FECHA, franjaId: "m2" };
  const completo = { ...hueco, tipo: "completo" };
  const sueltos = (ids: string[]) => ({ ...hueco, tipo: "parcial", portatilIds: ids });
  const carroB = async (franjaId = "m2") =>
    (await consultarDisponibilidad(db, FECHA, franjaId, AHORA)).carros.find((c) => c.id === "B")!;

  it("guarda la reserva con el nombre de la ficha, no con el que diga el cliente", async () => {
    const { reservaId } = await crearReserva(
      db,
      ANA,
      { ...sueltos(equiposB.slice(0, 3)), observaciones: "Con ratones", profesorNombre: "Otra", estado: "devuelta" },
      AHORA
    );
    const datos = (await db.collection("reservas").doc(reservaId).get()).data()!;
    const ficha = (await db.collection("usuarios").doc(ANA).get()).data()!;
    expect(datos).toMatchObject({
      uidProfesor: ANA,
      profesorNombre: ficha.nombre,
      carroId: "B",
      tipo: "parcial",
      fecha: FECHA,
      franjaId: "m2",
      estado: "confirmada",
      observaciones: "Con ratones",
      canceladaAt: null
    });
    expect(datos.createdAt).toBeInstanceOf(Timestamp);
  });

  it("tras 3 equipos reservados otro docente ve el resto y puede reservarlos", async () => {
    await crearReserva(db, ANA, sueltos(equiposB.slice(0, 3)), AHORA);
    expect((await carroB()).libres).toBe(12);
    await expect(crearReserva(db, BRUNO, sueltos([equiposB[3]]), AHORA)).resolves.toHaveProperty("reservaId");
    await expect(crearReserva(db, BRUNO, sueltos([equiposB[0]]), AHORA)).rejects.toMatchObject({ codigo: "aborted" });
    await expect(crearReserva(db, BRUNO, completo, AHORA)).rejects.toMatchObject({ codigo: "aborted" });
    // Otra franja y otra fecha no se ven afectadas.
    expect((await carroB("m3")).libres).toBe(15);
  });

  it("el carro completo no deja reservar ni un equipo en esa franja", async () => {
    await crearReserva(db, ANA, completo, AHORA);
    expect(await carroB()).toMatchObject({ libres: 0, reservadoCompleto: true });
    await expect(crearReserva(db, BRUNO, sueltos([equiposB[0]]), AHORA)).rejects.toMatchObject({ codigo: "aborted" });
    await expect(crearReserva(db, BRUNO, { ...completo, carroId: "C" }, AHORA)).resolves.toHaveProperty("reservaId");
  });

  it("los equipos en mantenimiento o prestados no se pueden reservar", async () => {
    await db.collection("portatiles").doc(equiposB[0]).update({ estado: "mantenimiento" });
    await db.collection("portatiles").doc(equiposB[1]).update({ estado: "prestado" });
    await expect(crearReserva(db, ANA, sueltos([equiposB[0]]), AHORA)).rejects.toMatchObject({ codigo: "aborted" });
    const { portatilIds } = await crearReserva(db, ANA, completo, AHORA);
    expect(portatilIds).toHaveLength(13);
  });

  it("la disponibilidad no revela quién ha reservado", async () => {
    await crearReserva(db, ANA, { ...completo, observaciones: "dato privado" }, AHORA);
    const respuesta = JSON.stringify(await consultarDisponibilidad(db, FECHA, "m2", AHORA));
    expect(respuesta).not.toContain(ANA);
    expect(respuesta).not.toContain("dato privado");
  });

  it("solo ofrece carros activos en modo reserva o ambos", async () => {
    await db.collection("carros").doc("B").update({ modo: "prestamo" });
    await db.collection("carros").doc("C").update({ activo: false });
    const { carros } = await consultarDisponibilidad(db, FECHA, "m2", AHORA);
    expect(carros.map((c) => c.id)).toEqual(["A"]);
    for (const carroId of ["B", "C"]) {
      await expect(crearReserva(db, ANA, { ...completo, carroId }, AHORA)).rejects.toMatchObject({
        codigo: "failed-precondition"
      });
    }
  });

  it("aplica la ventana de un mes y bloquea la comida", async () => {
    for (const mala of [
      { fecha: "2027-01-09" },
      { fecha: "2026-12-08", franjaId: "m1" },
      { fecha: "2026-12-01" },
      { franjaId: "comida" }
    ]) {
      await expect(crearReserva(db, ANA, { ...completo, ...mala }, AHORA)).rejects.toMatchObject({
        codigo: "failed-precondition"
      });
    }
    await expect(crearReserva(db, ANA, { ...completo, fecha: "2027-01-08" }, AHORA)).resolves.toHaveProperty(
      "reservaId"
    );
    const fuera = await consultarDisponibilidad(db, "2027-01-09", "m2", AHORA);
    expect(fuera.motivo).toMatch(/un mes/);
  });

  it("rechaza datos mal formados sin escribir nada", async () => {
    for (const mala of [
      null,
      { ...completo, fecha: "2026-02-30" },
      { ...completo, fecha: "10/12/2026" },
      { ...completo, carroId: "B/otra/ruta" },
      { ...completo, franjaId: "" },
      { ...completo, tipo: "todo" },
      { ...completo, observaciones: "x".repeat(301) }
    ]) {
      await expect(crearReserva(db, ANA, mala, AHORA)).rejects.toMatchObject({ codigo: "invalid-argument" });
    }
    await expect(crearReserva(db, ANA, { ...completo, franjaId: "m9" }, AHORA)).rejects.toMatchObject({
      codigo: "not-found"
    });
    expect((await db.collection("reservas").get()).size).toBe(0);
  });

  it("no deja reservar a quien está desactivado o bloqueado temporalmente", async () => {
    const ref = db.collection("usuarios").doc(ANA);
    await ref.update({ activo: false });
    await expect(crearReserva(db, ANA, completo, AHORA)).rejects.toMatchObject({ codigo: "permission-denied" });
    await ref.update({ activo: true, bloqueadoHasta: Timestamp.fromMillis(AHORA + 3_600_000) });
    await expect(crearReserva(db, ANA, completo, AHORA)).rejects.toMatchObject({ codigo: "failed-precondition" });
    await ref.update({ bloqueadoHasta: Timestamp.fromMillis(AHORA - 1) });
    await expect(crearReserva(db, ANA, completo, AHORA)).resolves.toHaveProperty("reservaId");
  });

  const resumen = (resultados: PromiseSettledResult<unknown>[]) => ({
    aceptadas: resultados.filter((r) => r.status === "fulfilled").length,
    conflictos: resultados.filter((r) => r.status === "rejected" && r.reason.codigo === "aborted").length
  });

  it("de 5 peticiones simultáneas del mismo carro acepta exactamente una", async () => {
    const resultados = await Promise.allSettled(
      [ANA, BRUNO, ANA, BRUNO, ANA].map((uid) => crearReserva(db, uid, completo, AHORA))
    );
    expect(resumen(resultados)).toEqual({ aceptadas: 1, conflictos: 4 });
    expect((await db.collection("reservas").get()).size).toBe(1);
  });

  it("dos peticiones simultáneas por el mismo portátil: solo una lo consigue", async () => {
    const resultados = await Promise.allSettled([
      crearReserva(db, ANA, sueltos([equiposB[0], equiposB[1]]), AHORA),
      crearReserva(db, BRUNO, sueltos([equiposB[1], equiposB[2]]), AHORA)
    ]);
    expect(resumen(resultados)).toEqual({ aceptadas: 1, conflictos: 1 });
  });

  it("dos peticiones simultáneas de portátiles distintos se aceptan las dos", async () => {
    const resultados = await Promise.allSettled([
      crearReserva(db, ANA, sueltos([equiposB[0]]), AHORA),
      crearReserva(db, BRUNO, sueltos([equiposB[1]]), AHORA)
    ]);
    expect(resumen(resultados)).toEqual({ aceptadas: 2, conflictos: 0 });
  });

  it("cancelar hasta 1 hora antes libera los equipos; después se rechaza", async () => {
    const inicio = inicioEnMadrid(FECHA, "09:10");
    const { reservaId } = await crearReserva(db, ANA, completo, AHORA);

    await expect(cancelarReserva(db, ANA, reservaId, inicio - 59 * 60_000)).rejects.toMatchObject({
      codigo: "failed-precondition"
    });
    await cancelarReserva(db, ANA, reservaId, inicio - 60 * 60_000);

    const datos = (await db.collection("reservas").doc(reservaId).get()).data()!;
    expect(datos.estado).toBe("cancelada");
    expect(datos.canceladaAt).toBeInstanceOf(Timestamp);
    expect((await carroB()).libres).toBe(15);
    await expect(cancelarReserva(db, ANA, reservaId, AHORA)).rejects.toMatchObject({ codigo: "failed-precondition" });
    await expect(crearReserva(db, BRUNO, completo, AHORA)).resolves.toHaveProperty("reservaId");
  });

  it("nadie cancela la reserva de otra persona ni puede saber si existe", async () => {
    const { reservaId } = await crearReserva(db, ANA, completo, AHORA);
    const error = (id: unknown) => cancelarReserva(db, BRUNO, id, AHORA).catch((e) => [e.codigo, e.message]);
    expect(await error(reservaId)).toEqual(await error("no-existe"));
    expect((await error(reservaId))![0]).toBe("not-found");
    await expect(cancelarReserva(db, BRUNO, "a/b", AHORA)).rejects.toMatchObject({ codigo: "invalid-argument" });
    expect((await db.collection("reservas").doc(reservaId).get()).data()!.estado).toBe("confirmada");
  });

  it("cargar las franjas otra vez no pisa lo que se haya cambiado", async () => {
    await db.collection("franjas").doc("comida").update({ reservable: true });
    expect(await importarFranjas(db, JSON.parse(leer("data/franjas.json")), "test")).toBe(0);
    expect((await db.collection("franjas").doc("comida").get()).data()!.reservable).toBe(true);
  });
});
