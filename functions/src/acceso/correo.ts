import { crearEnviadorSmtp } from "../correos/smtp";

export async function enviarCodigoPorSmtp(destino: string, codigo: string): Promise<void> {
  await crearEnviadorSmtp()({
    para: destino,
    asunto: "Tu código de acceso · Reserva de portátiles",
    texto: [
      `Tu código de acceso es: ${codigo}`,
      "",
      "Caduca en 10 minutos y solo sirve una vez.",
      "Si no lo has pedido, ignora este correo."
    ].join("\n")
  });
}
