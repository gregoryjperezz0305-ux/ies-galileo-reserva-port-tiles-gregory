import { DocumentReference, FieldValue, Firestore } from "firebase-admin/firestore";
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

/**
 * Una importación nunca modifica lo que ya existe: la aplicación manda sobre el CSV.
 * Se usa create() para que una escritura concurrente falle en lugar de sobrescribirse.
 */
export async function crearSiNoExisten(
  db: Firestore,
  documentos: Array<{ ref: DocumentReference; datos: object }>,
  actorUid: string
): Promise<number> {
  if (documentos.length === 0) return 0;
  const snaps = await db.getAll(...documentos.map((d) => d.ref));
  const nuevos = documentos.filter((_, i) => !snaps[i].exists);
  await confirmarOperacionesEnLotes(
    db,
    nuevos.map(({ ref, datos }) => (batch: FirebaseFirestore.WriteBatch) => {
      batch.create(ref, { ...datos, updatedBy: actorUid, updatedAt: FieldValue.serverTimestamp() });
    })
  );
  return nuevos.length;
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
  carrosCreados: number;
  portatilesCreados: number;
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

  const carrosCreados = await crearSiNoExisten(
    db,
    parsed.carros.map((c) => ({ ref: db.collection("carros").doc(c.id), datos: c })),
    opciones.actorUid
  );
  const portatilesCreados = await crearSiNoExisten(
    db,
    parsed.portatiles.map((p) => ({ ref: db.collection("portatiles").doc(p.id), datos: p })),
    opciones.actorUid
  );

  return {
    carrosProcesados: parsed.carros.length,
    portatilesProcesados: parsed.portatiles.length,
    carrosCreados,
    portatilesCreados,
    incompletos: parsed.incompletos,
    errores: parsed.errores
  };
}

export async function importarUsuariosCsvEnFirestore(
  db: Firestore,
  contenidoCsv: string,
  actorUid: string
): Promise<{ usuariosProcesados: number; usuariosCreados: number }> {
  const lineas = contenidoCsv.replace(/^\uFEFF/, "").split(/\r?\n/).slice(1);
  const usuarios = new Map<string, object>();

  for (const raw of lineas) {
    const linea = raw.trim();
    if (!linea) continue;
    const [email, nombre, rol] = linea.split(",").map((c) => c.trim());
    const { id: _sinId, ...validado } = validarUsuarioInput({
      email,
      nombre,
      rol: rol as RolUsuario,
      activo: true
    });
    const docId = idUsuarioDesdeEmail(validado.email);
    if (usuarios.has(docId)) {
      throw new Error(`Usuario repetido o con identificador en conflicto en el CSV: ${docId}`);
    }
    usuarios.set(docId, validado);
  }

  const usuariosCreados = await crearSiNoExisten(
    db,
    [...usuarios].map(([id, datos]) => ({ ref: db.collection("usuarios").doc(id), datos })),
    actorUid
  );
  return { usuariosProcesados: usuarios.size, usuariosCreados };
}
