import { onAuthStateChanged, signInWithCustomToken, signOut } from "firebase/auth";
import {
  collection,
  doc,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc
} from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import { auth, db, functions, persistenciaLista } from "./firebase.js";
import { idDesdeEmail, nombreDuplicado, normalizarSlug, ordenParaCarro } from "./inventario.js";
import {
  actualizarCarros,
  actualizarFicha,
  actualizarPortatiles,
  detenerReservas,
  iniciarReservas
} from "./pantallaReservas.js";
import { actualizarInventarioPrestamos, detenerPrestamos, iniciarPrestamos } from "./pantallaPrestamos.js";

const el = (id) => document.getElementById(id);

let usuarioActual = null;
let carrosLista = [];
let portatilesLista = [];
let usuariosLista = [];
let unsubCarros = null;
let unsubPortatiles = null;
let unsubUsuarios = null;
let unsubPerfil = null;

function mostrarEstado(targetId, texto, esError = false) {
  const node = el(targetId);
  node.textContent = texto;
  node.className = `status ${esError ? "error" : "ok"}`;
}

// Alta que falla si el documento ya existe, en lugar de sobrescribirlo.
function crearSinSobrescribir(ref, datos, mensaje) {
  return runTransaction(db, async (tx) => {
    if ((await tx.get(ref)).exists()) throw new Error(mensaje);
    tx.set(ref, datos);
  });
}

function limpiarFormCarro() {
  el("form-carro").reset();
  el("carro-id").readOnly = false;
}

function limpiarFormPortatil() {
  el("form-portatil").reset();
  el("portatil-id").value = "";
  el("portatil-estado").disabled = false;
}

function esGestor() {
  return usuarioActual && (usuarioActual.rol === "coordinadora_tic" || usuarioActual.rol === "admin");
}

function detenerSuscripciones() {
  if (unsubCarros) unsubCarros();
  if (unsubPortatiles) unsubPortatiles();
  if (unsubUsuarios) unsubUsuarios();
  if (unsubPerfil) unsubPerfil();
  unsubPerfil = null;
  unsubCarros = null;
  unsubPortatiles = null;
  unsubUsuarios = null;
}

function renderCarros() {
  const cont = el("resumen-carros");
  cont.textContent = "";

  const selectPortatil = el("portatil-carro");
  const selectFiltro = el("filtro-carro");
  const filtroPrevio = selectFiltro.value || "TODOS";

  selectPortatil.textContent = "";
  selectFiltro.textContent = "";
  const optTodos = document.createElement("option");
  optTodos.value = "TODOS";
  optTodos.textContent = "Todos";
  selectFiltro.appendChild(optTodos);

  carrosLista.forEach((carro) => {
    const equipos = portatilesLista.filter((p) => p.carroId === carro.id && p.activo !== false);
    const disponibles = equipos.filter((p) => p.estado === "disponible").length;
    const mantenimiento = equipos.filter((p) => p.estado === "mantenimiento").length;

    const card = document.createElement("div");
    card.className = "carro-card";

    const title = document.createElement("strong");
    title.textContent = `${carro.id} · ${carro.nombre}`;
    card.appendChild(title);

    const meta = document.createElement("p");
    meta.textContent = `Modo: ${carro.modo} · ${disponibles}/${equipos.length} disponibles (${mantenimiento} mant.)`;
    card.appendChild(meta);

    if (esGestor()) {
      const btnEdit = document.createElement("button");
      btnEdit.type = "button";
      btnEdit.className = "btn secondary small";
      btnEdit.textContent = "Editar carro";
      btnEdit.addEventListener("click", () => {
        el("carro-id").value = carro.id;
        el("carro-id").readOnly = true;
        el("carro-nombre").value = carro.nombre;
        el("carro-modo").value = carro.modo;
        el("carro-activo").checked = carro.activo !== false;
      });
      card.appendChild(btnEdit);
    }

    cont.appendChild(card);

    const opt1 = document.createElement("option");
    opt1.value = carro.id;
    opt1.textContent = `${carro.id} · ${carro.nombre}`;
    selectPortatil.appendChild(opt1);

    const opt2 = opt1.cloneNode(true);
    selectFiltro.appendChild(opt2);
  });

  selectFiltro.value = filtroPrevio;
}

function renderPortatiles() {
  const tbody = el("tabla-portatiles");
  tbody.textContent = "";

  const filtro = el("filtro-carro").value || "TODOS";
  const incompletos = portatilesLista.filter(
    (p) => p.activo !== false && (!p.numeroSerie || !p.numeroEduca || /incomplet/i.test(p.notas || ""))
  );

  el("alerta-incompletos").textContent =
    incompletos.length > 0
      ? `${incompletos.length} equipos con Serie o EDUCA incompletos`
      : "Inventario completo";

  const visibles = portatilesLista.filter((p) => filtro === "TODOS" || p.carroId === filtro);
  el("col-acciones").classList.toggle("hidden", !esGestor());

  visibles.forEach((p) => {
    const tr = document.createElement("tr");

    const tdCarro = document.createElement("td");
    tdCarro.textContent = p.carroId;
    tr.appendChild(tdCarro);

    const tdNombre = document.createElement("td");
    tdNombre.textContent = p.nombre;
    tr.appendChild(tdNombre);

    const tdSerie = document.createElement("td");
    tdSerie.textContent = p.numeroSerie || "Falta";
    tr.appendChild(tdSerie);

    const tdEduca = document.createElement("td");
    tdEduca.textContent = p.numeroEduca || "Falta";
    tr.appendChild(tdEduca);

    const tdEstado = document.createElement("td");
    const badge = document.createElement("span");
    badge.className = `badge ${
      p.estado === "disponible" ? "ok" : p.estado === "mantenimiento" ? "danger" : "warn"
    }`;
    badge.textContent = p.estado;
    tdEstado.appendChild(badge);
    if (p.activo === false) {
      const baja = document.createElement("span");
      baja.className = "badge danger";
      baja.textContent = "baja";
      tdEstado.appendChild(baja);
    }
    tr.appendChild(tdEstado);

    const tdNotas = document.createElement("td");
    tdNotas.textContent = p.notas || "";
    tr.appendChild(tdNotas);

    if (esGestor()) {
      const tdAcc = document.createElement("td");
      const wrap = document.createElement("div");
      wrap.className = "actions";

      const btnEditar = document.createElement("button");
      btnEditar.type = "button";
      btnEditar.className = "btn secondary small";
      btnEditar.textContent = "Editar";
      btnEditar.addEventListener("click", () => {
        el("portatil-id").value = p.id;
        el("portatil-carro").value = p.carroId;
        el("portatil-nombre").value = p.nombre;
        el("portatil-serie").value = p.numeroSerie || "";
        el("portatil-educa").value = p.numeroEduca || "";
        el("portatil-estado").value = p.estado;
        // Un equipo prestado solo cambia de estado al registrar su devolución.
        el("portatil-estado").disabled = p.estado === "prestado";
        el("portatil-notas").value = p.notas || "";
        el("portatil-activo").checked = p.activo !== false;
      });

      const btnMant = document.createElement("button");
      btnMant.type = "button";
      btnMant.className = "btn small";
      btnMant.textContent = p.estado === "mantenimiento" ? "Activar" : "Mantenimiento";
      btnMant.addEventListener("click", async () => {
        const nuevoEstado = p.estado === "mantenimiento" ? "disponible" : "mantenimiento";
        await setDoc(
          doc(db, "portatiles", p.id),
          { estado: nuevoEstado, updatedBy: usuarioActual.uid, updatedAt: serverTimestamp() },
          { merge: true }
        );
      });

      wrap.appendChild(btnEditar);
      if (p.estado !== "prestado") wrap.appendChild(btnMant);
      tdAcc.appendChild(wrap);
      tr.appendChild(tdAcc);
    }

    tbody.appendChild(tr);
  });
}

function renderUsuarios(lista) {
  const tbody = el("tabla-usuarios");
  tbody.textContent = "";

  lista.forEach((u) => {
    const tr = document.createElement("tr");
    const c1 = document.createElement("td");
    c1.textContent = u.email;
    const c2 = document.createElement("td");
    c2.textContent = u.nombre;
    const c3 = document.createElement("td");
    c3.textContent = u.rol;
    const c4 = document.createElement("td");
    c4.textContent = u.activo ? "Sí" : "No";
    tr.append(c1, c2, c3, c4);
    tbody.appendChild(tr);
  });
}

function iniciarSuscripciones() {
  detenerSuscripciones();

  unsubCarros = onSnapshot(query(collection(db, "carros"), orderBy("orden", "asc")), (snap) => {
    carrosLista = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    renderCarros();
    actualizarCarros();
    if (esGestor()) actualizarInventarioPrestamos(carrosLista, portatilesLista);
  });

  unsubPortatiles = onSnapshot(query(collection(db, "portatiles"), orderBy("nombre", "asc")), (snap) => {
    portatilesLista = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    renderCarros();
    renderPortatiles();
    actualizarPortatiles(portatilesLista);
    if (esGestor()) actualizarInventarioPrestamos(carrosLista, portatilesLista);
  });

  if (esGestor()) {
    unsubUsuarios = onSnapshot(query(collection(db, "usuarios"), orderBy("email", "asc")), (snap) => {
      const lista = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      usuariosLista = lista;
      renderUsuarios(lista);
    });
  }
}

const solicitarCodigo = httpsCallable(functions, "solicitarCodigo");
const verificarCodigo = httpsCallable(functions, "verificarCodigo");

el("form-solicitar").addEventListener("submit", async (e) => {
  e.preventDefault();
  const boton = e.submitter;
  boton.disabled = true;
  try {
    const { data } = await solicitarCodigo({ email: el("login-email").value });
    el("form-verificar").classList.remove("hidden");
    el("login-codigo").value = "";
    el("login-codigo").focus();
    mostrarEstado("login-status", data.mensaje);
  } catch {
    mostrarEstado("login-status", "No se ha podido conectar. Inténtalo de nuevo.", true);
  } finally {
    boton.disabled = false;
  }
});

el("form-verificar").addEventListener("submit", async (e) => {
  e.preventDefault();
  try {
    const { data } = await verificarCodigo({
      email: el("login-email").value,
      codigo: el("login-codigo").value.trim()
    });
    await persistenciaLista;
    await signInWithCustomToken(auth, data.token);
  } catch (err) {
    mostrarEstado("login-status", err.message, true);
  }
});

// En un equipo compartido no deben quedar datos de la sesión anterior en la página.
function vaciarDatos() {
  carrosLista = [];
  portatilesLista = [];
  usuariosLista = [];
  ["resumen-carros", "tabla-portatiles", "tabla-usuarios", "alerta-incompletos"].forEach((id) => {
    el(id).textContent = "";
  });
  el("form-solicitar").reset();
  el("form-verificar").reset();
  el("form-verificar").classList.add("hidden");
  el("login-status").textContent = "";
  limpiarFormCarro();
  limpiarFormPortatil();
  el("form-usuario").reset();
}

function mostrarSinSesion() {
  usuarioActual = null;
  detenerSuscripciones();
  detenerReservas();
  detenerPrestamos();
  vaciarDatos();
  el("user-badge").textContent = "Sin sesión";
  el("btn-logout").classList.add("hidden");
  el("app-content").classList.add("hidden");
  el("login-panel").classList.remove("hidden");
}

el("btn-logout").addEventListener("click", () => signOut(auth));
el("filtro-carro").addEventListener("change", renderPortatiles);

el("form-carro").addEventListener("submit", async (e) => {
  e.preventDefault();
  try {
    const id = normalizarSlug(el("carro-id").value);
    const nombre = el("carro-nombre").value.trim();
    const modo = el("carro-modo").value;
    const activo = el("carro-activo").checked;
    const editando = el("carro-id").readOnly;
    const ref = doc(db, "carros", id);
    const datos = {
      id,
      nombre,
      modo,
      activo,
      orden: ordenParaCarro(id, carrosLista),
      updatedBy: usuarioActual.uid,
      updatedAt: serverTimestamp()
    };
    if (editando) {
      await setDoc(ref, datos, { merge: true });
    } else {
      await crearSinSobrescribir(ref, datos, `Ya existe el carro ${id}. Pulsa «Editar carro» para cambiarlo.`);
    }
    mostrarEstado("carro-status", `Carro ${id} guardado correctamente.`);
    limpiarFormCarro();
  } catch (err) {
    mostrarEstado("carro-status", `Error: ${err.message}`, true);
  }
});

el("btn-limpiar-carro").addEventListener("click", limpiarFormCarro);
el("btn-limpiar-portatil").addEventListener("click", limpiarFormPortatil);

el("form-portatil").addEventListener("submit", async (e) => {
  e.preventDefault();
  try {
    const carroId = el("portatil-carro").value;
    const nombre = el("portatil-nombre").value.trim();
    const idPrevio = el("portatil-id").value;
    const id = idPrevio || `${carroId}_${normalizarSlug(nombre)}`;
    const notas = el("portatil-notas").value.trim();
    if (notas.length > 300) {
      throw new Error("Las notas no pueden superar 300 caracteres.");
    }
    const repetido = `Ya existe un equipo «${nombre}» en el carro ${carroId}.`;
    if (nombreDuplicado(portatilesLista, { id: idPrevio, carroId, nombre })) {
      throw new Error(repetido);
    }
    const ref = doc(db, "portatiles", id);
    const datos = {
      id,
      carroId,
      nombre,
      numeroSerie: el("portatil-serie").value.trim(),
      numeroEduca: el("portatil-educa").value.trim(),
      estado: el("portatil-estado").value,
      notas,
      activo: el("portatil-activo").checked,
      updatedBy: usuarioActual.uid,
      updatedAt: serverTimestamp()
    };
    if (idPrevio) {
      await setDoc(ref, datos, { merge: true });
    } else {
      await crearSinSobrescribir(ref, datos, repetido);
    }
    mostrarEstado("portatil-status", `Portátil ${nombre} guardado.`);
    limpiarFormPortatil();
  } catch (err) {
    mostrarEstado("portatil-status", `Error: ${err.message}`, true);
  }
});

el("form-usuario").addEventListener("submit", async (e) => {
  e.preventDefault();
  try {
    const email = el("usuario-email").value.trim().toLowerCase();
    const nombre = el("usuario-nombre").value.trim();
    const rol = el("usuario-rol").value;
    const activo = el("usuario-activo").checked;
    const docId = idDesdeEmail(email);
    const previo = usuariosLista.find((u) => u.id === docId);
    if (previo && previo.email !== email) {
      throw new Error(`El identificador de ${email} coincide con el de ${previo.email}.`);
    }
    await setDoc(
      doc(db, "usuarios", docId),
      {
        email,
        nombre,
        rol,
        activo,
        updatedBy: usuarioActual.uid,
        updatedAt: serverTimestamp()
      },
      { merge: true }
    );
    mostrarEstado("usuario-status", `Usuario ${email} guardado.`);
    el("form-usuario").reset();
    el("usuario-activo").checked = true;
  } catch (err) {
    mostrarEstado("usuario-status", `Error: ${err.message}`, true);
  }
});

onAuthStateChanged(auth, async (user) => {
  if (!user) {
    mostrarSinSesion();
    return;
  }

  const { claims } = await user.getIdTokenResult();
  if (!claims.rol) {
    await signOut(auth);
    return;
  }
  usuarioActual = { uid: user.uid, rol: claims.rol };
  el("user-badge").textContent = usuarioActual.rol;
  el("btn-logout").classList.remove("hidden");
  el("login-panel").classList.add("hidden");
  el("app-content").classList.remove("hidden");
  el("tic-panel").classList.toggle("hidden", !esGestor());
  el("usuarios-panel").classList.toggle("hidden", !esGestor());
  el("listado-panel").classList.toggle("hidden", !esGestor());
  el("prestamos-panel").classList.toggle("hidden", !esGestor());

  const selectRol = el("usuario-rol");
  Array.from(selectRol.options).forEach((opt) => {
    opt.disabled = usuarioActual.rol !== "admin" && opt.value !== "profesor";
  });
  if (usuarioActual.rol !== "admin") {
    selectRol.value = "profesor";
  }

  iniciarReservas({ uid: user.uid, gestor: esGestor() });
  if (esGestor()) iniciarPrestamos();
  iniciarSuscripciones();

  // Si la ficha se desactiva o cambia de rol, las reglas deniegan: se cierra la sesión.
  unsubPerfil = onSnapshot(
    doc(db, "usuarios", user.uid),
    (snap) => {
      const ficha = snap.data();
      if (!ficha || ficha.activo !== true || ficha.rol !== claims.rol) {
        signOut(auth);
        return;
      }
      el("user-badge").textContent = `${ficha.email} (${ficha.rol})`;
      actualizarFicha(ficha);
    },
    () => signOut(auth)
  );
});
