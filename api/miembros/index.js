const { crearHandler } = require("../../lib/http");
const { getDb } = require("../../lib/db");
const { SEXOS } = require("../../lib/config");
const { hoy } = require("../../lib/fechas");
const { validarMiembro, validarCobro, estadoDe, filtroEstado, calcularPago, escaparRegex } = require("../../lib/miembros");

const POR_PAGINA = 10;

module.exports = crearHandler(["GET", "POST"], async (req, res, body) => {
  const miembros = (await getDb()).collection("miembros");

  if (req.method === "GET") {
    const pagina = Math.max(parseInt(req.query.pagina, 10) || 1, 1);
    const filtro = filtroEstado(req.query.estado);
    const q = String(req.query.buscar || "").trim().slice(0, 60);
    if (q) {
      const rx = new RegExp(escaparRegex(q), "i");
      filtro.$or = [{ nombre: rx }, { celular: rx }];
    }
    if (SEXOS.includes(req.query.sexo)) filtro.sexo = req.query.sexo;

    const total = await miembros.countDocuments(filtro);
    const lista = await miembros.find(filtro)
      .sort({ fechaVencimiento: 1, nombre: 1 }) // primero los que vencen antes
      .skip((pagina - 1) * POR_PAGINA).limit(POR_PAGINA).toArray();

    return res.json({
      items: lista.map((m) => ({ ...m, pagos: m.pagos || [], ...estadoDe(m.fechaVencimiento) })),
      total, pagina, paginas: Math.max(Math.ceil(total / POR_PAGINA), 1),
    });
  }

  // POST: registrar miembro (con cobro opcional)
  const { datos, error } = validarMiembro(body);
  if (error) return res.status(400).json({ error });

  let cobro = null;
  if (body.cobrarAhora !== false) {
    cobro = validarCobro(body);
    if (cobro.error) return res.status(400).json({ error: cobro.error });
  }
  if (await miembros.findOne({ celular: datos.celular }))
    return res.status(409).json({ error: "Ese número celular ya está registrado." });

  const h = hoy();
  let fechaVencimiento = h, pagos = [];
  if (cobro) {
    const pago = calcularPago(h, cobro.plan, cobro.metodo);
    pagos = [pago];
    fechaVencimiento = pago.hasta;
  }
  await miembros.insertOne({ ...datos, fechaRegistro: h, fechaVencimiento, pagos });
  res.status(201).json({ ok: true });
});
