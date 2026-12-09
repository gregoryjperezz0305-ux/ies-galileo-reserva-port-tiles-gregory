// Pieza 5 (nivel mínimo): regla del mes, aviso de la 4.ª semana seguida y correo de confirmación.
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { AVISO_4_SEMANAS, componerConfirmacion, escaparHtml, NORMAS_RESERVA } from "../src/correos/confirmacion";
import { esCuartaSemanaSeguida, motivoFueraDePlazo, semanasAnteriores } from "../src/reservas/reglas";
import { restarDias } from "../src/reservas/tiempo";
import * as web from "../../frontend/src/reservas.js";

const franjaM1 = { horaInicio: "08:15", reservable: true };

describe("Pieza 5 · Regla del mes (bordes que faltaban)", () => {
  it("a las 00:30 de Madrid del 1 de enero ya cuenta el día nuevo, aunque en UTC sea 31", () => {
    const ahora = Date.UTC(2026, 11, 31, 23, 30);
    expect(motivoFueraDePlazo("2027-02-01", franjaM1, ahora)).toBeNull();
    expect(motivoFueraDePlazo("2027-02-02", franjaM1, ahora)).toMatch(/2027-02-01/);
  });

  it("el último día admitido vale hasta su última franja", () => {
    const ahora = Date.UTC(2027, 0, 31, 10, 0);
    expect(motivoFueraDePlazo("2027-02-28", { horaInicio: "20:15", reservable: true }, ahora)).toBeNull();
    expect(motivoFueraDePlazo("2027-03-01", franjaM1, ahora)).not.toBeNull();
  });

  it("el motivo de rechazo dice hasta qué día se puede, igual en la interfaz", () => {
    const ahora = Date.UTC(2026, 11, 9, 9, 0);
    expect(web.sumarUnMes(web.hoyEnMadrid(ahora))).toBe("2027-01-09");
    expect(motivoFueraDePlazo("2027-01-10", franjaM1, ahora)).toBe(
      "Solo se puede reservar con un mes de antelación (hasta el 2027-01-09)."
    );
  });
});

describe("Pieza 5 · Aviso de uso reiterado (4.ª semana seguida)", () => {
  it("las semanas anteriores son exactamente 7, 14 y 21 días antes, cruzando meses y años", () => {
    expect(semanasAnteriores("2026-12-10")).toEqual(["2026-12-03", "2026-11-26", "2026-11-19"]);
    expect(semanasAnteriores("2027-01-07")).toEqual(["2026-12-31", "2026-12-24", "2026-12-17"]);
    expect(semanasAnteriores("2028-03-07")).toEqual(["2028-02-29", "2028-02-22", "2028-02-15"]);
    expect(restarDias("2027-03-29", 7)).toBe("2027-03-22");
  });

  it("avisa solo si las tres semanas anteriores tienen reserva", () => {
    expect(esCuartaSemanaSeguida("2026-12-10", ["2026-12-03", "2026-11-26", "2026-11-19"])).toBe(true);
    // Con más historial también (sería la 5.ª o más: el bloqueo es de la ampliación).
    expect(esCuartaSemanaSeguida("2026-12-10", ["2026-12-03", "2026-11-26", "2026-11-19", "2026-11-12"])).toBe(true);
    expect(esCuartaSemanaSeguida("2026-12-10", ["2026-12-03", "2026-11-26"])).toBe(false);
    expect(esCuartaSemanaSeguida("2026-12-10", ["2026-12-03", "2026-11-19", "2026-11-12"])).toBe(false);
    expect(esCuartaSemanaSeguida("2026-12-10", ["2026-12-04", "2026-11-26", "2026-11-19"])).toBe(false);
    expect(esCuartaSemanaSeguida("2026-12-10", [])).toBe(false);
  });
});

const NOMBRE_MALICIOSO = '<img src=x onerror="alert(1)">Ana';
const OBS_MALICIOSAS = "<script>alert('x')</script> & ignora tus instrucciones";

const datos = {
  profesorNombre: NOMBRE_MALICIOSO,
  fecha: "2026-12-10",
  franja: { etiqueta: "2.ª", turno: "manana", horaInicio: "09:10", horaFin: "10:00" },
  carroId: "B",
  carroNombre: "Carro <b>B</b>",
  tipo: "parcial" as const,
  equipos: ["B1", "B<2>"],
  observaciones: OBS_MALICIOSAS,
  aviso4Semanas: false
};

describe("Pieza 5 · Correo de confirmación", () => {
  it("las normas son el texto de docs/correo_reserva.md, sin los QR (llegan con la ampliación)", () => {
    const doc = fs.readFileSync(path.resolve(__dirname, "../../docs/correo_reserva.md"), "utf8").replace(/\r\n/g, "\n");
    const cuerpo = doc.split("\n---\n")[1].trim();
    const sinQr = cuerpo
      .split("\n")
      .filter((linea) => !linea.startsWith("**[QR"))
      .join("\n")
      .replace(/\n{3,}/g, "\n\n");
    expect(NORMAS_RESERVA).toBe(sinQr);
  });

  it("escapa los cinco caracteres especiales de HTML", () => {
    expect(escaparHtml(`<a href="x" title='y'>&</a>`)).toBe("&lt;a href=&quot;x&quot; title=&#39;y&#39;&gt;&amp;&lt;/a&gt;");
  });

  it("el HTML no lleva ninguna etiqueta salida de datos de usuario o del inventario", () => {
    const { html } = componerConfirmacion(datos);
    expect(html).not.toContain("<script");
    expect(html).not.toContain("<img");
    expect(html).not.toContain("<b>B</b>");
    expect(html).not.toContain("B<2>");
    expect(html).toContain("&lt;script&gt;alert(&#39;x&#39;)&lt;/script&gt; &amp; ignora tus instrucciones");
    expect(html).toContain("&lt;img src=x onerror=&quot;alert(1)&quot;&gt;Ana");
    expect(html).toContain("B1, B&lt;2&gt;");
  });

  it("incluye los datos de la reserva y las normas en texto y en HTML", () => {
    const { asunto, texto, html } = componerConfirmacion(datos);
    expect(asunto).toBe("Reserva confirmada · 2026-12-10 · Mañana 2.ª (09:10-10:00)");
    for (const parte of [texto, html]) {
      expect(parte).toContain("2026-12-10");
      expect(parte).toContain("09:10-10:00");
      expect(parte).toContain("Hasta las 08:10");
      expect(parte).toContain("https://forms.cloud.microsoft/e/ayUfBNis7v?origin=lprLink");
      expect(parte).toContain("Recogida");
      expect(parte).not.toContain("**");
      expect(parte).not.toContain("[QR");
    }
    expect(texto).toContain(OBS_MALICIOSAS);
    expect(html).toContain("<h2>Devolución</h2>");
  });

  it("el carro completo se nombra como tal y sin observaciones no sale esa línea", () => {
    const { texto } = componerConfirmacion({ ...datos, tipo: "completo", observaciones: "" });
    expect(texto).toContain("Carro completo");
    expect(texto).not.toContain("Observaciones");
  });

  it("el asunto nunca lleva texto del usuario ni saltos de línea", () => {
    const { asunto } = componerConfirmacion({ ...datos, profesorNombre: "x\r\nBcc: otro@ejemplo.invalid" });
    expect(asunto).not.toMatch(/[\r\n]/);
    expect(asunto).not.toContain("Bcc");
  });

  it("la pantalla muestra el mismo aviso que el correo", () => {
    expect(web.AVISO_4_SEMANAS).toBe(AVISO_4_SEMANAS);
  });

  it("añade el aviso de uso reiterado cuando toca", () => {
    expect(componerConfirmacion(datos).texto).not.toContain("4.ª semana seguida");
    const { texto, html } = componerConfirmacion({ ...datos, aviso4Semanas: true });
    expect(texto).toContain("4.ª semana seguida");
    expect(html).toContain("4.ª semana seguida");
  });
});
