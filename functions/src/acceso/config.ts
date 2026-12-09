type Entorno = Record<string, string | undefined>;

const SECRETO_SOLO_EMULADOR = "secreto-publico-solo-para-el-emulador-local";

export function secretoOtp(env: Entorno): string {
  if (env.OTP_SECRET) {
    if (env.OTP_SECRET.length < 32) throw new Error("OTP_SECRET debe tener al menos 32 caracteres.");
    return env.OTP_SECRET;
  }
  if (env.FUNCTIONS_EMULATOR === "true") return SECRETO_SOLO_EMULADOR;
  throw new Error("Falta la variable de entorno OTP_SECRET.");
}

export function configSmtp(env: Entorno) {
  const emulador = env.FUNCTIONS_EMULATOR === "true";
  const host = env.SMTP_HOST || (emulador ? "127.0.0.1" : undefined);
  if (!host) throw new Error("Falta la variable de entorno SMTP_HOST.");
  return {
    host,
    port: Number(env.SMTP_PORT || 1025),
    from: env.SMTP_FROM || "reservas@ejemplo.invalid",
    user: env.SMTP_USER,
    pass: env.SMTP_PASS
  };
}
