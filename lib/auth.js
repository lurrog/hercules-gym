const crypto = require("crypto");

const COOKIE = "hercules_sesion";
const DURACION_SEG = 12 * 60 * 60;

function configuracionFaltante() {
  const faltan = [];
  if (!process.env.MONGODB_URI) faltan.push("MONGODB_URI");
  if (!process.env.ADMIN_PASSWORD || process.env.ADMIN_PASSWORD.length < 8) faltan.push("ADMIN_PASSWORD (mín. 8 caracteres)");
  if (!process.env.SESSION_SECRET || process.env.SESSION_SECRET.length < 32) faltan.push("SESSION_SECRET (mín. 32 caracteres)");
  return faltan;
}

const firmar = (exp) => crypto.createHmac("sha256", process.env.SESSION_SECRET).update(String(exp)).digest("hex");
const sha = (t) => crypto.createHash("sha256").update(String(t)).digest();

function passwordCorrecta(intento) {
  return crypto.timingSafeEqual(sha(intento ?? ""), sha(process.env.ADMIN_PASSWORD));
}

function crearToken() {
  const exp = Date.now() + DURACION_SEG * 1000;
  return `${exp}.${firmar(exp)}`;
}

function leerCookie(req, nombre) {
  for (const par of String(req.headers.cookie || "").split(";")) {
    const i = par.indexOf("=");
    if (i > -1 && par.slice(0, i).trim() === nombre) return decodeURIComponent(par.slice(i + 1).trim());
  }
  return "";
}

function sesionValida(req) {
  const [exp, firma] = leerCookie(req, COOKIE).split(".");
  if (!exp || !firma || !(Number(exp) > Date.now())) return false;
  const esperada = firmar(exp);
  return firma.length === esperada.length && crypto.timingSafeEqual(Buffer.from(firma), Buffer.from(esperada));
}

function opcionesCookie(req) {
  const seguro = req.headers["x-forwarded-proto"] === "https" ? "; Secure" : "";
  return `Path=/; HttpOnly; SameSite=Strict${seguro}`;
}
const ponerCookie = (req, res) => res.setHeader("Set-Cookie", `${COOKIE}=${crearToken()}; Max-Age=${DURACION_SEG}; ${opcionesCookie(req)}`);
const quitarCookie = (req, res) => res.setHeader("Set-Cookie", `${COOKIE}=; Max-Age=0; ${opcionesCookie(req)}`);

const ipDe = (req) => String(req.headers["x-real-ip"] || req.headers["x-forwarded-for"] || req.socket?.remoteAddress || "desconocida").split(",")[0].trim();

module.exports = { configuracionFaltante, passwordCorrecta, sesionValida, ponerCookie, quitarCookie, ipDe };
