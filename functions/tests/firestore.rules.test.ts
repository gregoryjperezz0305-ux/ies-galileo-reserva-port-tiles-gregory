import fs from "node:fs";
import path from "node:path";
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  RulesTestEnvironment
} from "@firebase/rules-unit-testing";
import { collection, deleteDoc, doc, getDoc, getDocs, query, setDoc, updateDoc, where } from "firebase/firestore";
import { afterAll, beforeAll, beforeEach, describe, it } from "vitest";

const PROJECT_ID = "demo-reserva-portatiles";
const RUTA_RULES = path.resolve(__dirname, "../../firestore.rules");

describe("Pieza 1 · Reglas de seguridad de Firestore", () => {
  let testEnv: RulesTestEnvironment;

  beforeAll(async () => {
    const [host, portStr] = (process.env.FIRESTORE_EMULATOR_HOST || "127.0.0.1:8080").split(":");
    testEnv = await initializeTestEnvironment({
      projectId: PROJECT_ID,
      firestore: {
        host,
        port: Number(portStr),
        rules: fs.readFileSync(RUTA_RULES, "utf8")
      }
    });
  });

  beforeEach(async () => {
    await testEnv.clearFirestore();
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await setDoc(doc(db, "carros", "A"), {
        nombre: "Biblioteca",
        modo: "ambos",
        activo: true,
        orden: 1
      });
      await setDoc(doc(db, "portatiles", "A_BIBLIO_1"), {
        carroId: "A",
        nombre: "BIBLIO 1",
        numeroSerie: "SN1",
        numeroEduca: "ED1",
        estado: "disponible",
        notas: "",
        activo: true
      });
      await setDoc(doc(db, "usuarios", "prof-01"), {
        email: "profesor01@ejemplo.invalid",
        nombre: "Ana Lorente",
        rol: "profesor",
        activo: true
      });
      await setDoc(doc(db, "usuarios", "prof-02"), {
        email: "profesor02@ejemplo.invalid",
        nombre: "Bruno Castaño",
        rol: "profesor",
        activo: true
      });
      await setDoc(doc(db, "usuarios", "coord-01"), {
        email: "coordinadora@ejemplo.invalid",
        nombre: "Coordinadora",
        rol: "coordinadora_tic",
        activo: true
      });
      await setDoc(doc(db, "usuarios", "baja-01"), {
        email: "baja@ejemplo.invalid",
        nombre: "De baja",
        rol: "coordinadora_tic",
        activo: false
      });
      await setDoc(doc(db, "prestamos", "p1"), { portatilId: "A_BIBLIO_1", estado: "activo" });
      await setDoc(doc(db, "incidencias", "propia"), { uidProfesor: "prof-01", descripcion: "x" });
      await setDoc(doc(db, "incidencias", "ajena"), { uidProfesor: "prof-02", descripcion: "y" });
      await setDoc(doc(db, "otp_codigos", "h1"), { codigoHash: "z" });
      await setDoc(doc(db, "franjas", "m1"), { etiqueta: "1.ª", reservable: true });
      await setDoc(doc(db, "reservas", "propia"), { uidProfesor: "prof-01", estado: "confirmada" });
      await setDoc(doc(db, "reservas", "ajena"), { uidProfesor: "prof-02", estado: "confirmada" });
      await setDoc(doc(db, "cerrojos", "c1"), { version: 1 });
      await setDoc(doc(db, "usuarios", "admin-01"), {
        email: "admin@ejemplo.invalid",
        nombre: "Admin",
        rol: "admin",
        activo: true
      });
    });
  });

  afterAll(async () => {
    await testEnv.cleanup();
  });

  it("deniega lectura y escritura a usuarios no autenticados", async () => {
    const anonDb = testEnv.unauthenticatedContext().firestore();
    await assertFails(getDoc(doc(anonDb, "carros", "A")));
    await assertFails(getDoc(doc(anonDb, "portatiles", "A_BIBLIO_1")));
    await assertFails(getDoc(doc(anonDb, "usuarios", "prof-01")));
  });

  it("permite al profesor leer carros, portátiles y su propio perfil, pero le deniega escribir o ver otros usuarios", async () => {
    const profDb = testEnv.authenticatedContext("prof-01", { rol: "profesor" }).firestore();

    await assertSucceeds(getDoc(doc(profDb, "carros", "A")));
    await assertSucceeds(getDoc(doc(profDb, "portatiles", "A_BIBLIO_1")));
    await assertSucceeds(getDoc(doc(profDb, "usuarios", "prof-01")));

    await assertFails(getDoc(doc(profDb, "usuarios", "prof-02")));
    await assertFails(getDocs(collection(profDb, "usuarios")));
    await assertFails(
      setDoc(doc(profDb, "carros", "D"), { nombre: "D", modo: "reserva", activo: true, orden: 4 })
    );
    await assertFails(updateDoc(doc(profDb, "portatiles", "A_BIBLIO_1"), { estado: "mantenimiento" }));
    await assertFails(updateDoc(doc(profDb, "usuarios", "prof-01"), { rol: "admin" }));
  });

  it("permite a coordinadora_tic gestionar carros, portátiles y profesores, pero le deniega crear/modificar admins o datos inválidos", async () => {
    const coordDb = testEnv
      .authenticatedContext("coord-01", { rol: "coordinadora_tic" })
      .firestore();

    await assertSucceeds(
      setDoc(doc(coordDb, "carros", "D"), {
        nombre: "Carro D",
        modo: "prestamo",
        activo: true,
        orden: 4
      })
    );
    await assertSucceeds(
      updateDoc(doc(coordDb, "portatiles", "A_BIBLIO_1"), { estado: "mantenimiento" })
    );

    // Estado inválido ("reservado" no es estado válido de portátil) o notas > 300
    await assertFails(
      updateDoc(doc(coordDb, "portatiles", "A_BIBLIO_1"), { estado: "reservado" })
    );
    await assertFails(
      updateDoc(doc(coordDb, "portatiles", "A_BIBLIO_1"), { notas: "x".repeat(301) })
    );

    // Puede crear profesor, no puede crear ni editar admin
    await assertSucceeds(
      setDoc(doc(coordDb, "usuarios", "prof-03"), {
        email: "profesor03@ejemplo.invalid",
        nombre: "Carla",
        rol: "profesor",
        activo: true
      })
    );
    await assertSucceeds(updateDoc(doc(coordDb, "usuarios", "prof-01"), { activo: false }));
    await assertFails(
      setDoc(doc(coordDb, "usuarios", "nuevo-admin"), {
        email: "mal@ejemplo.invalid",
        nombre: "Escalada",
        rol: "admin",
        activo: true
      })
    );
    await assertFails(updateDoc(doc(coordDb, "usuarios", "admin-01"), { activo: false }));
  });

  it("permite al admin gestionar cualquier rol de usuario", async () => {
    const adminDb = testEnv.authenticatedContext("admin-01", { rol: "admin" }).firestore();
    await assertSucceeds(
      setDoc(doc(adminDb, "usuarios", "coord-02"), {
        email: "coord2@ejemplo.invalid",
        nombre: "Coordinadora 2",
        rol: "coordinadora_tic",
        activo: true
      })
    );
  });

  const como = (uid: string, rol: string) => testEnv.authenticatedContext(uid, { rol }).firestore();

  it("aísla préstamos e incidencias ajenas del profesor", async () => {
    const prof = como("prof-01", "profesor");
    await assertFails(getDoc(doc(prof, "prestamos", "p1")));
    await assertFails(getDocs(collection(prof, "prestamos")));
    await assertSucceeds(getDoc(doc(prof, "incidencias", "propia")));
    await assertSucceeds(getDocs(query(collection(prof, "incidencias"), where("uidProfesor", "==", "prof-01"))));
    await assertFails(getDoc(doc(prof, "incidencias", "ajena")));
    await assertFails(getDocs(collection(prof, "incidencias")));
  });

  it("permite a la coordinadora leer préstamos e incidencias", async () => {
    const coord = como("coord-01", "coordinadora_tic");
    await assertSucceeds(getDocs(collection(coord, "prestamos")));
    await assertSucceeds(getDocs(collection(coord, "incidencias")));
  });

  it("nadie lee ni escribe los códigos de acceso ni el registro de correos", async () => {
    const adminDb = como("admin-01", "admin");
    await assertFails(getDoc(doc(adminDb, "otp_codigos", "h1")));
    await assertFails(setDoc(doc(adminDb, "otp_codigos", "h2"), { codigoHash: "z" }));
    await assertFails(getDocs(collection(adminDb, "correos_log")));
    for (const db of [adminDb, como("coord-01", "coordinadora_tic"), como("prof-01", "profesor")]) {
      await assertFails(setDoc(doc(db, "correos_log", "r1_confirmacion"), { estado: "enviado" }));
    }
  });

  it("corta el acceso de quien se desactiva, cambia de rol o no está en la lista", async () => {
    await assertFails(getDoc(doc(como("baja-01", "coordinadora_tic"), "carros", "A")));
    await assertFails(getDocs(collection(como("baja-01", "coordinadora_tic"), "usuarios")));
    // El token dice admin pero la ficha dice profesor.
    await assertFails(getDocs(collection(como("prof-01", "admin"), "usuarios")));
    await assertFails(getDoc(doc(como("intruso", "admin"), "carros", "A")));
    await assertFails(getDoc(doc(testEnv.authenticatedContext("autoregistrado").firestore(), "carros", "A")));
  });

  it("cada docente lee sus reservas y las franjas, pero no las reservas ajenas", async () => {
    const prof = como("prof-01", "profesor");
    await assertSucceeds(getDocs(collection(prof, "franjas")));
    await assertSucceeds(getDoc(doc(prof, "reservas", "propia")));
    await assertSucceeds(getDocs(query(collection(prof, "reservas"), where("uidProfesor", "==", "prof-01"))));
    await assertFails(getDoc(doc(prof, "reservas", "ajena")));
    await assertFails(getDocs(collection(prof, "reservas")));
    await assertSucceeds(getDocs(collection(como("coord-01", "coordinadora_tic"), "reservas")));
  });

  it("los préstamos solo los escribe el servidor y el profesor no los ve", async () => {
    const nuevo = { portatilId: "A_BIBLIO_1", estado: "activo", alumnoNombre: "Alumno Ficticio 01" };
    for (const db of [como("prof-01", "profesor"), como("coord-01", "coordinadora_tic"), como("admin-01", "admin")]) {
      await assertFails(setDoc(doc(db, "prestamos", "nuevo"), nuevo));
      await assertFails(updateDoc(doc(db, "prestamos", "p1"), { estado: "devuelto" }));
    }
    await assertSucceeds(getDoc(doc(como("admin-01", "admin"), "prestamos", "p1")));
    await assertFails(getDoc(doc(como("prof-01", "profesor"), "prestamos", "p1")));
  });

  it("el estado «prestado» solo lo ponen y lo quitan préstamos y devoluciones", async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), "portatiles", "A_BIBLIO_2"), {
        carroId: "A",
        nombre: "BIBLIO 2",
        estado: "prestado",
        notas: "",
        activo: true
      });
    });
    const equipo = { carroId: "A", nombre: "BIBLIO 9", estado: "prestado", notas: "", activo: true };
    for (const db of [como("coord-01", "coordinadora_tic"), como("admin-01", "admin")]) {
      await assertFails(updateDoc(doc(db, "portatiles", "A_BIBLIO_1"), { estado: "prestado" }));
      await assertFails(setDoc(doc(db, "portatiles", "A_BIBLIO_9"), equipo));
      await assertFails(updateDoc(doc(db, "portatiles", "A_BIBLIO_2"), { estado: "disponible" }));
      await assertFails(updateDoc(doc(db, "portatiles", "A_BIBLIO_2"), { estado: "mantenimiento" }));
      await assertFails(deleteDoc(doc(db, "portatiles", "A_BIBLIO_2")));
      // Sí puede tocar las notas de un equipo prestado sin cambiar su estado.
      await assertSucceeds(updateDoc(doc(db, "portatiles", "A_BIBLIO_2"), { notas: "Cargador aparte" }));
    }
    const coord = como("coord-01", "coordinadora_tic");
    await assertSucceeds(updateDoc(doc(coord, "portatiles", "A_BIBLIO_1"), { estado: "mantenimiento" }));
    await assertSucceeds(updateDoc(doc(coord, "portatiles", "A_BIBLIO_1"), { estado: "disponible" }));
  });

  it("las reservas, franjas y cerrojos solo los escribe el servidor", async () => {
    for (const db of [como("prof-01", "profesor"), como("admin-01", "admin")]) {
      await assertFails(setDoc(doc(db, "reservas", "nueva"), { uidProfesor: "prof-01", estado: "confirmada" }));
      await assertFails(updateDoc(doc(db, "reservas", "propia"), { estado: "cancelada" }));
      await assertFails(updateDoc(doc(db, "franjas", "m1"), { reservable: false }));
      await assertFails(getDoc(doc(db, "cerrojos", "c1")));
      await assertFails(setDoc(doc(db, "cerrojos", "c2"), { version: 1 }));
    }
  });
});
