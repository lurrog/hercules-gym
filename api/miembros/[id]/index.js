const { ObjectId } = require("mongodb");
const { crearHandler } = require("../../../lib/http");
const { getDb } = require("../../../lib/db");
const { validarMiembro, idValido } = require("../../../lib/miembros");

module.exports = crearHandler(["PUT", "DELETE"], async (req, res, body) => {
  if (!idValido(req.query.id)) return res.status(400).json({ error: "ID inválido." });
  const _id = new ObjectId(req.query.id);
  const miembros = (await getDb()).collection("miembros");

  if (req.method === "DELETE") {
    const r = await miembros.deleteOne({ _id });
    if (!r.deletedCount) return res.status(404).json({ error: "Miembro no encontrado." });
    return res.json({ ok: true });
  }

  const { datos, error } = validarMiembro(body);
  if (error) return res.status(400).json({ error });
  if (await miembros.findOne({ celular: datos.celular, _id: { $ne: _id } }))
    return res.status(409).json({ error: "Ese número celular ya pertenece a otro miembro." });

  const r = await miembros.updateOne({ _id }, { $set: datos });
  if (!r.matchedCount) return res.status(404).json({ error: "Miembro no encontrado." });
  res.json({ ok: true });
});
