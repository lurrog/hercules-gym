const { MongoClient } = require("mongodb");

// Se reutiliza la conexión entre llamadas (importante en Vercel/serverless)
const cache = global.__herculesDb || (global.__herculesDb = { cliente: null, indices: false });

async function getDb() {
  if (!cache.cliente) {
    const c = new MongoClient(process.env.MONGODB_URI, { maxPoolSize: 5, serverSelectionTimeoutMS: 8000 });
    cache.cliente = c.connect().then(() => c);
  }
  let cliente;
  try {
    cliente = await cache.cliente;
  } catch (err) {
    cache.cliente = null; // para reintentar en la siguiente petición
    throw err;
  }
  const db = cliente.db(process.env.MONGODB_DB || "hercules");

  if (!cache.indices) {
    try {
      await db.collection("miembros").createIndex({ celular: 1 }, { unique: true });
      await db.collection("login_intentos").createIndex({ expira: 1 }, { expireAfterSeconds: 0 });
      cache.indices = true;
    } catch (err) {
      console.error("No se pudieron crear los índices:", err.message);
    }
  }
  return db;
}

module.exports = { getDb };
