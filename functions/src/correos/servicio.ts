import { FieldValue, Firestore } from "firebase-admin/firestore";
import { componerConfirmacion } from "./confirmacion";
import { EnviarCorreo } from "./smtp";

export type ResultadoCorreo = "enviado" | "ya_enviado" | "pendiente_reintento" | "error";

/** Código del fallo, nunca su mensaje: el de SMTP puede llevar direcciones de correo. */
function codigoDeFallo(error: unknown): string {
  const codigo = (error as { code?: unknown })?.code;
  return typeof codigo === "string" && /^[A-Z0-9_]{1,40}$/.test(codigo) ? codigo : "ERROR_SMTP";
}

/**
 * Envía el correo de confirmación de una reserva ya guardada y lo anota en
 * `correos_log/{reservaId}_confirmacion`. Nunca lanza: un fallo de correo no deshace
 * la reserva, queda `pendiente_reintento`. Si ya consta como enviado, no lo repite.
 */
export async function enviarConfirmacion(db: Firestore, reservaId: string, enviar: EnviarCorreo): Promise<ResultadoCorreo> {
  try {
    const reserva = (await db.collection("reservas").doc(reservaId).get()).data();
    if (!reserva) return "error";
    const logRef = db.collection("correos_log").doc(`${reservaId}_confirmacion`);
    const previo = (await logRef.get()).data();
    if (previo?.estado === "enviado") return "ya_enviado";

    const anotar = (estado: string, ultimoError: string | null) =>
      logRef.set({
        reservaId,
        tipo: "confirmacion",
        estado,
        intentos: (previo?.intentos ?? 0) + (estado === "error" ? 0 : 1),
        ultimoError,
        createdAt: previo?.createdAt ?? FieldValue.serverTimestamp(),
        enviadoAt: estado === "enviado" ? FieldValue.serverTimestamp() : null
      });

    const [usuario, franja, carro, portatiles] = await Promise.all([
      db.collection("usuarios").doc(reserva.uidProfesor).get(),
      db.collection("franjas").doc(reserva.franjaId).get(),
      db.collection("carros").doc(reserva.carroId).get(),
      reserva.portatilIds?.length
        ? db.getAll(...reserva.portatilIds.map((id: string) => db.collection("portatiles").doc(id)))
        : Promise.resolve([])
    ]);
    const para = usuario.data()?.email;
    if (typeof para !== "string" || !para.includes("@")) {
      await anotar("error", "SIN_DESTINATARIO");
      return "error";
    }

    const mensaje = componerConfirmacion({
      profesorNombre: reserva.profesorNombre ?? "",
      fecha: reserva.fecha,
      franja: franja.data() as { etiqueta: string; turno: string; horaInicio: string; horaFin: string },
      carroId: reserva.carroId,
      carroNombre: carro.data()?.nombre ?? reserva.carroId,
      tipo: reserva.tipo,
      equipos: portatiles.map((p) => p.data()?.nombre ?? p.id),
      observaciones: reserva.observaciones ?? "",
      aviso4Semanas: reserva.aviso4Semanas === true
    });

    try {
      await enviar({ para, ...mensaje });
    } catch (error) {
      await anotar("pendiente_reintento", codigoDeFallo(error));
      return "pendiente_reintento";
    }
    await anotar("enviado", null);
    return "enviado";
  } catch {
    console.error("No se pudo preparar o anotar el correo de confirmación");
    return "error";
  }
}
