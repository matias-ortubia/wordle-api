/*  Centraliza la conexión a la base para importarla desde cualquier archivo sin repetir configuración. */

require("dotenv").config();

const { Pool } = require("pg");
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
module.exports = pool;
