import { initializeApp } from "firebase/app";
import { browserSessionPersistence, connectAuthEmulator, getAuth, setPersistence } from "firebase/auth";
import { getFirestore, connectFirestoreEmulator } from "firebase/firestore";
import { getFunctions, connectFunctionsEmulator } from "firebase/functions";

// En local no hace falta nada: sin variables VITE_* se usa el proyecto demo- de los emuladores.
// Para el despliegue real se rellenan en frontend/.env.production (ver .env.example y docs/despliegue.md).
// La configuración web de Firebase es pública (no es un secreto); lo que protege los datos son las reglas.
const env = import.meta.env;
const firebaseConfig = {
  projectId: env.VITE_FIREBASE_PROJECT_ID || "demo-reserva-portatiles",
  apiKey: env.VITE_FIREBASE_API_KEY || "demo-api-key-solo-emulador",
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN || "demo-reserva-portatiles.firebaseapp.com",
  ...(env.VITE_FIREBASE_APP_ID ? { appId: env.VITE_FIREBASE_APP_ID } : {})
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
// Ordenadores compartidos del centro: la sesión muere al cerrar la pestaña, no queda guardada en el navegador.
export const persistenciaLista = setPersistence(auth, browserSessionPersistence);
export const db = getFirestore(app);
export const functions = getFunctions(app, env.VITE_FUNCTIONS_REGION || "us-central1");

const host = window.location.hostname || "127.0.0.1";
if (host === "127.0.0.1" || host === "localhost") {
  connectAuthEmulator(auth, `http://${host}:9099`, { disableWarnings: true });
  connectFirestoreEmulator(db, host, 8080);
  connectFunctionsEmulator(functions, host, 5001);
}
