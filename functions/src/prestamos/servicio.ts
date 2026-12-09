import { FieldValue, Firestore, Transaction } from "firebase-admin/firestore";
import { ErrorNegocio, identificador } from "../comun/errores";
import { hoyEnMadrid } from "../reservas/tiempo";
import {
  admitePrestamo,
  ESTADOS_DEVOLUCION,
  EstadoDevolucion,
  estadoTrasDevolucion,
  motivoFechasPrestamo,
  validarAlumno
} from "./reglas";

const ROLES_GESTORES = ["coordinadora_tic", "admin"];

/** Solo la coordinadora TIC o el admin, con la ficha activa. */
async function exigirGestor(tx: Transaction, db: Firestore, uid: string) {
  const ficha = (await tx.get(db.collection("usuarios").doc(uid))).data();
  if (ficha?.activo !== true || !ROLES_GESTORES.includes(ficha.rol)) {
    throw new ErrorNegocio("permission-denied", "Solo la coordinadora TIC puede gestionar préstamos.");
  }
}

function validarSolicitud(entrada: unknown, hoy: string) {
  const datos = (entrada ?? {}) as Record<string, unknown>;
  const portatilId = identificador(datos.portatilId, "portátil");
  const alumno = validarAlumno(datos);
  if ("motivo" in alumno) throw new ErrorNegocio("invalid-argument", alumno.motivo);
  const motivo = motivoFechasPrestamo(datos.fechaInicio, datos.fechaFin, hoy);
  if (motivo) throw new ErrorNegocio("invalid-argument", motivo);
  return { portatilId, alumno, fechaInicio: datos.fechaInicio as string, fechaFin: datos.fechaFin as string };
}

/**
 * Registra el préstamo y deja el portátil `prestado` en la misma transacción: dos
 * préstamos simultáneos del mismo equipo no pueden salir bien los dos.
 */
export async function crearPrestamo(
  db: Firestore,
  uid: string,
  entrada: unknown,
  ahora = Date.now()
): Promise<{ prestamoId: string }> {
  const { portatilId, alumno, fechaInicio, fechaFin } = validarSolicitud(entrada, hoyEnMadrid(ahora));
  const prestamoRef = db.collection("prestamos").doc();
  const portatilRef = db.collection("portatiles").doc(portatilId);

  await db.runTransaction(async (tx) => {
    await exigirGestor(tx, db, uid);
    const portatil = (await tx.get(portatilRef)).data();
    if (!portatil) throw new ErrorNegocio("not-found", "Ese portátil no existe.");
    if (portatil.activo !== true || portatil.estado !== "disponible") {
      throw new ErrorNegocio("failed-precondition", "Ese portátil no está disponible para préstamo.");
    }
    const carro = (await tx.get(db.collection("carros").doc(portatil.carroId))).data();
    if (!admitePrestamo(carro)) {
      throw new ErrorNegocio("failed-precondition", "El carro de ese portátil no admite préstamos.");
    }

    tx.create(prestamoRef, {
      portatilId,
      carroId: portatil.carroId,
      ...alumno,
      fechaInicio,
      fechaFin,
      estado: "activo",
      estadoDevolucion: null,
      registradoPorUid: uid,
      devueltoPorUid: null,
      createdAt: FieldValue.serverTimestamp(),
      devueltoAt: null
    });
    tx.update(portatilRef, { estado: "prestado", updatedBy: uid, updatedAt: FieldValue.serverTimestamp() });
  });

  return { prestamoId: prestamoRef.id };
}

/**
 * Cierra el préstamo y devuelve el portátil a `disponible`, o a `mantenimiento` si es
 * «no apto». Si vuelve en óptimas condiciones se borra el teléfono del alumno.
 */
export async function devolverPrestamo(db: Firestore, uid: string, entrada: unknown): Promise<void> {
  const datos = (entrada ?? {}) as Record<string, unknown>;
  const prestamoRef = db.collection("prestamos").doc(identificador(datos.prestamoId, "préstamo"));
  if (!ESTADOS_DEVOLUCION.includes(datos.estadoDevolucion as EstadoDevolucion)) {
    throw new ErrorNegocio("invalid-argument", "Elige el estado del portátil: óptimas, desperfectos o no apto.");
  }
  const estadoDevolucion = datos.estadoDevolucion as EstadoDevolucion;

  await db.runTransaction(async (tx) => {
    await exigirGestor(tx, db, uid);
    const prestamo = (await tx.get(prestamoRef)).data();
    if (!prestamo) throw new ErrorNegocio("not-found", "No encontramos ese préstamo.");
    if (prestamo.estado !== "activo") {
      throw new ErrorNegocio("failed-precondition", "Ese préstamo ya está devuelto.");
    }
    const portatilRef = db.collection("portatiles").doc(prestamo.portatilId);
    const portatilExiste = (await tx.get(portatilRef)).exists;

    tx.update(prestamoRef, {
      estado: "devuelto",
      estadoDevolucion,
      devueltoPorUid: uid,
      devueltoAt: FieldValue.serverTimestamp(),
      ...(estadoDevolucion === "optimas_condiciones" ? { alumnoTelefono: FieldValue.delete() } : {})
    });
    if (portatilExiste) {
      tx.update(portatilRef, {
        estado: estadoTrasDevolucion(estadoDevolucion),
        updatedBy: uid,
        updatedAt: FieldValue.serverTimestamp()
      });
    }
  });
}
