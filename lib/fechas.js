const { ZONA } = require("./config");

// Todas las fechas son texto "AAAA-MM-DD" (evita problemas de zona horaria)
const hoy = () => new Date().toLocaleDateString("en-CA", { timeZone: ZONA });
const partes = (s) => s.split("-").map(Number);

function sumarDias(s, n) {
  const [y, m, d] = partes(s);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

function sumarMeses(s, n) {
  const [y, m, d] = partes(s);
  const t = m - 1 + n;
  const ny = y + Math.floor(t / 12);
  const nm = ((t % 12) + 12) % 12;
  const ultimo = new Date(Date.UTC(ny, nm + 1, 0)).getUTCDate();
  const dia = Math.min(d, ultimo);
  return `${ny}-${String(nm + 1).padStart(2, "0")}-${String(dia).padStart(2, "0")}`;
}

function diasHasta(venc) {
  const [y1, m1, d1] = partes(hoy());
  const [y2, m2, d2] = partes(venc);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000);
}

const mesValido = (m) => typeof m === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(m);

module.exports = { hoy, sumarDias, sumarMeses, diasHasta, mesValido };
