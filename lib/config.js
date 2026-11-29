// Ajusta aquí los planes y precios de Hércules.
module.exports = {
  GIMNASIO: "Hércules",
  PLANES: {
    mensual:    { nombre: "Mensual",    meses: 1,  precio: 300 },
    trimestral: { nombre: "Trimestral", meses: 3,  precio: 810 },
    anual:      { nombre: "Anual",      meses: 12, precio: 3000 },
  },
  METODOS: ["Efectivo", "Tarjeta", "Transferencia"],
  SEXOS: ["Masculino", "Femenino"],
  DIAS_AVISO: 5,                  // "Por vencer" = faltan 5 días o menos
  ZONA: "America/Mexico_City",    // zona horaria para calcular las fechas
};
