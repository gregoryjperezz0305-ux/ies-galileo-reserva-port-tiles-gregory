// Fase 4 · Conservación limitada (docs/datos.md): lo caducado se borra o se anonimiza.
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { App, deleteApp, initializeApp } from "firebase-admin/app";
import { Firestore, getFirestore, Timestamp } from "firebase-admin/firestore";
import { purgarDatosCaducados } from "../src/privacidad/purga";

const DIA = 86_400_000;
const AHORA = Date.UTC(2026, 11, 9, 2, 0);
const hace = (dias: number) => Timestamp.fromMillis(AHORA - dias * DIA);

const alumno = {
  alumnoNombre: "Alumno Ficticio 07",
  alumnoCurso: "1º Bach",
  alumnoGrupo: "B",
  alumnoTelefono: "600 000 007"
};

describe("Fase 4 · Purga de datos caducados contra el emulador", () => {
  let app: App;
  let db: Firestore;

  beforeAll(() => {
    app = initializeApp({ projectId: "demo-reserva-portatiles" }, "test-privacidad");
    db = getFirestore(app);
  });

  beforeEach(async () => {
    for (const nombre of ["prestamos", "correos_log", "otp_codigos"]) {
      const snap = await db.collection(nombre).get();
      await Promise.all(snap.docs.map((d) => d.ref.delete()));
    }
    const prestamo = (estado: string, devueltoAt: Timestamp | null, extra = {}) => ({
      portatilId: "A_BIBLIO_1",
      carroId: "A",
      ...alumno,
      fechaInicio: "2026-10-01",
      fechaFin: "2026-10-15",
      estado,
      estadoDevolucion: estado === "devuelto" ? "pequenos_desperfectos" : null,
      devueltoAt,
      ...extra
    });
    await db.collection("prestamos").doc("viejo").set(prestamo("devuelto", hace(31)));
    await db.collection("prestamos").doc("reciente").set(prestamo("devuelto", hace(29)));
    await db.collection("prestamos").doc("activo").set(prestamo("activo", null, { fechaFin: "2026-09-01" }));
    await db.collection("correos_log").doc("viejo").set({ estado: "enviado", createdAt: hace(31) });
    await db.collection("correos_log").doc("reciente").set({ estado: "enviado", createdAt: hace(29) });
    await db.collection("otp_codigos").doc("caducado").set({ codigoHash: "x", caducaEn: hace(2) });
    await db.collection("otp_codigos").doc("vigente").set({ codigoHash: "y", caducaEn: Timestamp.fromMillis(AHORA + 60_000) });
  });

  afterAll(async () => {
    await deleteApp(app);
  });

  const leer = async (coleccion: string, id: string) => (await db.collection(coleccion).doc(id).get()).data();

  it("a los 30 días de la devolución quita los datos del alumno y conserva el resto", async () => {
    await purgarDatosCaducados(db, AHORA);
    const viejo = (await leer("prestamos", "viejo"))!;
    for (const campo of Object.keys(alumno)) expect(viejo).not.toHaveProperty(campo);
    expect(viejo).toMatchObject({ portatilId: "A_BIBLIO_1", estado: "devuelto", anonimizado: true });
    expect(await leer("prestamos", "reciente")).toMatchObject(alumno);
  });

  it("nunca toca un préstamo activo, aunque esté vencido", async () => {
    await purgarDatosCaducados(db, AHORA);
    expect(await leer("prestamos", "activo")).toMatchObject({ ...alumno, estado: "activo" });
  });

  it("borra el registro de correos de más de 30 días y los códigos caducados hace más de un día", async () => {
    await purgarDatosCaducados(db, AHORA);
    expect(await leer("correos_log", "viejo")).toBeUndefined();
    expect(await leer("correos_log", "reciente")).toBeDefined();
    expect(await leer("otp_codigos", "caducado")).toBeUndefined();
    expect(await leer("otp_codigos", "vigente")).toBeDefined();
  });

  it("cuenta lo que hace y una segunda pasada no hace nada", async () => {
    expect(await purgarDatosCaducados(db, AHORA)).toEqual({ prestamosAnonimizados: 1, correosBorrados: 1, codigosBorrados: 1 });
    expect(await purgarDatosCaducados(db, AHORA)).toEqual({ prestamosAnonimizados: 0, correosBorrados: 0, codigosBorrados: 0 });
  });
});
