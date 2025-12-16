import pkg from 'pg';
const { Pool } = pkg;

// Carga variables de entorno (.env) si existen
import 'dotenv/config';

const pool = new Pool({
  user: process.env.PG_USER || 'postgres',
  host: process.env.PG_HOST || 'localhost',
  database: process.env.PG_DATABASE || 'sistema_citas',
  password: process.env.PG_PASSWORD || '',
  port: Number(process.env.PG_PORT || 5432),
});

try {
  const client = await pool.connect();
  console.log('✅ Conexión a PostgreSQL exitosa');
  client.release();
} catch (err) {
  console.error('❌ Error al conectar a PostgreSQL:', err);
}

export default pool;
