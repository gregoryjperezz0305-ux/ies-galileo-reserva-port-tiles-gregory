import { FieldValue, Firestore } from "firebase-admin/firestore";
import { parsearInventarioCsv } from "./csv";
import {
  Carro,
  ModoCarro,
  Portatil,
  PortatilIncompleto,
  RolUsuario,
  UsuarioAutorizado
} from "./tipos";
import {
  validarCarroInput,
  validarPortatilInput,
  validarUsuarioInput
} from "./validadores";

const TAMANO_LOTE = 400;

async function confirmarOperacionesEnLotes(
  db: Firestore,
  operaciones: Array<(batch: FirebaseFirestore.WriteBatch) => void>
): Promise<void> {
  for (let i = 0; i < operaciones.length; i += TAMANO_LOTE) {
    const batch = db.batch();
    const trozo = operaciones.slice(i, i + TAMANO_LOTE);
    trozo.forEach((op) => op(batch));
    await batch.commit();
  }
}

export async function guardarCarro(
  db: Firestore,
  input: Partial<Carro>,
  actorUid: string
): Promise<Carro> {
  const carro = validarCarroInput(input);
  await db
    .collection("carros")
    .doc(carro.id)
    .set(
      {
        ...carro,
        updatedBy: actorUid,
        updatedAt: FieldValue.serverTimestamp()
      },
      { merge: true }
    );
  return carro;
}

export async function guardarPortatil(
  db: Firestore,
  input: Partial<Portatil>,
  actorUid: string
): Promise<Portatil> {
  const portatil = validarPortatilInput(input);
  await db
    .collection("portatiles")
    .doc(portatil.id)
    .set(
      {
        ...portatil,
        updatedBy: actorUid,
        updatedAt: FieldValue.serverTimestamp()
      },
      { merge: true }
    );
  return portatil;
}

export function idUsuarioDesdeEmail(email: string): string {
  return email.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
}

export async function guardarUsuarioAutorizado(
  db: Firestore,
  input: Partial<UsuarioAutorizado>,
  actorUid: string
): Promise<string> {
  const usuario = validarUsuarioInput(input);
  const id = usuario.id ?? idUsuarioDesdeEmail(usuario.email);
  await db
    .collection("usuarios")
    .doc(id)
    .set(
      {
        email: usuario.email,
        nombre: usuario.nombre,
        rol: usuario.rol,
        activo: usuario.activo,
        updatedBy: actorUid,
        updatedAt: FieldValue.serverTimestamp()
      },
      { merge: true }
    );
  return id;
}

export async function listarCarrosPorModo(
  db: Firestore,
  modoRequerido: "reserva" | "prestamo"
): Promise<Carro[]> {
  const snap = await db.collection("carros").where("activo", "==", true).get();
  return snap.docs
    .map((d) => ({ id: d.id, ...(d.data() as Omit<Carro, "id">) }))
    .filter((c) => c.modo === modoRequerido || c.modo === "ambos")
    .sort((a, b) => a.orden - b.orden);
}

export async function listarPortatilesOperativos(
  db: Firestore,
  carroId: string
): Promise<Portatil[]> {
  const snap = await db
    .collection("portatiles")
    .where("carroId", "==", carroId)
    .where("activo", "==", true)
    .where("estado", "==", "disponible")
    .get();
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Portatil, "id">) }));
}

export interface ResultadoImportacion {
  carrosProcesados: number;
  portatilesProcesados: number;
  incompletos: PortatilIncompleto[];
  errores: Array<{ linea: number; motivo: string }>;
}

export async function importarInventarioCsvEnFirestore(
  db: Firestore,
  contenidoCsv: string,
  opciones: {
    modosPorDefecto?: Record<string, ModoCarro>;
    actorUid: string;
  }
): Promise<ResultadoImportacion> {
  const parsed = parsearInventarioCsv(contenidoCsv, opciones.modosPorDefecto);
  const ops: Array<(batch: FirebaseFirestore.WriteBatch) => void> = [];

  for (const carro of parsed.carros) {
    ops.push((batch) => {
      batch.set(
        db.collection("carros").doc(carro.id),
        {
          ...carro,
          updatedBy: opciones.actorUid,
          updatedAt: FieldValue.serverTimestamp()
        },
        { merge: true }
      );
    });
  }

  for (const portatil of parsed.portatiles) {
    ops.push((batch) => {
      batch.set(
        db.collection("portatiles").doc(portatil.id),
        {
          ...portatil,
          updatedBy: opciones.actorUid,
          updatedAt: FieldValue.serverTimestamp()
        },
        { merge: true }
      );
    });
  }

  await confirmarOperacionesEnLotes(db, ops);

  return {
    carrosProcesados: parsed.carros.length,
    portatilesProcesados: parsed.portatiles.length,
    incompletos: parsed.incompletos,
    errores: parsed.errores
  };
}

export async function importarUsuariosCsvEnFirestore(
  db: Firestore,
  contenidoCsv: string,
  actorUid: string
): Promise<{ usuariosProcesados: number }> {
  const lineas = contenidoCsv.replace(/^\uFEFF/, "").split(/\r?\n/).slice(1);
  const ops: Array<(batch: FirebaseFirestore.WriteBatch) => void> = [];
  let usuariosProcesados = 0;

  for (const raw of lineas) {
    const linea = raw.trim();
    if (!linea) continue;
    const [email, nombre, rol] = linea.split(",").map((c) => c.trim());
    const validado = validarUsuarioInput({
      email,
      nombre,
      rol: rol as RolUsuario,
      activo: true
    });
    const docId = idUsuarioDesdeEmail(validado.email);
    ops.push((batch) => {
      batch.set(
        db.collection("usuarios").doc(docId),
        {
          email: validado.email,
          nombre: validado.nombre,
          rol: validado.rol,
          activo: validado.activo,
          updatedBy: actorUid,
          updatedAt: FieldValue.serverTimestamp()
        },
        { merge: true }
      );
    });
    usuariosProcesados++;
  }

  await confirmarOperacionesEnLotes(db, ops);
  return { usuariosProcesados };
}
