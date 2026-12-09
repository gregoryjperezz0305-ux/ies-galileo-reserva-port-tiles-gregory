// Conservación limitada (docs/datos.md, Fase 1): lo que ya no hace falta se borra o se anonimiza.
import { FieldValue, Firestore, Timestamp } from "firebase-admin/firestore";

const DIA_MS = 86_400_000;
/** Datos del alumno: duración del préstamo + 30 días tras la devolución. */
export const DIAS_DATOS_ALUMNO = 30;
/** Registro de envíos de correo. */
export const DIAS_CORREOS_LOG = 30;
/** Un código caducado ya no sirve; se deja un día de margen sobre la ventana de reenvíos (1 h). */
export const DIAS_CODIGOS = 1;

const CAMPOS_ALUMNO = ["alumnoNombre", "alumnoCurso", "alumnoGrupo", "alumnoTelefono"];
const LOTE = 400;

async function enLotes(db: Firestore, refs: FirebaseFirestore.DocumentReference[], operar: (b: FirebaseFirestore.WriteBatch, r: FirebaseFirestore.DocumentReference) => void) {
  for (let i = 0; i < refs.length; i += LOTE) {
    const lote = db.batch();
    refs.slice(i, i + LOTE).forEach((ref) => operar(lote, ref));
    await lote.commit();
  }
}

/**
 * Idempotente: se puede ejecutar cuantas veces se quiera. Solo usa filtros de un campo
 * (un rango sobre un timestamp ignora los null), así que no necesita índices compuestos.
 */
export async function purgarDatosCaducados(db: Firestore, ahora = Date.now()) {
  const antes = (dias: number) => Timestamp.fromMillis(ahora - dias * DIA_MS);

  // Solo los devueltos tienen devueltoAt: un préstamo activo nunca entra, aunque esté vencido.
  const devueltos = await db.collection("prestamos").where("devueltoAt", "<", antes(DIAS_DATOS_ALUMNO)).get();
  const aAnonimizar = devueltos.docs.filter((d) => d.data().anonimizado !== true).map((d) => d.ref);
  const borrarAlumno = Object.fromEntries(CAMPOS_ALUMNO.map((c) => [c, FieldValue.delete()]));
  await enLotes(db, aAnonimizar, (lote, ref) => lote.update(ref, { ...borrarAlumno, anonimizado: true }));

  const correos = await db.collection("correos_log").where("createdAt", "<", antes(DIAS_CORREOS_LOG)).get();
  await enLotes(db, correos.docs.map((d) => d.ref), (lote, ref) => lote.delete(ref));

  const codigos = await db.collection("otp_codigos").where("caducaEn", "<", antes(DIAS_CODIGOS)).get();
  await enLotes(db, codigos.docs.map((d) => d.ref), (lote, ref) => lote.delete(ref));

  return {
    prestamosAnonimizados: aAnonimizar.length,
    correosBorrados: correos.size,
    codigosBorrados: codigos.size
  };
}
