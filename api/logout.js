const { crearHandler } = require("../lib/http");
const { quitarCookie } = require("../lib/auth");

module.exports = crearHandler(["POST"], async (req, res) => {
  quitarCookie(req, res);
  res.json({ ok: true });
}, { auth: false });
