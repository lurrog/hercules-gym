const { crearHandler } = require("../lib/http");
const { getDb } = require("../lib/db");
const { GIMNASIO, PLANES, METODOS } = require("../lib/config");
const { hoy } = require("../lib/fechas");
const { filtroEstado } = require("../lib/miembros");

module.exports = crearHandler(["GET"], async (req, res) => {
  const miembros = (await getDb()).collection("miembros");
  const mes = hoy().slice(0, 7);
  const [total, vigentes, porVencer, vencidos, ingresos] = await Promise.all([
    miembros.countDocuments({}),
    miembros.countDocuments(filtroEstado("Vigente")),
    miembros.countDocuments(filtroEstado("Por vencer")),
    miembros.countDocuments(filtroEstado("Vencido")),
    miembros.aggregate([
      { $unwind: "$pagos" },
      { $match: { "pagos.fecha": { $regex: `^${mes}-` } } },
      { $group: { _id: null, total: { $sum: "$pagos.monto" } } },
    ]).toArray(),
  ]);
  res.json({
    gimnasio: GIMNASIO, planes: PLANES, metodos: METODOS,
    total, vigentes, porVencer, vencidos,
    ingresosMes: ingresos[0]?.total || 0,
    porCobrar: (porVencer + vencidos) * PLANES.mensual.precio,
  });
});
