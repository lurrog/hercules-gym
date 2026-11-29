const { ObjectId } = require("mongodb");
const { crearHandler } = require("../../../lib/http");
const { getDb } = require("../../../lib/db");
const { validarCobro, calcularPago, idValido } = require("../../../lib/miembros");

// POST: registrar pago / renovar.  DELETE: anular el último pago.
module.exports = crearHandler(["POST", "DELETE"], async (req, res, body) => {
  if (!idValido(req.query.id)) return res.status(400).json({ error: "ID inválido." });
  const _id = new ObjectId(req.query.id);
  const miembros = (await getDb()).collection("miembros");

  const m = await miembros.findOne({ _id });
  if (!m) return res.status(404).json({ error: "Miembro no encontrado." });
  const conflicto = () => res.status(409).json({ error: "El miembro cambió mientras operabas. Vuelve a intentarlo." });

  if (req.method === "POST") {
    const cobro = validarCobro(body);
    if (cobro.error) return res.status(400).json({ error: cobro.error });
    const pago = calcularPago(m.fechaVencimiento, cobro.plan, cobro.metodo);
    const r = await miembros.updateOne(
      { _id, fechaVencimiento: m.fechaVencimiento }, // evita cobros dobles simultáneos
      { $set: { fechaVencimiento: pago.hasta }, $push: { pagos: pago } }
    );
    if (!r.matchedCount) return conflicto();
    return res.json({ ok: true, hasta: pago.hasta });
  }

  const ultimo = (m.pagos || []).at(-1);
  if (!ultimo) return res.status(404).json({ error: "Este miembro no tiene pagos para anular." });
  const r = await miembros.updateOne(
    { _id, fechaVencimiento: m.fechaVencimiento },
    { $set: { fechaVencimiento: ultimo.anterior }, $pop: { pagos: 1 } }
  );
  if (!r.matchedCount) return conflicto();
  res.json({ ok: true });
});
