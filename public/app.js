"use strict";
const $ = (s) => document.querySelector(s);
const form = $("#formulario"), inNombre = $("#nombre"), inSexo = $("#sexo"), inCelular = $("#celular");
const errorForm = $("#errorForm"), btnGuardar = $("#btnGuardar"), btnCancelar = $("#btnCancelar");
const tbody = $("#tbody"), dlg = $("#dlgPago");

const estado = { pagina: 1, buscar: "", sexo: "", estado: "", editandoId: null, miembro: null, config: null, reporte: null };
const dinero = (n) => "$" + Number(n).toLocaleString("es-MX");
const fecha = (s) => s.split("-").reverse().join("/");
const MESES = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];
const etiquetaMes = (m) => `${MESES[Number(m.slice(5, 7)) - 1]} ${m.slice(0, 4)}`;
const claseEstado = { "Vigente": "vigente", "Por vencer": "porvencer", "Vencido": "vencido" };

// ---------- Vistas ----------
function mostrarLogin(msg) {
  $("#vistaApp").classList.add("oculto");
  $("#vistaLogin").classList.remove("oculto");
  $("#errorLogin").textContent = msg || "";
  $("#password").focus();
}
function mostrarApp() {
  $("#vistaLogin").classList.add("oculto");
  $("#vistaApp").classList.remove("oculto");
}

// ---------- API ----------
async function api(url, opciones = {}) {
  let res;
  try {
    res = await fetch(url, { credentials: "same-origin", ...opciones, headers: { "Content-Type": "application/json" } });
  } catch {
    throw new Error("No se pudo conectar con el servidor.");
  }
  let data = {};
  try { data = await res.json(); } catch {}
  if (!res.ok) {
    const err = new Error(data.error || "Error en el servidor.");
    err.status = res.status;
    if (res.status === 401 && url !== "/api/login") {
      const habiaSesion = !$("#vistaApp").classList.contains("oculto");
      mostrarLogin(habiaSesion ? "Tu sesión expiró. Inicia sesión de nuevo." : "");
    }
    throw err;
  }
  return data;
}

let toastTimer;
function aviso(texto, tipo = "ok") {
  const t = $("#toast");
  t.textContent = texto;
  t.className = `toast visible ${tipo}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (t.className = "toast"), 3200);
}
const debounce = (fn, ms = 350) => { let id; return (...a) => { clearTimeout(id); id = setTimeout(() => fn(...a), ms); }; };

// ---------- Sesión ----------
$("#formLogin").addEventListener("submit", async (e) => {
  e.preventDefault();
  $("#btnLogin").disabled = true;
  try {
    await api("/api/login", { method: "POST", body: JSON.stringify({ password: $("#password").value }) });
    $("#password").value = "";
    await iniciar();
  } catch (err) {
    $("#errorLogin").textContent = err.message;
  } finally {
    $("#btnLogin").disabled = false;
  }
});

$("#btnSalir").addEventListener("click", async () => {
  try { await api("/api/logout", { method: "POST" }); } catch {}
  mostrarLogin("");
});

// ---------- Pestañas ----------
document.querySelectorAll(".tab").forEach((b) => b.addEventListener("click", () => {
  document.querySelectorAll(".tab").forEach((x) => x.classList.toggle("activa", x === b));
  $("#tabMiembros").classList.toggle("oculto", b.dataset.tab !== "miembros");
  $("#tabReportes").classList.toggle("oculto", b.dataset.tab !== "reportes");
  if (b.dataset.tab === "reportes") cargarReporte(estado.reporte?.seleccionado.mes);
  else cargarTodo();
}));

// ---------- Configuración (planes y métodos) ----------
function llenarSelects() {
  const { planes, metodos } = estado.config;
  for (const sel of [$("#plan"), $("#pagoPlan")]) {
    sel.replaceChildren(...Object.entries(planes).map(([k, p]) => new Option(`${p.nombre} · ${dinero(p.precio)}`, k)));
  }
  for (const sel of [$("#metodo"), $("#pagoMetodo")]) {
    sel.replaceChildren(...metodos.map((m) => new Option(m, m)));
  }
}

// ---------- Formulario ----------
function validar() {
  [inNombre, inSexo, inCelular].forEach((i) => i.classList.remove("invalido"));
  const nombre = inNombre.value.trim();
  if (nombre.length < 3) { inNombre.classList.add("invalido"); return "El nombre debe tener al menos 3 caracteres."; }
  if (!/^[\p{L}\s'.-]+$/u.test(nombre)) { inNombre.classList.add("invalido"); return "El nombre solo puede contener letras."; }
  if (!inSexo.value) { inSexo.classList.add("invalido"); return "Selecciona el sexo."; }
  if (!/^\d{10}$/.test(inCelular.value)) { inCelular.classList.add("invalido"); return "El celular debe tener 10 dígitos."; }
  return "";
}
inCelular.addEventListener("input", () => (inCelular.value = inCelular.value.replace(/\D/g, "")));
$("#cobrarAhora").addEventListener("change", (e) => $("#camposCobro").classList.toggle("oculto", !e.target.checked));

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const msg = validar();
  errorForm.textContent = msg;
  if (msg) return;

  const datos = { nombre: inNombre.value, sexo: inSexo.value, celular: inCelular.value };
  btnGuardar.disabled = true;
  try {
    if (estado.editandoId) {
      await api(`/api/miembros/${estado.editandoId}`, { method: "PUT", body: JSON.stringify(datos) });
      aviso("Miembro actualizado.");
    } else {
      datos.cobrarAhora = $("#cobrarAhora").checked;
      datos.plan = $("#plan").value;
      datos.metodo = $("#metodo").value;
      await api("/api/miembros", { method: "POST", body: JSON.stringify(datos) });
      aviso("¡Miembro registrado!");
      estado.pagina = 1;
    }
    salirEdicion();
    await cargarTodo();
  } catch (err) {
    errorForm.textContent = err.message;
  } finally {
    btnGuardar.disabled = false;
  }
});

function entrarEdicion(m) {
  estado.editandoId = m._id;
  inNombre.value = m.nombre; inSexo.value = m.sexo; inCelular.value = m.celular;
  $("#tituloForm").textContent = "Editar miembro";
  btnGuardar.textContent = "Guardar cambios";
  btnCancelar.classList.remove("oculto");
  $("#grupoCobro").classList.add("oculto");
  errorForm.textContent = "";
  inNombre.focus();
  form.scrollIntoView({ behavior: "smooth", block: "center" });
}
function salirEdicion() {
  estado.editandoId = null;
  form.reset();
  $("#camposCobro").classList.remove("oculto");
  [inNombre, inSexo, inCelular].forEach((i) => i.classList.remove("invalido"));
  $("#tituloForm").textContent = "Nuevo registro";
  btnGuardar.textContent = "Registrar";
  btnCancelar.classList.add("oculto");
  $("#grupoCobro").classList.remove("oculto");
  errorForm.textContent = "";
}
btnCancelar.addEventListener("click", salirEdicion);

// ---------- Lista de miembros ----------
function celda(texto, extra) {
  const td = document.createElement("td");
  td.textContent = texto;
  if (extra) { const s = document.createElement("small"); s.textContent = extra; td.appendChild(s); }
  return td;
}
function boton(icono, titulo, fn) {
  const b = document.createElement("button");
  b.className = "icono"; b.title = titulo; b.textContent = icono;
  b.addEventListener("click", fn);
  return b;
}
function textoDias(m) {
  if (m.dias < 0) return `hace ${-m.dias} día${m.dias === -1 ? "" : "s"}`;
  if (m.dias === 0) return "vence hoy";
  return `en ${m.dias} día${m.dias === 1 ? "" : "s"}`;
}
function fila(m) {
  const tr = document.createElement("tr");
  const tdEstado = document.createElement("td");
  const tag = document.createElement("span");
  tag.className = `etiqueta ${claseEstado[m.estado]}`;
  tag.textContent = m.estado;
  tdEstado.appendChild(tag);

  const tdAcc = document.createElement("td");
  tdAcc.className = "acciones";
  tdAcc.append(
    boton("💵", "Registrar pago", () => abrirPago(m)),
    boton("✏️", "Editar", () => entrarEdicion(m)),
    boton("🗑️", "Eliminar", () => eliminar(m))
  );
  tr.append(celda(m.nombre, m.sexo), celda(m.celular), celda(fecha(m.fechaVencimiento), textoDias(m)),
    tdEstado, celda(m.aPagar ? dinero(m.aPagar) : "Al corriente"), tdAcc);
  return tr;
}

async function cargarMiembros() {
  try {
    const p = new URLSearchParams({ pagina: estado.pagina, buscar: estado.buscar, sexo: estado.sexo, estado: estado.estado });
    const data = await api(`/api/miembros?${p}`);
    if (!data.items.length && estado.pagina > 1) { estado.pagina--; return cargarMiembros(); }
    tbody.replaceChildren(...data.items.map(fila));
    $("#vacio").classList.toggle("oculto", data.items.length > 0);
    $("#infoPagina").textContent = `Página ${data.pagina} de ${data.paginas}`;
    $("#btnAnterior").disabled = data.pagina <= 1;
    $("#btnSiguiente").disabled = data.pagina >= data.paginas;
  } catch (err) { if (err.status !== 401) aviso(err.message, "error"); }
}

async function cargarResumen() {
  const s = await api("/api/resumen");
  const primera = !estado.config;
  estado.config = s;
  if (primera) llenarSelects();
  $("#stTotal").textContent = s.total;
  $("#stVigentes").textContent = s.vigentes;
  $("#stPorVencer").textContent = s.porVencer;
  $("#stVencidos").textContent = s.vencidos;
  $("#stIngresos").textContent = dinero(s.ingresosMes);
  $("#stPorCobrar").textContent = dinero(s.porCobrar);
}
const cargarTodo = () => Promise.all([cargarMiembros(), cargarResumen().catch(() => {})]);

async function eliminar(m) {
  if (!confirm(`¿Eliminar a ${m.nombre}? Se borrará también su historial de pagos y no se puede deshacer.`)) return;
  try {
    await api(`/api/miembros/${m._id}`, { method: "DELETE" });
    if (estado.editandoId === m._id) salirEdicion();
    aviso("Miembro eliminado.");
    cargarTodo();
  } catch (err) { aviso(err.message, "error"); }
}

// ---------- Pagos ----------
function actualizarTotal() {
  const p = estado.config.planes[$("#pagoPlan").value];
  $("#pagoTotal").textContent = `Total a cobrar: ${dinero(p.precio)}`;
}
$("#pagoPlan").addEventListener("change", actualizarTotal);

function abrirPago(m) {
  estado.miembro = m;
  $("#pagoTitulo").textContent = m.nombre;
  $("#pagoInfo").textContent = `Vence el ${fecha(m.fechaVencimiento)} · ${m.estado}`;
  $("#pagoPlan").value = "mensual";
  $("#pagoMetodo").selectedIndex = 0;
  actualizarTotal();

  const items = [...m.pagos].reverse().map((p) => {
    const li = document.createElement("li");
    const a = document.createElement("span"), b = document.createElement("strong");
    a.textContent = `${fecha(p.fecha)} · ${p.planNombre} · ${p.metodo} (hasta ${fecha(p.hasta)})`;
    b.textContent = dinero(p.monto);
    li.append(a, b);
    return li;
  });
  if (!items.length) {
    const li = document.createElement("li");
    li.className = "nada"; li.textContent = "Sin pagos registrados.";
    items.push(li);
  }
  $("#pagoHistorial").replaceChildren(...items);
  $("#btnAnular").classList.toggle("oculto", !m.pagos.length);
  dlg.showModal();
}
$("#btnCerrarPago").addEventListener("click", () => dlg.close());

$("#btnPagar").addEventListener("click", async () => {
  $("#btnPagar").disabled = true;
  try {
    const r = await api(`/api/miembros/${estado.miembro._id}/pagos`, {
      method: "POST", body: JSON.stringify({ plan: $("#pagoPlan").value, metodo: $("#pagoMetodo").value }),
    });
    dlg.close();
    aviso(`Pago registrado. Nuevo vencimiento: ${fecha(r.hasta)}`);
    cargarTodo();
  } catch (err) { aviso(err.message, "error"); }
  finally { $("#btnPagar").disabled = false; }
});

$("#btnAnular").addEventListener("click", async () => {
  if (!confirm("¿Anular el último pago? El vencimiento regresará a su fecha anterior.")) return;
  try {
    await api(`/api/miembros/${estado.miembro._id}/pagos`, { method: "DELETE" });
    dlg.close();
    aviso("Último pago anulado.");
    cargarTodo();
  } catch (err) { aviso(err.message, "error"); }
});

// ---------- Reportes ----------
function filaTabla(...textos) {
  const tr = document.createElement("tr");
  textos.forEach((t, i) => {
    const td = document.createElement("td");
    td.textContent = t;
    if (i === textos.length - 1) td.className = "der";
    tr.appendChild(td);
  });
  return tr;
}

async function cargarReporte(mes) {
  try {
    const r = await api("/api/reportes" + (mes ? `?mes=${encodeURIComponent(mes)}` : ""));
    estado.reporte = r;
    const s = r.seleccionado;

    const sel = $("#repMes");
    sel.replaceChildren(...[...r.meses].reverse().map((m) => new Option(etiquetaMes(m.mes), m.mes)));
    if (![...sel.options].some((o) => o.value === s.mes)) sel.add(new Option(etiquetaMes(s.mes), s.mes), 0);
    sel.value = s.mes;

    $("#repTotal").textContent = dinero(s.total);
    $("#repPagos").textContent = s.numPagos;
    $("#repPromedio").textContent = dinero(s.numPagos ? Math.round(s.total / s.numPagos) : 0);

    const max = Math.max(...r.meses.map((m) => m.total), 1);
    $("#grafica").replaceChildren(...r.meses.map((m) => {
      const col = document.createElement("div");
      col.className = "col" + (m.mes === s.mes ? " sel" : "");
      col.title = `${etiquetaMes(m.mes)}: ${dinero(m.total)} (${m.pagos} pagos)`;
      const val = document.createElement("div"); val.className = "val"; val.textContent = m.total ? dinero(m.total) : "";
      const zona = document.createElement("div"); zona.className = "zona";
      const barra = document.createElement("div"); barra.className = "barra";
      barra.style.height = (m.total / max) * 100 + "%";
      zona.appendChild(barra);
      const etq = document.createElement("div"); etq.className = "etq"; etq.textContent = MESES[Number(m.mes.slice(5, 7)) - 1];
      col.append(val, zona, etq);
      col.addEventListener("click", () => cargarReporte(m.mes));
      return col;
    }));

    $("#repPlanes").replaceChildren(...s.porPlan.map((p) => filaTabla(p.nombre, `${p.pagos} pago${p.pagos === 1 ? "" : "s"}`, dinero(p.total))));
    $("#repMetodos").replaceChildren(...s.porMetodo.map((p) => filaTabla(p.nombre, `${p.pagos} pago${p.pagos === 1 ? "" : "s"}`, dinero(p.total))));
    $("#repLista").replaceChildren(...s.pagos.map((p) => filaTabla(fecha(p.fecha), p.nombre, p.planNombre, p.metodo, dinero(p.monto))));
    $("#repVacio").classList.toggle("oculto", s.pagos.length > 0);
  } catch (err) { if (err.status !== 401) aviso(err.message, "error"); }
}
$("#repMes").addEventListener("change", (e) => cargarReporte(e.target.value));

function csvCelda(v) {
  let s = String(v ?? "");
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; // evita fórmulas en Excel
  return `"${s.replace(/"/g, '""')}"`;
}
$("#btnCsv").addEventListener("click", () => {
  const s = estado.reporte?.seleccionado;
  if (!s || !s.pagos.length) return aviso("No hay pagos para exportar en este mes.", "error");
  const filas = [["Fecha", "Miembro", "Celular", "Plan", "Método", "Monto", "Vigente hasta"]];
  s.pagos.forEach((p) => filas.push([fecha(p.fecha), p.nombre, p.celular, p.planNombre, p.metodo, p.monto, fecha(p.hasta)]));
  const csv = "\ufeff" + filas.map((f) => f.map(csvCelda).join(",")).join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  a.download = `hercules-ingresos-${s.mes}.csv`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
});

// ---------- Filtros y paginación ----------
$("#buscar").addEventListener("input", debounce((e) => { estado.buscar = e.target.value.trim(); estado.pagina = 1; cargarMiembros(); }));
$("#filtroSexo").addEventListener("change", (e) => { estado.sexo = e.target.value; estado.pagina = 1; cargarMiembros(); });
$("#filtroEstado").addEventListener("change", (e) => { estado.estado = e.target.value; estado.pagina = 1; cargarMiembros(); });
$("#btnAnterior").addEventListener("click", () => { estado.pagina--; cargarMiembros(); });
$("#btnSiguiente").addEventListener("click", () => { estado.pagina++; cargarMiembros(); });

// ---------- Inicio ----------
async function iniciar() {
  try {
    await cargarResumen();   // si no hay sesión responde 401 y muestra el login
    mostrarApp();
    await cargarMiembros();
  } catch (err) {
    if (err.status !== 401) mostrarLogin(err.message);
  }
}
iniciar();
