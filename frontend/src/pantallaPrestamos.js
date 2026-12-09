// Pantalla «Préstamos al alumnado» (solo coordinadora TIC y admin).
// Los datos del alumno se pintan siempre con textContent.
import { collection, onSnapshot, query, where } from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import { db, functions } from "./firebase.js";
import { plazoPrestamo, portatilesPrestables } from "./prestamos.js";
import { hoyEnMadrid } from "./reservas.js";

const el = (id) => document.getElementById(id);
const crear = httpsCallable(functions, "crearPrestamo");
const devolver = httpsCallable(functions, "devolverPrestamo");

const ESTADOS_DEVOLUCION = [
  ["optimas_condiciones", "Óptimas condiciones"],
  ["pequenos_desperfectos", "Pequeños desperfectos"],
  ["no_apto", "No apto (pasa a mantenimiento)"]
];
const PLAZOS = { vencido: ["Vencido", "danger"], proximo: ["Vence pronto", "warn"], en_plazo: ["En plazo", "ok"] };

let carros = [];
let portatiles = [];
let activos = [];
let suscripcion = null;
let enviando = false;

function nodo(etiqueta, texto, clase) {
  const n = document.createElement(etiqueta);
  if (texto) n.textContent = texto;
  if (clase) n.className = clase;
  return n;
}

function estado(texto, esError = false) {
  el("prestamo-status").textContent = texto;
  el("prestamo-status").className = `status ${esError ? "error" : "ok"}`;
}

const mensajeDe = (err) =>
  err.code && err.code !== "functions/internal" ? err.message : "No se ha podido completar. Inténtalo de nuevo.";

const nombreEquipo = (id) => portatiles.find((p) => p.id === id)?.nombre ?? id;

function pintarSelector() {
  const select = el("prestamo-portatil");
  const previo = select.value;
  select.textContent = "";
  const opciones = portatilesPrestables(carros, portatiles);
  const vacia = nodo("option", opciones.length ? "Elige un portátil" : "No hay portátiles disponibles para préstamo");
  vacia.value = "";
  select.appendChild(vacia);
  opciones.forEach((p) => {
    const opcion = nodo("option", `${p.carroId} · ${p.nombre}`);
    opcion.value = p.id;
    select.appendChild(opcion);
  });
  select.value = opciones.some((p) => p.id === previo) ? previo : "";
}

function filaPrestamo(p, hoy) {
  const li = nodo("li");
  const [textoPlazo, clase] = PLAZOS[plazoPrestamo(p.fechaFin, hoy)];
  const cabecera = nodo("div");
  cabecera.append(
    nodo("strong", `${p.carroId} · ${nombreEquipo(p.portatilId)}`),
    nodo("span", textoPlazo, `badge ${clase}`)
  );
  li.append(
    cabecera,
    nodo("p", `${p.alumnoNombre} (${p.alumnoCurso} ${p.alumnoGrupo}) · Tel. ${p.alumnoTelefono ?? "—"}`),
    nodo("p", `Del ${p.fechaInicio} al ${p.fechaFin}`, "hint")
  );

  const acciones = nodo("div", "", "actions");
  const select = nodo("select");
  select.setAttribute("aria-label", "Estado del portátil al devolverlo");
  const vacia = nodo("option", "Estado al devolver…");
  vacia.value = "";
  select.appendChild(vacia);
  ESTADOS_DEVOLUCION.forEach(([valor, texto]) => {
    const opcion = nodo("option", texto);
    opcion.value = valor;
    select.appendChild(opcion);
  });
  const boton = nodo("button", "Registrar devolución", "btn small");
  boton.type = "button";
  boton.addEventListener("click", () => registrarDevolucion(p, select.value, boton));
  acciones.append(select, boton);
  li.appendChild(acciones);
  return li;
}

function pintarActivos() {
  const lista = el("lista-prestamos");
  lista.textContent = "";
  const hoy = hoyEnMadrid();
  const ordenados = [...activos].sort((a, b) => a.fechaFin.localeCompare(b.fechaFin));
  ordenados.forEach((p) => lista.appendChild(filaPrestamo(p, hoy)));
  if (ordenados.length === 0) lista.appendChild(nodo("li", "No hay préstamos activos.", "hint"));
}

async function registrarDevolucion(prestamo, estadoDevolucion, boton) {
  if (!estadoDevolucion) {
    estado("Elige el estado en que vuelve el portátil.", true);
    return;
  }
  boton.disabled = true;
  try {
    await devolver({ prestamoId: prestamo.id, estadoDevolucion });
    estado(
      estadoDevolucion === "no_apto"
        ? `${nombreEquipo(prestamo.portatilId)} devuelto: pasa a mantenimiento.`
        : `${nombreEquipo(prestamo.portatilId)} devuelto y disponible.`
    );
  } catch (err) {
    estado(mensajeDe(err), true);
    boton.disabled = false;
  }
}

el("form-prestamo").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (enviando) return;
  enviando = true;
  e.submitter.disabled = true;
  try {
    const portatilId = el("prestamo-portatil").value;
    if (!portatilId) throw new Error("Elige un portátil.");
    await crear({
      portatilId,
      alumnoNombre: el("prestamo-nombre").value,
      alumnoCurso: el("prestamo-curso").value,
      alumnoGrupo: el("prestamo-grupo").value,
      alumnoTelefono: el("prestamo-telefono").value,
      fechaInicio: el("prestamo-inicio").value,
      fechaFin: el("prestamo-fin").value
    });
    estado(`Préstamo de ${nombreEquipo(portatilId)} registrado.`);
    limpiarFormulario();
  } catch (err) {
    estado(err.code ? mensajeDe(err) : err.message, true);
  } finally {
    enviando = false;
    e.submitter.disabled = false;
  }
});

function limpiarFormulario() {
  el("form-prestamo").reset();
  const hoy = hoyEnMadrid();
  el("prestamo-inicio").value = hoy;
  el("prestamo-fin").min = hoy;
}

export function actualizarInventarioPrestamos(listaCarros, listaPortatiles) {
  carros = listaCarros;
  portatiles = listaPortatiles;
  if (!suscripcion) return;
  pintarSelector();
  pintarActivos();
}

export function iniciarPrestamos() {
  detenerPrestamos();
  limpiarFormulario();
  suscripcion = onSnapshot(
    query(collection(db, "prestamos"), where("estado", "==", "activo")),
    (snap) => {
      activos = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      pintarActivos();
    },
    () => estado("No se han podido cargar los préstamos.", true)
  );
  pintarSelector();
}

// En un equipo compartido no deben quedar datos de alumnos en la página.
export function detenerPrestamos() {
  if (suscripcion) suscripcion();
  suscripcion = null;
  activos = [];
  carros = [];
  portatiles = [];
  el("lista-prestamos").textContent = "";
  el("prestamo-portatil").textContent = "";
  el("prestamo-status").textContent = "";
  el("form-prestamo").reset();
}
