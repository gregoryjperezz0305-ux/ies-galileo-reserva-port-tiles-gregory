// Pantallas «Reservar» y «Mis reservas». Los datos de usuarios se pintan con textContent.
import { collection, onSnapshot, orderBy, query, where } from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import { db, functions } from "./firebase.js";
import { AVISO_4_SEMANAS, ahoraEnMadrid, equiposConIncidencia, horaLimiteCancelacion, hoyEnMadrid, sumarUnMes } from "./reservas.js";

const el = (id) => document.getElementById(id);
const consultar = httpsCallable(functions, "consultarDisponibilidad");
const crear = httpsCallable(functions, "crearReserva");
const cancelar = httpsCallable(functions, "cancelarReserva");

const ESTADOS = {
  confirmada: "Confirmada",
  recogida: "Recogida",
  devuelta: "Devuelta",
  cancelada: "Cancelada",
  no_presentada: "No presentada"
};

let sesion = null;
let franjas = [];
let portatiles = [];
let misReservas = [];
let reservasFuturas = [];
let disponibilidad = null;
let seleccion = new Set();
let suscripciones = [];
let consultaActual = 0;
let temporizador = null;
let enviando = false;

function nodo(etiqueta, texto, clase) {
  const n = document.createElement(etiqueta);
  if (texto) n.textContent = texto;
  if (clase) n.className = clase;
  return n;
}

function boton(texto, alPulsar, clase = "btn small") {
  const b = nodo("button", texto, clase);
  b.type = "button";
  b.addEventListener("click", alPulsar);
  return b;
}

function estado(id, texto, esError = false) {
  el(id).textContent = texto;
  el(id).className = `status ${esError ? "error" : "ok"}`;
}

const mensajeDe = (err) =>
  err.code && err.code !== "functions/internal" ? err.message : "No se ha podido completar. Inténtalo de nuevo.";

const franjaDe = (id) => franjas.find((f) => f.id === id);

function textoFranja(franjaId) {
  const f = franjaDe(franjaId);
  if (!f) return franjaId;
  const turno = f.id === "comida" ? "" : f.turno === "manana" ? "Mañana · " : "Tarde · ";
  return `${turno}${f.etiqueta} (${f.horaInicio}-${f.horaFin})`;
}

const nombreEquipo = (id) => portatiles.find((p) => p.id === id)?.nombre ?? id;

const textoEquipos = (r) =>
  r.tipo === "completo"
    ? `Carro ${r.carroId} completo`
    : `Carro ${r.carroId}: ${r.portatilIds.map(nombreEquipo).join(", ")}`;

function pintarFranjas() {
  const select = el("reserva-franja");
  const previa = select.value;
  select.textContent = "";
  franjas.forEach((f) => {
    const opcion = nodo("option", textoFranja(f.id) + (f.reservable ? "" : " · no reservable"));
    opcion.value = f.id;
    opcion.disabled = !f.reservable;
    select.appendChild(opcion);
  });

  if (previa && franjaDe(previa)?.reservable) {
    select.value = previa;
    return;
  }
  // Al entrar se propone la próxima franja que aún no ha empezado.
  const [hoy, hora] = ahoraEnMadrid().split(" ");
  const proxima = franjas.find((f) => f.reservable && (el("reserva-fecha").value > hoy || f.horaInicio > hora));
  if (proxima) {
    select.value = proxima.id;
    return;
  }
  const manana = new Date(`${hoy}T00:00:00Z`);
  manana.setUTCDate(manana.getUTCDate() + 1);
  el("reserva-fecha").value = manana.toISOString().slice(0, 10);
  select.value = franjas.find((f) => f.reservable)?.id ?? "";
}

function pedirDisponibilidad() {
  clearTimeout(temporizador);
  // Regla del mes: si la página sigue abierta al cambiar de día, los límites se mueven.
  const hoy = hoyEnMadrid();
  Object.assign(el("reserva-fecha"), { min: hoy, max: sumarUnMes(hoy) });
  temporizador = setTimeout(async () => {
    const fecha = el("reserva-fecha").value;
    const franjaId = el("reserva-franja").value;
    if (!sesion || !fecha || !franjaId) return;
    const numero = ++consultaActual;
    try {
      const { data } = await consultar({ fecha, franjaId });
      // Una respuesta antigua no debe pisar a la nueva ni aparecer tras cerrar sesión.
      if (numero !== consultaActual) return;
      disponibilidad = data;
      pintarDisponibilidad();
    } catch (err) {
      if (numero !== consultaActual) return;
      disponibilidad = null;
      el("reserva-carros").textContent = "";
      estado("reserva-aviso", mensajeDe(err), true);
    }
  }, 200);
}

function pintarDisponibilidad() {
  const contenedor = el("reserva-carros");
  contenedor.textContent = "";
  if (!disponibilidad) return;
  const { motivo, carros } = disponibilidad;
  estado("reserva-aviso", motivo ?? "", Boolean(motivo));

  const libres = new Set(carros.flatMap((c) => c.equipos.filter((e) => e.situacion === "libre").map((e) => e.id)));
  seleccion = new Set([...seleccion].filter((id) => libres.has(id)));

  carros.forEach((carro) => {
    const tarjeta = nodo("fieldset", "", "carro-reserva");
    tarjeta.appendChild(nodo("legend", `${carro.id} · ${carro.nombre} — ${carro.libres}/${carro.total} libres`));
    if (carro.reservadoCompleto) tarjeta.appendChild(nodo("p", "Reservado completo en esta franja.", "hint"));

    const lista = nodo("div", "", "equipos");
    carro.equipos.forEach((equipo) => {
      const etiqueta = nodo("label", "", `equipo ${equipo.situacion}`);
      const casilla = document.createElement("input");
      casilla.type = "checkbox";
      casilla.disabled = equipo.situacion !== "libre" || Boolean(motivo);
      casilla.checked = seleccion.has(equipo.id);
      casilla.addEventListener("change", () => {
        if (casilla.checked) seleccion.add(equipo.id);
        else seleccion.delete(equipo.id);
      });
      const texto = equipo.situacion === "libre" ? equipo.nombre : `${equipo.nombre} (${equipo.situacion})`;
      etiqueta.append(casilla, ` ${texto}`);
      lista.appendChild(etiqueta);
    });
    tarjeta.appendChild(lista);

    const acciones = nodo("div", "", "actions");
    const sueltos = boton("Reservar los marcados", () => {
      const portatilIds = carro.equipos.map((e) => e.id).filter((id) => seleccion.has(id));
      if (portatilIds.length === 0) {
        estado("reserva-status", `Marca algún portátil del carro ${carro.id}.`, true);
        return;
      }
      reservar({ carroId: carro.id, tipo: "parcial", portatilIds });
    });
    sueltos.disabled = Boolean(motivo) || carro.libres === 0 || enviando;
    const completo = boton("Reservar carro completo", () => reservar({ carroId: carro.id, tipo: "completo" }), "btn small secondary");
    completo.disabled = Boolean(motivo) || !carro.completaPosible || enviando;
    acciones.append(sueltos, completo);
    tarjeta.appendChild(acciones);
    contenedor.appendChild(tarjeta);
  });
}

async function reservar(peticion) {
  const fecha = el("reserva-fecha").value;
  const franjaId = el("reserva-franja").value;
  enviando = true;
  pintarDisponibilidad();
  try {
    const { data } = await crear({ ...peticion, fecha, franjaId, observaciones: el("reserva-observaciones").value });
    peticion.portatilIds?.forEach((id) => seleccion.delete(id));
    el("reserva-observaciones").value = "";
    const correo =
      data.correo === "enviado"
        ? "Te hemos enviado un correo con los detalles y las normas de uso."
        : "No se ha podido enviar el correo de confirmación, pero la reserva está guardada.";
    const aviso = data.aviso4Semanas ? ` ${AVISO_4_SEMANAS}` : "";
    estado("reserva-status", `Reserva confirmada: ${fecha}, ${textoFranja(franjaId)}, carro ${peticion.carroId}. ${correo}${aviso}`);
  } catch (err) {
    estado("reserva-status", mensajeDe(err), true);
  } finally {
    enviando = false;
    pedirDisponibilidad();
  }
}

function tarjetaReserva(r, proxima) {
  const fila = nodo("li");
  fila.appendChild(nodo("strong", `${r.fecha} · ${textoFranja(r.franjaId)} · ${textoEquipos(r)}`));
  fila.appendChild(nodo("div", `Estado: ${ESTADOS[r.estado] ?? r.estado}`));
  if (r.observaciones) fila.appendChild(nodo("div", `Observaciones: ${r.observaciones}`, "hint"));
  if (r.aviso4Semanas && proxima) fila.appendChild(nodo("div", "4.ª semana seguida en este día y franja", "badge warn"));
  if (!proxima) return fila;

  const averiados = equiposConIncidencia(r, portatiles);
  if (averiados.length) {
    fila.appendChild(
      nodo("div", `Aviso: ${averiados.join(", ")} ya no está operativo. La coordinadora TIC debe darte otro.`, "badge warn")
    );
  }

  const f = franjaDe(r.franjaId);
  if (r.estado !== "confirmada" || !f) return fila;
  const limite = horaLimiteCancelacion(f.horaInicio);
  if (ahoraEnMadrid() <= `${r.fecha} ${limite}`) {
    fila.appendChild(
      boton(`Cancelar (hasta las ${limite})`, async (e) => {
        e.target.disabled = true;
        try {
          await cancelar({ reservaId: r.id });
          estado("mis-reservas-status", "Reserva cancelada.");
          pedirDisponibilidad();
        } catch (err) {
          e.target.disabled = false;
          estado("mis-reservas-status", mensajeDe(err), true);
        }
      })
    );
  } else {
    fila.appendChild(nodo("div", "Ya no se puede cancelar: falta menos de 1 hora.", "hint"));
  }
  return fila;
}

const clave = (r) => `${r.fecha} ${franjaDe(r.franjaId)?.horaInicio ?? ""}`;

function pintarMisReservas() {
  const ahora = ahoraEnMadrid();
  const vigente = (r) =>
    ["confirmada", "recogida"].includes(r.estado) && `${r.fecha} ${franjaDe(r.franjaId)?.horaFin ?? "24:00"}` > ahora;
  const proximas = misReservas.filter(vigente).sort((a, b) => clave(a).localeCompare(clave(b)));
  const historial = misReservas
    .filter((r) => !vigente(r))
    .sort((a, b) => clave(b).localeCompare(clave(a)))
    .slice(0, 10);

  for (const [id, lista, sonProximas] of [
    ["lista-proximas", proximas, true],
    ["lista-historial", historial, false]
  ]) {
    el(id).textContent = "";
    lista.forEach((r) => el(id).appendChild(tarjetaReserva(r, sonProximas)));
    if (lista.length === 0) el(id).appendChild(nodo("li", "Ninguna.", "hint"));
  }
}

function pintarIncidencias() {
  const afectadas = reservasFuturas
    .map((r) => ({ r, equipos: equiposConIncidencia(r, portatiles) }))
    .filter((x) => x.equipos.length > 0)
    .sort((a, b) => clave(a.r).localeCompare(clave(b.r)));
  el("incidencias-reserva-panel").classList.toggle("hidden", !sesion?.gestor || afectadas.length === 0);
  el("lista-incidencias-reserva").textContent = "";
  afectadas.forEach(({ r, equipos }) => {
    el("lista-incidencias-reserva").appendChild(
      nodo("li", `${r.fecha} · ${textoFranja(r.franjaId)} · ${r.profesorNombre}: ${equipos.join(", ")} (carro ${r.carroId})`)
    );
  });
}

export function actualizarPortatiles(lista) {
  if (!sesion) return;
  portatiles = lista;
  pintarMisReservas();
  pintarIncidencias();
  pedirDisponibilidad();
}

export function actualizarCarros() {
  if (sesion) pedirDisponibilidad();
}

export function actualizarFicha(ficha) {
  const hasta = ficha.bloqueadoHasta?.toDate();
  el("estado-uso").textContent =
    hasta && hasta > new Date()
      ? `Reservas bloqueadas hasta el ${hasta.toLocaleString("es-ES", { timeZone: "Europe/Madrid" })}.`
      : "Sin bloqueos.";
}

export function iniciarReservas({ uid, gestor }) {
  detenerReservas();
  sesion = { uid, gestor };
  const hoy = hoyEnMadrid();
  Object.assign(el("reserva-fecha"), { min: hoy, max: sumarUnMes(hoy), value: hoy });

  const fallo = () => estado("reserva-aviso", "No se han podido cargar las reservas.", true);
  const docs = (snap) => snap.docs.map((d) => ({ id: d.id, ...d.data() }));

  suscripciones.push(
    onSnapshot(
      query(collection(db, "franjas"), orderBy("orden", "asc")),
      (snap) => {
        franjas = docs(snap);
        pintarFranjas();
        pintarMisReservas();
        pedirDisponibilidad();
        if (franjas.length === 0) estado("reserva-aviso", "No hay franjas cargadas (npm run seed).", true);
      },
      fallo
    ),
    onSnapshot(
      query(collection(db, "reservas"), where("uidProfesor", "==", uid)),
      (snap) => {
        misReservas = docs(snap);
        pintarMisReservas();
      },
      fallo
    )
  );
  if (gestor) {
    suscripciones.push(
      onSnapshot(
        query(collection(db, "reservas"), where("fecha", ">=", hoy)),
        (snap) => {
          reservasFuturas = docs(snap);
          pintarIncidencias();
        },
        fallo
      )
    );
  }
}

export function detenerReservas() {
  suscripciones.forEach((parar) => parar());
  suscripciones = [];
  consultaActual++;
  clearTimeout(temporizador);
  sesion = null;
  franjas = [];
  portatiles = [];
  misReservas = [];
  reservasFuturas = [];
  disponibilidad = null;
  seleccion = new Set();
  [
    "reserva-franja",
    "reserva-carros",
    "reserva-aviso",
    "reserva-status",
    "mis-reservas-status",
    "estado-uso",
    "lista-proximas",
    "lista-historial",
    "lista-incidencias-reserva"
  ].forEach((id) => {
    el(id).textContent = "";
  });
  el("reserva-observaciones").value = "";
  el("incidencias-reserva-panel").classList.add("hidden");
}

el("reserva-fecha").addEventListener("change", pedirDisponibilidad);
el("reserva-franja").addEventListener("change", pedirDisponibilidad);
el("btn-actualizar-disponibilidad").addEventListener("click", pedirDisponibilidad);
