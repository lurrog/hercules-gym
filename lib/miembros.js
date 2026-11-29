const { SEXOS, DIAS_AVISO, PLANES, METODOS } = require("./config");
const { hoy, sumarDias, sumarMeses, diasHasta } = require("./fechas");

function validarMiembro(b) {
  const nombre = String(b.nombre ?? "").trim().replace(/\s+/g, " ");
  const sexo = String(b.sexo ?? "");
  const celular = String(b.celular ?? "").replace(/\D/g, "");
  if (nombre.length < 3 || nombre.length > 60) return { error: "El nombre debe tener entre 3 y 60 caracteres." };
  if (!/^[\p{L}\s'.-]+$/u.test(nombre)) return { error: "El nombre solo puede contener letras y espacios." };
  if (!SEXOS.includes(sexo)) return { error: "Selecciona un sexo válido." };
  if (!/^\d{10}$/.test(celular)) return { error: "El celular debe tener exactamente 10 dígitos." };
  return { datos: { nombre, sexo, celular } };
}

function validarCobro(b) {
  const plan = String(b.plan ?? "mensual");
  const metodo = String(b.metodo ?? METODOS[0]);
  if (!Object.hasOwn(PLANES, plan)) return { error: "Plan no válido." };
  if (!METODOS.includes(metodo)) return { error: "Método de pago no válido." };
  return { plan, metodo };
}

function estadoDe(venc) {
  const dias = diasHasta(venc);
  const estado = dias < 0 ? "Vencido" : dias <= DIAS_AVISO ? "Por vencer" : "Vigente";
  return { estado, dias, aPagar: estado === "Vigente" ? 0 : PLANES.mensual.precio };
}

function filtroEstado(estado) {
  const h = hoy();
  const limite = sumarDias(h, DIAS_AVISO);
  if (estado === "Vencido") return { fechaVencimiento: { $lt: h } };
  if (estado === "Por vencer") return { fechaVencimiento: { $gte: h, $lte: limite } };
  if (estado === "Vigente") return { fechaVencimiento: { $gt: limite } };
  return {};
}

// Si aún está vigente, el nuevo periodo se suma al vencimiento actual;
// si ya venció, cuenta desde hoy.
function calcularPago(vencimiento, clavePlan, metodo) {
  const h = hoy();
  const plan = PLANES[clavePlan];
  const desde = vencimiento && vencimiento > h ? vencimiento : h;
  return {
    fecha: h, plan: clavePlan, planNombre: plan.nombre, meses: plan.meses,
    monto: plan.precio, metodo, desde, hasta: sumarMeses(desde, plan.meses),
    anterior: vencimiento || h,
  };
}

const escaparRegex = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const idValido = (id) => typeof id === "string" && /^[a-f\d]{24}$/i.test(id);

module.exports = { validarMiembro, validarCobro, estadoDe, filtroEstado, calcularPago, escaparRegex, idValido };
