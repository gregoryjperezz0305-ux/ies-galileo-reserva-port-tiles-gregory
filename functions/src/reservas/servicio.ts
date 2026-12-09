import { FieldValue, Firestore } from "firebase-admin/firestore";
import { ErrorNegocio as ErrorReserva, identificador } from "../comun/errores";
import {
  esCuartaSemanaSeguida,
  limpiarObservaciones,
  motivoFueraDePlazo,
  resolverSeleccion,
  semanasAnteriores,
  sePuedeCancelar,
  situacionCarro
} from "./reglas";
import { fechaValida } from "./tiempo";
import { Franja, Ocupacion, SituacionCarro, TipoReserva } from "./tipos";

export { ErrorReserva };

const ESTADOS_QUE_OCUPAN = ["confirmada", "recogida"];
// Para el uso reiterado cuentan las reservas en vigor o completadas, no las canceladas ni las no presentadas.
const ESTADOS_QUE_CUENTAN = ["confirmada", "recogida", "devuelta"];

function validarHueco(fecha: unknown, franjaId: unknown) {
  if (!fechaValida(fecha)) throw new ErrorReserva("invalid-argument", "La fecha no es válida.");
  return { fecha, franjaId: identificador(franjaId, "franja") };
}

function validarSolicitud(entrada: unknown) {
  const datos = (entrada ?? {}) as Record<string, unknown>;
  const hueco = validarHueco(datos.fecha, datos.franjaId);
  const carroId = identificador(datos.carroId, "carro");
  if (datos.tipo !== "completo" && datos.tipo !== "parcial") {
    throw new ErrorReserva("invalid-argument", "Elige carro completo o portátiles sueltos.");
  }
  const tipo: TipoReserva = datos.tipo;
  const pedidos = datos.portatilIds;
  if (
    tipo === "parcial" &&
    (!Array.isArray(pedidos) ||
      pedidos.length === 0 ||
      pedidos.some((id) => typeof id !== "string") ||
      new Set(pedidos).size !== pedidos.length)
  ) {
    throw new ErrorReserva("invalid-argument", "Elige al menos un portátil, sin repetirlos.");
  }
  const observaciones = limpiarObservaciones(datos.observaciones);
  if (observaciones === null) {
    throw new ErrorReserva("invalid-argument", "Las observaciones no pueden superar 300 caracteres.");
  }
  return { ...hueco, carroId, tipo, pedidos, observaciones };
}

const reservasDelHueco = (db: Firestore, fecha: string, franjaId: string) =>
  db.collection("reservas").where("fecha", "==", fecha).where("franjaId", "==", franjaId);

const ocupaciones = (snap: FirebaseFirestore.QuerySnapshot): Ocupacion[] =>
  snap.docs.map((d) => d.data()).filter((r) => ESTADOS_QUE_OCUPAN.includes(r.estado)) as Ocupacion[];

const equipos = (snap: FirebaseFirestore.QuerySnapshot) =>
  snap.docs.map((d) => ({ ...d.data(), id: d.id }) as Parameters<typeof situacionCarro>[1][number]);

const admiteReserva = (carro: FirebaseFirestore.DocumentData | undefined) =>
  carro?.activo === true && (carro.modo === "reserva" || carro.modo === "ambos");

function exigirFranja(snap: FirebaseFirestore.DocumentSnapshot): Franja {
  if (!snap.exists) throw new ErrorReserva("not-found", "Esa franja horaria no existe.");
  return snap.data() as Franja;
}

/**
 * Todo se lee y se escribe en una transacción: entre comprobar que está libre y guardar
 * la reserva no puede colarse otra.
 */
export async function crearReserva(
  db: Firestore,
  uid: string,
  entrada: unknown,
  ahora = Date.now()
): Promise<{ reservaId: string; portatilIds: string[]; aviso4Semanas: boolean }> {
  const { fecha, franjaId, carroId, tipo, pedidos, observaciones } = validarSolicitud(entrada);
  const reservaRef = db.collection("reservas").doc();
  // Documento testigo: obliga a que las peticiones del mismo carro y hueco vayan de una en una.
  const cerrojoRef = db.collection("cerrojos").doc(`${fecha}_${franjaId}_${carroId}`);

  const { portatilIds, aviso4Semanas } = await db.runTransaction(async (tx) => {
    await tx.get(cerrojoRef);
    const usuario = (await tx.get(db.collection("usuarios").doc(uid))).data();
    if (usuario?.activo !== true) {
      throw new ErrorReserva("permission-denied", "Tu cuenta no está autorizada.");
    }
    if (usuario.bloqueadoHasta && usuario.bloqueadoHasta.toMillis() > ahora) {
      throw new ErrorReserva("failed-precondition", "Tienes las reservas bloqueadas temporalmente.");
    }

    const franja = exigirFranja(await tx.get(db.collection("franjas").doc(franjaId)));
    const motivo = motivoFueraDePlazo(fecha, franja, ahora);
    if (motivo) throw new ErrorReserva("failed-precondition", motivo);

    if (!admiteReserva((await tx.get(db.collection("carros").doc(carroId))).data())) {
      throw new ErrorReserva("failed-precondition", "Ese carro no admite reservas.");
    }

    const portatiles = equipos(await tx.get(db.collection("portatiles").where("carroId", "==", carroId)));
    const ocupado = ocupaciones(await tx.get(reservasDelHueco(db, fecha, franjaId)));
    const seleccion = resolverSeleccion(tipo, pedidos, situacionCarro(carroId, portatiles, ocupado));
    if ("motivo" in seleccion) throw new ErrorReserva("aborted", seleccion.motivo);

    // Uso reiterado (R5.1): mismo docente y franja, 7, 14 y 21 días antes, en cualquier carro.
    const previas = await tx.get(
      db
        .collection("reservas")
        .where("uidProfesor", "==", uid)
        .where("franjaId", "==", franjaId)
        .where("fecha", "in", semanasAnteriores(fecha))
    );
    const aviso4Semanas = esCuartaSemanaSeguida(
      fecha,
      previas.docs.map((d) => d.data()).filter((r) => ESTADOS_QUE_CUENTAN.includes(r.estado)).map((r) => r.fecha)
    );

    tx.set(cerrojoRef, { actualizado: FieldValue.serverTimestamp() });
    tx.create(reservaRef, {
      uidProfesor: uid,
      profesorNombre: usuario.nombre,
      carroId,
      tipo,
      portatilIds: seleccion.portatilIds,
      fecha,
      franjaId,
      estado: "confirmada",
      observaciones,
      aviso4Semanas,
      createdAt: FieldValue.serverTimestamp(),
      canceladaAt: null,
      checkInAt: null,
      devolucionAt: null,
      estadoDevolucion: null
    });
    return { portatilIds: seleccion.portatilIds, aviso4Semanas };
  });

  return { reservaId: reservaRef.id, portatilIds, aviso4Semanas };
}

export async function cancelarReserva(
  db: Firestore,
  uid: string,
  valorId: unknown,
  ahora = Date.now()
): Promise<void> {
  const ref = db.collection("reservas").doc(identificador(valorId, "reserva"));

  await db.runTransaction(async (tx) => {
    const reserva = (await tx.get(ref)).data();
    // Mismo error para una ajena y una inexistente.
    if (!reserva || reserva.uidProfesor !== uid) {
      throw new ErrorReserva("not-found", "No encontramos esa reserva entre las tuyas.");
    }
    if (reserva.estado !== "confirmada") {
      throw new ErrorReserva("failed-precondition", "Esa reserva ya no se puede cancelar.");
    }
    const franja = exigirFranja(await tx.get(db.collection("franjas").doc(reserva.franjaId)));
    if (!sePuedeCancelar(reserva.fecha, franja.horaInicio, ahora)) {
      throw new ErrorReserva("failed-precondition", "Solo se puede cancelar hasta 1 hora antes de la franja.");
    }
    tx.update(ref, { estado: "cancelada", canceladaAt: FieldValue.serverTimestamp() });
  });
}

export interface Disponibilidad {
  fecha: string;
  franjaId: string;
  motivo: string | null;
  carros: Array<{ id: string; nombre: string } & SituacionCarro>;
}

/** No incluye quién ha reservado ni sus observaciones: lo puede ver cualquier docente. */
export async function consultarDisponibilidad(
  db: Firestore,
  valorFecha: unknown,
  valorFranja: unknown,
  ahora = Date.now()
): Promise<Disponibilidad> {
  const { fecha, franjaId } = validarHueco(valorFecha, valorFranja);
  const [franjaSnap, carrosSnap, portatilesSnap, reservasSnap] = await Promise.all([
    db.collection("franjas").doc(franjaId).get(),
    db.collection("carros").orderBy("orden").get(),
    db.collection("portatiles").get(),
    reservasDelHueco(db, fecha, franjaId).get()
  ]);
  const motivo = motivoFueraDePlazo(fecha, exigirFranja(franjaSnap), ahora);
  const portatiles = equipos(portatilesSnap);
  const ocupado = ocupaciones(reservasSnap);

  return {
    fecha,
    franjaId,
    motivo,
    carros: carrosSnap.docs
      .filter((d) => admiteReserva(d.data()))
      .map((d) => ({ id: d.id, nombre: d.data().nombre, ...situacionCarro(d.id, portatiles, ocupado) }))
  };
}
