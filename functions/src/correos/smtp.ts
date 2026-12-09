import { createTransport } from "nodemailer";
import { configSmtp } from "../acceso/config";

export interface MensajeCorreo {
  para: string;
  asunto: string;
  texto: string;
  html?: string;
}

export type EnviarCorreo = (mensaje: MensajeCorreo) => Promise<void>;

/** Envío por SMTP (Mailpit en local). La configuración sale de las variables de entorno. */
export function crearEnviadorSmtp(env: Record<string, string | undefined> = process.env): EnviarCorreo {
  const { host, port, from, user, pass } = configSmtp(env);
  const transporte = createTransport({
    host,
    port,
    secure: port === 465,
    auth: user ? { user, pass } : undefined,
    connectionTimeout: 5000,
    socketTimeout: 5000
  });
  return async ({ para, asunto, texto, html }) => {
    await transporte.sendMail({ from, to: para, subject: asunto, text: texto, html });
  };
}
