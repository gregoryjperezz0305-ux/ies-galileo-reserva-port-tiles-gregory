import fs from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { App, deleteApp, initializeApp } from "firebase-admin/app";
import { Firestore, getFirestore, Timestamp } from "firebase-admin/firestore";
import { crearEnviadorSmtp, MensajeCorreo } from "../src/correos/smtp";
import { enviarConfirmacion } from "../src/correos/servicio";
import { importarInventarioCsvEnFirestore, importarUsuariosCsvEnFirestore } from "../src/inventario/repositorio";
import { importarFranjas } from "../src/reservas/franjas";
import { crearReserva } from "../src/reservas/servicio";

const leer = (ruta: string) => fs.readFileSync(path.resolve(__dirname, "../..", ruta), "utf8");

const ANA = "profesor01_ejemplo_invalid";
const BRUNO = "profesor02_ejemplo_invalid";
const AHORA = Date.UTC(2026, 11, 8, 8, 0);
const FECHA = "2026-12-10";
const SEMANAS = ["2026-12-03", "2026-11-26", "2026-11-19"];

describe("Pieza 5 · Aviso de 4.ª semana y correo de confirmación contra el emulador", () => {
  let app: App;
  let db: Firestore;
  let equiposB: string[];

  beforeAll(() => {
    app = initializeApp({ projectId: "demo-reserva-portatiles" }, "test-uso");
    db = getFirestore(app);
  });

  beforeEach(async () => {
    for (const nombre of ["usuarios", "carros", "portatiles", "franjas", "reservas", "cerrojos", "correos_log"]) {
      const snap = await db.collection(nombre).get();
      await Promise.all(snap.docs.map((d) => d.ref.delete()));
    }
    await importarUsuariosCsvEnFirestore(db, leer("datos-sinteticos/usuarios.csv"), "test");
    await importarInventarioCsvEnFirestore(db, leer("data/inventario_inicial.csv"), { actorUid: "test" });
    await importarFranjas(db, JSON.parse(leer("data/franjas.json")), "test");
    const snap = await db.collection("portatiles").where("carroId", "==", "B").get();
    equiposB = snap.docs.map((d) => d.id).sort();
  });

  afterAll(async () => {
    await deleteApp(app);
  });

  /** Reservas pasadas escritas a mano, como si se hubieran hecho esas semanas. */
  async function historial(fechas: string[], extra: Record<string, unknown> = {}) {
    for (const fecha of fechas) {
      await db.collection("reservas").add({
        uidProfesor: ANA,
        carroId: "C",
        tipo: "completo",
        portatilIds: [],
        fecha,
        franjaId: "m2",
        estado: "devuelta",
        ...extra
      });
    }
  }

  const reservaB = (uid = ANA, franjaId = "m2") =>
    crearReserva(db, uid, { carroId: "B", fecha: FECHA, franjaId, tipo: "parcial", portatilIds: [equiposB[0]] }, AHORA);
  const guardada = async (id: string) => (await db.collection("reservas").doc(id).get()).data()!;

  it("la 4.ª semana seguida en el mismo día y franja avisa, aunque cambie el carro", async () => {
    await historial(SEMANAS);
    const r = await reservaB();
    expect(r.aviso4Semanas).toBe(true);
    expect((await guardada(r.reservaId)).aviso4Semanas).toBe(true);
  });

  it("cuentan las confirmadas y recogidas, no las canceladas ni las no presentadas", async () => {
    await historial(SEMANAS.slice(0, 2), { estado: "confirmada" });
    await historial([SEMANAS[2]], { estado: "recogida" });
    expect((await reservaB()).aviso4Semanas).toBe(true);

    for (const estado of ["cancelada", "no_presentada"]) {
      await Promise.all((await db.collection("reservas").get()).docs.map((d) => d.ref.delete()));
      await historial(SEMANAS.slice(0, 2));
      await historial([SEMANAS[2]], { estado });
      expect((await reservaB()).aviso4Semanas).toBe(false);
    }
  });

  it("no avisa si falta una semana, si es otra franja o si las reservas son de otra persona", async () => {
    await historial([SEMANAS[0], SEMANAS[2]]);
    expect((await reservaB()).aviso4Semanas).toBe(false);

    await historial([SEMANAS[1]], { franjaId: "m3" });
    expect((await reservaB(ANA, "m4")).aviso4Semanas).toBe(false);

    await historial([SEMANAS[1]]);
    expect((await reservaB(BRUNO, "m3")).aviso4Semanas).toBe(false);
  });

  it("envía la confirmación al correo de la ficha y lo anota en correos_log", async () => {
    await db.collection("usuarios").doc(ANA).update({ nombre: "<b>Ana</b>" });
    const { reservaId } = await crearReserva(
      db,
      ANA,
      { carroId: "B", fecha: FECHA, franjaId: "m2", tipo: "completo", observaciones: "<script>x</script>" },
      AHORA
    );
    const enviados: MensajeCorreo[] = [];
    const resultado = await enviarConfirmacion(db, reservaId, async (m) => {
      enviados.push(m);
    });

    expect(resultado).toBe("enviado");
    expect(enviados).toHaveLength(1);
    expect(enviados[0].para).toBe("profesor01@ejemplo.invalid");
    expect(enviados[0].html).not.toContain("<script>");
    expect(enviados[0].html).not.toContain("<b>Ana</b>");
    expect(enviados[0].texto).toContain("Carro completo");

    const log = (await db.collection("correos_log").doc(`${reservaId}_confirmacion`).get()).data()!;
    expect(log).toMatchObject({ reservaId, tipo: "confirmacion", estado: "enviado", intentos: 1, ultimoError: null });
    expect(log.enviadoAt).toBeInstanceOf(Timestamp);
    expect(log.createdAt).toBeInstanceOf(Timestamp);
  });

  it("no envía dos veces la misma confirmación", async () => {
    const { reservaId } = await reservaB();
    let envios = 0;
    const enviar = async () => {
      envios++;
    };
    await enviarConfirmacion(db, reservaId, enviar);
    expect(await enviarConfirmacion(db, reservaId, enviar)).toBe("ya_enviado");
    expect(envios).toBe(1);
  });

  it("si falla el SMTP la reserva se mantiene y queda pendiente de reintento, sin datos personales", async () => {
    const { reservaId } = await reservaB();
    const fallo = Object.assign(new Error("No se pudo entregar a profesor01@ejemplo.invalid"), { code: "ECONNECTION" });
    expect(
      await enviarConfirmacion(db, reservaId, async () => {
        throw fallo;
      })
    ).toBe("pendiente_reintento");

    expect((await guardada(reservaId)).estado).toBe("confirmada");
    const log = (await db.collection("correos_log").doc(`${reservaId}_confirmacion`).get()).data()!;
    expect(log).toMatchObject({ estado: "pendiente_reintento", intentos: 1, ultimoError: "ECONNECTION", enviadoAt: null });

    // Un reintento posterior que sale bien lo deja enviado.
    expect(await enviarConfirmacion(db, reservaId, async () => {})).toBe("enviado");
    const tras = (await db.collection("correos_log").doc(`${reservaId}_confirmacion`).get()).data()!;
    expect(tras).toMatchObject({ estado: "enviado", intentos: 2, ultimoError: null });
  });

  it("con el SMTP real apagado tampoco se pierde la reserva", async () => {
    const { reservaId } = await reservaB();
    // Puerto 9 (discard): en local no escucha nadie.
    const enviar = crearEnviadorSmtp({ FUNCTIONS_EMULATOR: "true", SMTP_HOST: "127.0.0.1", SMTP_PORT: "9" });
    expect(await enviarConfirmacion(db, reservaId, enviar)).toBe("pendiente_reintento");
    expect((await guardada(reservaId)).estado).toBe("confirmada");
  });

  it("una reserva inexistente o sin correo en la ficha se anota como error sin enviar", async () => {
    let envios = 0;
    expect(await enviarConfirmacion(db, "no-existe", async () => void envios++)).toBe("error");
    const { reservaId } = await reservaB();
    await db.collection("usuarios").doc(ANA).update({ email: "" });
    expect(await enviarConfirmacion(db, reservaId, async () => void envios++)).toBe("error");
    expect(envios).toBe(0);
    const log = (await db.collection("correos_log").doc(`${reservaId}_confirmacion`).get()).data()!;
    expect(log).toMatchObject({ estado: "error", ultimoError: "SIN_DESTINATARIO" });
  });
});
