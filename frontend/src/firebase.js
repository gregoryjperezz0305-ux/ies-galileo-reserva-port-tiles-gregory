import { initializeApp } from "firebase/app";
import { getAuth, connectAuthEmulator } from "firebase/auth";
import { getFirestore, connectFirestoreEmulator } from "firebase/firestore";

const firebaseConfig = {
  projectId: "demo-reserva-portatiles",
  apiKey: "demo-api-key-solo-emulador",
  authDomain: "demo-reserva-portatiles.firebaseapp.com"
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);

const host = window.location.hostname || "127.0.0.1";
if (host === "127.0.0.1" || host === "localhost") {
  connectAuthEmulator(auth, `http://${host}:9099`, { disableWarnings: true });
  connectFirestoreEmulator(db, host, 8080);
}

export function getFunctionsBaseUrl() {
  return `http://${host}:5001/demo-reserva-portatiles/us-central1`;
}
