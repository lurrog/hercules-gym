const { configuracionFaltante, sesionValida } = require("./auth");

function cuerpo(req) {
  let b = req.body;
  if (typeof b === "string") { try { b = JSON.parse(b); } catch { b = {}; } }
  return b && typeof b === "object" && !Array.isArray(b) ? b : {};
}

// Envuelve cada función de la API: método, configuración, origen, sesión y errores.
function crearHandler(metodos, fn, { auth = true } = {}) {
  return async (req, res) => {
    try {
      res.setHeader("Cache-Control", "no-store");
      if (!metodos.includes(req.method)) {
        res.setHeader("Allow", metodos.join(", "));
        return res.status(405).json({ error: "Método no permitido." });
      }
      const faltan = configuracionFaltante();
      if (faltan.length) {
        console.error("Variables de entorno faltantes:", faltan.join(", "));
        return res.status(500).json({ error: `Servidor sin configurar. Faltan variables de entorno: ${faltan.join(", ")}.` });
      }
      if (req.method !== "GET" && req.headers.origin) {
        let host = "";
        try { host = new URL(req.headers.origin).host; } catch {}
        if (host !== req.headers.host) return res.status(403).json({ error: "Origen no permitido." });
      }
      if (auth && !sesionValida(req)) return res.status(401).json({ error: "Sesión no válida." });
      await fn(req, res, cuerpo(req));
    } catch (err) {
      if (res.headersSent) return;
      if (err && err.code === 11000) return res.status(409).json({ error: "Ese número celular ya está registrado." });
      console.error(err);
      if (err && (err.codeName === "AuthenticationFailed" || err.code === 18))
        return res.status(503).json({ error: "MongoDB rechazó el usuario o la contraseña. Revisa MONGODB_URI." });
      if (err && /^Mongo(ServerSelection|Network|Parse)/.test(err.name || ""))
        return res.status(503).json({ error: "No se pudo conectar a MongoDB Atlas. Revisa MONGODB_URI y Network Access (IP permitidas)." });
      res.status(500).json({ error: "Error interno del servidor." });
    }
  };
}

module.exports = { crearHandler };
