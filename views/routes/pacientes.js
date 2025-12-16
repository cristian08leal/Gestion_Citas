import express from 'express';
import pkg from 'pg';
const { Pool } = pkg;

const router = express.Router();

const pool = new Pool({
  user: 'postgres',
  host: 'localhost',
  database: 'postgres',
  password: 'tu_contraseña',
  port: 5432,
});

// Página de registro
router.get('/registro', (req, res) => {
  res.render('pacientes/registro');
});

// Registrar nuevo paciente
router.post('/registro', async (req, res) => {
  const { nombre, apellido, fecha_nacimiento, genero, telefono, correo, contrasena } = req.body;
  try {
    await pool.query(
      `INSERT INTO pacientes (nombre, apellido, fecha_nacimiento, genero, telefono, correo, contrasena)
       VALUES ($1,$2,$3,$4,$5,$6,$7)`,
      [nombre, apellido, fecha_nacimiento, genero, telefono, correo, contrasena]
    );
    res.redirect('/pacientes/login');
  } catch (err) {
    console.error('Error registrando paciente:', err);
    res.send('Error al registrar el paciente');
  }
});

// Página de login
router.get('/login', (req, res) => {
  res.render('pacientes/login');
});

// Iniciar sesión
router.post('/login', async (req, res) => {
  const { correo, contrasena } = req.body;
  try {
    const result = await pool.query(
      `SELECT * FROM pacientes WHERE correo=$1 AND contrasena=$2`,
      [correo, contrasena]
    );
    if (result.rows.length > 0) {
      req.session.paciente = result.rows[0];
      res.redirect('/pacientes/citas');
    } else {
      res.send('Credenciales incorrectas');
    }
  } catch (err) {
    console.error(err);
    res.send('Error en login');
  }
});

// Página para pedir citas
router.get('/citas', async (req, res) => {
  if (!req.session.paciente) return res.redirect('/pacientes/login');

  const paciente = req.session.paciente;
  const medicos = await pool.query('SELECT * FROM medicos');
  res.render('pacientes/citas', { paciente, medicos: medicos.rows });
});

// Registrar una cita
router.post('/citas', async (req, res) => {
  if (!req.session.paciente) return res.redirect('/pacientes/login');

  const { medico_id, fecha_cita, motivo } = req.body;
  const paciente_id = req.session.paciente.id;

  try {
    const turno = await pool.query('SELECT id FROM medico_turno WHERE medico_id=$1 LIMIT 1', [medico_id]);
    if (turno.rows.length === 0) return res.send('El médico no tiene turnos asignados.');

    await pool.query(
      `INSERT INTO citas (medico_turno_id, paciente_id, fecha_cita, motivo)
       VALUES ($1,$2,$3,$4)`,
      [turno.rows[0].id, paciente_id, fecha_cita, motivo]
    );
    res.send('Cita registrada correctamente');
  } catch (err) {
    console.error('Error creando cita:', err);
    res.send('Error al registrar la cita');
  }
});

export default router;
