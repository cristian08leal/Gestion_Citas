import bcrypt from "bcrypt";
import pool from "./db.js";

const run = async () => {
  const hash = await bcrypt.hash("1234", 10);

  await pool.query(`
    UPDATE MEDICOS 
    SET contrasena = $1
  `, [hash]);

  console.log("Contraseñas asignadas correctamente.");
  process.exit();
};

run();
