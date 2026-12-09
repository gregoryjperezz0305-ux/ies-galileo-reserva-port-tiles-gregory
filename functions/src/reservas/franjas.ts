import { Firestore } from "firebase-admin/firestore";
import { crearSiNoExisten } from "../inventario/repositorio";
import { Franja } from "./tipos";

/** Carga inicial del horario (data/franjas.json). Lo que ya existe no se toca. */
export function importarFranjas(db: Firestore, franjas: Franja[], actorUid: string): Promise<number> {
  return crearSiNoExisten(
    db,
    franjas.map(({ id, ...datos }) => ({ ref: db.collection("franjas").doc(id), datos })),
    actorUid
  );
}
