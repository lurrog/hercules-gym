// Servidor SOLO para probar en tu computadora (npm run dev).
// En Vercel no se usa: allí cada archivo de /api es una función.
require("dotenv").config();
const express = require("express");
const path = require("path");

const app = express();
app.use(express.json({ limit: "10kb" }));
app.use(express.static(path.join(__dirname, "public")));

const rutas = [
  ["/api/login", "./api/login"],
  ["/api/logout", "./api/logout"],
  ["/api/resumen", "./api/resumen"],
  ["/api/reportes", "./api/reportes"],
  ["/api/miembros", "./api/miembros/index"],
  ["/api/miembros/:id", "./api/miembros/[id]/index"],
  ["/api/miembros/:id/pagos", "./api/miembros/[id]/pagos"],
];
for (const [url, archivo] of rutas) {
  const handler = require(archivo);
  app.all(url, (req, res) => {
    req.query = { ...req.query, ...req.params };
    handler(req, res);
  });
}

const PUERTO = process.env.PORT || 3000;
app.listen(PUERTO, () => console.log(`Hércules listo en http://localhost:${PUERTO}`));
