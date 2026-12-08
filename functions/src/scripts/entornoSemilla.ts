/** Resuelve a qué emulador escribe la semilla y rechaza cualquier destino que no sea local. */
export function entornoSemilla(env: Record<string, string | undefined>) {
  const projectId = env.GCLOUD_PROJECT || "demo-reserva-portatiles";
  const firestoreHost = env.FIRESTORE_EMULATOR_HOST || "127.0.0.1:8080";
  if (!projectId.startsWith("demo-")) {
    throw new Error(`La semilla solo admite proyectos "demo-*" (recibido: ${projectId}).`);
  }
  if (!/^(127\.0\.0\.1|localhost|\[::1\]):\d+$/.test(firestoreHost)) {
    throw new Error(`La semilla solo escribe en un emulador local (recibido: ${firestoreHost}).`);
  }
  return { projectId, firestoreHost };
}
