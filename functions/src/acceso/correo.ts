import { createTransport } from "nodemailer";
import { configSmtp } from "./config";

export async function enviarCodigoPorSmtp(destino: string, codigo: string): Promise<void> {
  const { host, port, from, user, pass } = configSmtp(process.env);
  const transporte = createTransport({
    host,
    port,
    secure: port === 465,
    auth: user ? { user, pass } : undefined,
    connectionTimeout: 5000,
    socketTimeout: 5000
  });
  await transporte.sendMail({
    from,
    to: destino,
    subject: "Tu código de acceso · Reserva de portátiles",
    text: [
      `Tu código de acceso es: ${codigo}`,
      "",
      "Caduca en 10 minutos y solo sirve una vez.",
      "Si no lo has pedido, ignora este correo."
    ].join("\n")
  });
}
