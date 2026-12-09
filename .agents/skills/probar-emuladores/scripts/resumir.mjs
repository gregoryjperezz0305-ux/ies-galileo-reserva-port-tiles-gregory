#!/usr/bin/env node
// Resume la salida de `npm test` (Vitest dentro de `firebase emulators:exec`).
// Uso: node .agents/skills/probar-emuladores/scripts/resumir.mjs <fichero.log>
// Sale con 0 si todo pasa, 1 si hay fallos o bloques sin ejecutar y 2 si no puede leer el log.
import fs from "node:fs";

const BLOQUES = [
  ["test:unit", "Unitarias"],
  ["test:emulators", "Contra el emulador de Firestore (servicios y firestore.rules)"],
  ["test:e2e", "De extremo a extremo (Auth + Functions + Firestore)"]
];

// Orden: la primera que casa decide. Solo «entorno» se puede atribuir a la máquina.
const CAUSAS = [
  [/Mailpit no responde/i, "entorno", "Mailpit apagado: `npm run mail` (o mailpit.exe)"],
  [/port taken|EADDRINUSE|Could not start .*Emulator/i, "entorno", "Puerto ocupado: apaga los emuladores abiertos (`npm start`) y repite"],
  [/error TS\d+|Transform failed|SyntaxError/, "compilación", "El código no compila: ninguna prueba de ese fichero se ha ejecutado"],
  [/AssertionError|expected .* to |toBe|toEqual|toMatch/i, "prueba", "Una comprobación no se cumple: revisa el código, no la prueba"],
  [/PERMISSION_DENIED|permission-denied/i, "prueba", "Permiso denegado inesperado: revisa firestore.rules o el rol"]
];

const ruta = process.argv[2];
let bruto;
try {
  bruto = fs.readFileSync(ruta, "utf8");
} catch {
  console.error(`No se puede leer el log: ${ruta ?? "(falta la ruta)"}`);
  process.exit(2);
}

const lineas = bruto.replace(/\x1b\[[0-9;]*m/g, "").replace(/\r\n/g, "\n").split("\n");

function clasificar(texto) {
  for (const [patron, tipo, consejo] of CAUSAS) if (patron.test(texto)) return { tipo, consejo };
  return { tipo: "revisar", consejo: "Causa no reconocida: lee el error completo en el log" };
}

function contar(lineaTests, lineaFicheros) {
  const n = (texto, clave) => Number(new RegExp(`(\\d+) ${clave}`).exec(texto ?? "")?.[1] ?? 0);
  return {
    pasan: n(lineaTests, "passed"),
    fallan: n(lineaTests, "failed"),
    omitidas: n(lineaTests, "skipped"),
    // Un fichero que no compila no suma pruebas fallidas: solo aparece en «Test Files».
    ficherosFallidos: n(lineaFicheros, "failed")
  };
}

// Trocea el log por los scripts de npm (`> test:unit`, …).
const inicios = BLOQUES.map(([script]) => lineas.findIndex((l) => l.trim() === `> ${script}`));
const resultados = BLOQUES.map(([script, nombre], i) => {
  const desde = inicios[i];
  if (desde < 0) return { nombre, ejecutado: false };
  const siguientes = inicios.filter((x) => x > desde);
  const tramo = lineas.slice(desde, siguientes.length ? Math.min(...siguientes) : lineas.length);
  const lineaTests = tramo.find((l) => /^\s+Tests\s+\d/.test(l));
  const lineaFicheros = tramo.find((l) => /^\s*Test Files\s+\d/.test(l));
  // Ficheros pedidos en el comando frente a los que Vitest dice haber ejecutado: si faltan, el total engaña.
  const pedidos = new Set((tramo.find((l) => /vitest run/.test(l)) ?? "").match(/tests\/[\w.-]+\.test\.ts/g) ?? []).size;
  const ejecutados = Number(/\((\d+)\)\s*$/.exec(lineaFicheros ?? "")?.[1] ?? 0);

  const fallos = new Map();
  tramo.forEach((l, j) => {
    // «FAIL fichero > prueba» o, si el fichero entero no se pudo cargar, «FAIL fichero [ fichero ]».
    const m = /^\s*FAIL\s+(\S+)\s+(?:>\s+(.+)|\[.*\])$/.exec(l);
    if (!m) return;
    const prueba = m[2] ?? "(el fichero entero)";
    const error = tramo.slice(j + 1).find((x) => x.trim() && !/^[\s❯⎯]/.test(x)) ?? "";
    fallos.set(`${m[1]} > ${prueba}`, { fichero: m[1], prueba, error: error.trim(), ...clasificar(error) });
  });
  // Fallos antes de Vitest (compilación o emulador que no arranca).
  const previo = tramo.find((l) => /error TS\d+|port taken|EADDRINUSE|Could not start/i.test(l));
  if (!lineaTests && previo) {
    fallos.set("arranque", { fichero: "-", prueba: "(antes de las pruebas)", error: previo.trim(), ...clasificar(previo) });
  }
  return { nombre, ejecutado: true, sinResultado: !lineaTests, ...(lineaTests ? contar(lineaTests, lineaFicheros) : {}), pedidos, ejecutados, fallos: [...fallos.values()] };
});

let hayProblema = false;
console.log("## Resumen de `npm test`\n");
console.log("| Bloque | Pasan | Fallan | Omitidas |\n| --- | --- | --- | --- |");
for (const r of resultados) {
  if (!r.ejecutado) {
    hayProblema = true;
    console.log(`| ${r.nombre} | — | — | — (no se ejecutó: falló un bloque anterior o se cortó) |`);
  } else if (r.sinResultado) {
    hayProblema = true;
    console.log(`| ${r.nombre} | — | — | — (no llegó a dar resultado) |`);
  } else {
    if (r.fallan > 0 || r.ficherosFallidos > 0) hayProblema = true;
    const sinCargar = r.fallos.filter((f) => f.prueba === "(el fichero entero)").length;
    const nota = sinCargar ? ` (+${sinCargar} fichero(s) que no llegaron a ejecutarse)` : "";
    console.log(`| ${r.nombre} | ${r.pasan} | ${r.fallan}${nota} | ${r.omitidas} |`);
  }
}

const fallos = resultados.flatMap((r) => r.fallos ?? []);
if (fallos.length) {
  hayProblema = true;
  console.log("\n## Fallos\n");
  for (const f of fallos) {
    console.log(`- **[${f.tipo}]** \`${f.fichero}\` › ${f.prueba}`);
    console.log(`  - Error: ${f.error || "(sin mensaje)"}`);
    console.log(`  - Qué hacer: ${f.consejo}`);
  }
  const soloEntorno = fallos.every((f) => f.tipo === "entorno");
  console.log(
    soloEntorno
      ? "\nTodos los fallos son del entorno. Arréglalo y repite: hasta entonces esas pruebas **no** cuentan como pasadas."
      : "\nHay fallos que no son del entorno: hay que revisar el código."
  );
}
const incompletos = resultados.filter((r) => r.ejecutado && !r.sinResultado && r.pedidos && r.ejecutados !== r.pedidos);
if (incompletos.length) {
  hayProblema = true;
  console.log("\n## Ficheros que no se ejecutaron\n");
  for (const r of incompletos) {
    console.log(`- ${r.nombre}: el comando pide ${r.pedidos} ficheros y Vitest informa de ${r.ejecutados}. Repite la ejecución: el total de ese bloque no es fiable.`);
  }
}
const omitidas = resultados.reduce((s, r) => s + (r.omitidas ?? 0), 0);
if (omitidas) console.log(`\nOmitidas: ${omitidas}. Suelen ser las de un fichero cuyo \`beforeAll\` falló: tampoco cuentan como pasadas.`);
if (!hayProblema) console.log("\nTodo en verde.");
process.exit(hayProblema ? 1 : 0);
