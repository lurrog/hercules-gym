const { crearHandler } = require("../lib/http");
const { getDb } = require("../lib/db");
const { hoy, sumarMeses, mesValido } = require("../lib/fechas");

module.exports = crearHandler(["GET"], async (req, res) => {
  const miembros = (await getDb()).collection("miembros");
  const mesActual = hoy().slice(0, 7);
  const mes = req.query.mes === undefined ? mesActual : req.query.mes;
  if (!mesValido(mes)) return res.status(400).json({ error: "Mes no válido (usa AAAA-MM)." });

  // Últimos 12 meses (del más antiguo al actual)
  const lista = Array.from({ length: 12 }, (_, i) => sumarMeses(`${mesActual}-01`, i - 11).slice(0, 7));
  const agrupado = await miembros.aggregate([
    { $unwind: "$pagos" },
    { $match: { "pagos.fecha": { $gte: `${lista[0]}-01` } } },
    { $group: { _id: { $substr: ["$pagos.fecha", 0, 7] }, total: { $sum: "$pagos.monto" }, pagos: { $sum: 1 } } },
  ]).toArray();
  const porMes = Object.fromEntries(agrupado.map((g) => [g._id, g]));
  const meses = lista.map((m) => ({ mes: m, total: porMes[m]?.total || 0, pagos: porMes[m]?.pagos || 0 }));

  // Detalle del mes elegido
  const detalle = await miembros.aggregate([
    { $unwind: "$pagos" },
    { $match: { "pagos.fecha": { $regex: `^${mes}-` } } },
    { $project: { _id: 0, nombre: 1, celular: 1, pago: "$pagos" } },
    { $sort: { "pago.fecha": -1, nombre: 1 } },
    { $limit: 2000 },
  ]).toArray();

  const sumar = (clave, etiqueta) => {
    const mapa = new Map();
    for (const d of detalle) {
      const k = d.pago[clave];
      const x = mapa.get(k) || { nombre: etiqueta(d.pago), pagos: 0, total: 0 };
      x.pagos++; x.total += d.pago.monto;
      mapa.set(k, x);
    }
    return [...mapa.values()].sort((a, b) => b.total - a.total);
  };
  const total = detalle.reduce((s, d) => s + d.pago.monto, 0);

  res.json({
    meses,
    seleccionado: {
      mes, total, numPagos: detalle.length,
      porPlan: sumar("plan", (p) => p.planNombre),
      porMetodo: sumar("metodo", (p) => p.metodo),
      pagos: detalle.map((d) => ({ nombre: d.nombre, celular: d.celular, ...d.pago })),
    },
  });
});
