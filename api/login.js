const { crearHandler } = require("../lib/http");
const { getDb } = require("../lib/db");
const { passwordCorrecta, ponerCookie, ipDe } = require("../lib/auth");

const MAX_INTENTOS = 5;
const BLOQUEO_MS = 15 * 60 * 1000;

module.exports = crearHandler(["POST"], async (req, res, body) => {
  const col = (await getDb()).collection("login_intentos");
  const ip = ipDe(req);
  const reg = await col.findOne({ _id: ip });

  if (reg && reg.hasta > Date.now())
    return res.status(429).json({ error: "Demasiados intentos. Espera 15 minutos e inténtalo de nuevo." });

  if (typeof body.password === "string" && passwordCorrecta(body.password)) {
    await col.deleteOne({ _id: ip });
    ponerCookie(req, res);
    return res.json({ ok: true });
  }

  const n = (reg?.n || 0) + 1;
  const bloquear = n >= MAX_INTENTOS;
  await col.updateOne(
    { _id: ip },
    { $set: { n: bloquear ? 0 : n, hasta: bloquear ? Date.now() + BLOQUEO_MS : 0, expira: new Date(Date.now() + BLOQUEO_MS) } },
    { upsert: true }
  );
  res.status(401).json({ error: "Contraseña incorrecta." });
}, { auth: false });
