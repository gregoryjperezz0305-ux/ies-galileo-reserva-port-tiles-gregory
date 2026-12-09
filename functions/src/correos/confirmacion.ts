// Correo de confirmación de reserva (R5.3). Todo lo que no es texto fijo se escapa en el HTML:
// nombres, observaciones y nombres del inventario los escriben personas.
import { NORMAS_RESERVA } from "./normas";

export { NORMAS_RESERVA };

export const AVISO_4_SEMANAS =
  "Aviso: es la 4.ª semana seguida que reservas este mismo día y franja. " +
  "Según las normas del centro, a la 5.ª semana seguida no se podrá reservar.";

export interface DatosConfirmacion {
  profesorNombre: string;
  fecha: string;
  franja: { etiqueta: string; turno: string; horaInicio: string; horaFin: string };
  carroId: string;
  carroNombre: string;
  tipo: "completo" | "parcial";
  equipos: string[];
  observaciones: string;
  aviso4Semanas: boolean;
}

export function escaparHtml(texto: string): string {
  return texto
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

const unaLinea = (texto: string) => texto.replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]+/g, " ").trim();

function horaMenosUna(hora: string): string {
  const [h, m] = hora.split(":").map(Number);
  const total = (h * 60 + m - 60 + 24 * 60) % (24 * 60);
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

/** Datos de la reserva como pares etiqueta/valor, en texto plano y sin escapar. */
function detalles(d: DatosConfirmacion): Array<[string, string]> {
  const turno = d.franja.turno === "tarde" ? "Tarde" : "Mañana";
  const filas: Array<[string, string]> = [
    ["Fecha", d.fecha],
    ["Franja", `${turno} ${d.franja.etiqueta} (${d.franja.horaInicio}-${d.franja.horaFin})`],
    ["Carro", `${d.carroNombre} (${d.carroId})`],
    ["Equipos", d.tipo === "completo" ? "Carro completo" : d.equipos.join(", ")]
  ];
  if (d.observaciones) filas.push(["Observaciones", d.observaciones]);
  filas.push(["Cancelación", `Hasta las ${horaMenosUna(d.franja.horaInicio)} de ese día, desde la aplicación.`]);
  return filas;
}

const normasEnTexto = () => NORMAS_RESERVA.replace(/^## /gm, "").replace(/\*\*/g, "");

function normasEnHtml(): string {
  return NORMAS_RESERVA.split("\n\n")
    .map((bloque) => {
      if (bloque.startsWith("## ")) return `<h2>${escaparHtml(bloque.slice(3))}</h2>`;
      const html = escaparHtml(bloque)
        .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
        .replace(/https:\/\/\S+/g, (url) => `<a href="${url}">${url}</a>`)
        .replace(/\n/g, "<br>");
      return `<p>${html}</p>`;
    })
    .join("\n");
}

export function componerConfirmacion(d: DatosConfirmacion): { asunto: string; texto: string; html: string } {
  const filas = detalles(d);
  // El asunto solo lleva datos validados por el servidor (fecha y franja), nunca texto libre.
  const asunto = unaLinea(`Reserva confirmada · ${d.fecha} · ${filas[1][1]}`);

  const texto = [
    `Hola, ${d.profesorNombre}:`,
    "",
    "Tu reserva de portátiles está confirmada.",
    "",
    ...filas.map(([etiqueta, valor]) => `${etiqueta}: ${valor}`),
    ...(d.aviso4Semanas ? ["", AVISO_4_SEMANAS] : []),
    "",
    normasEnTexto()
  ].join("\n");

  const html = [
    `<p>Hola, ${escaparHtml(d.profesorNombre)}:</p>`,
    "<p>Tu reserva de portátiles está confirmada.</p>",
    "<ul>",
    ...filas.map(([etiqueta, valor]) => `<li><strong>${etiqueta}:</strong> ${escaparHtml(valor)}</li>`),
    "</ul>",
    ...(d.aviso4Semanas ? [`<p><strong>${escaparHtml(AVISO_4_SEMANAS)}</strong></p>`] : []),
    normasEnHtml()
  ].join("\n");

  return { asunto, texto, html };
}
