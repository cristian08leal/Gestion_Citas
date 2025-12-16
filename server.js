import express from 'express';
import session from 'express-session';
import pgSession from 'connect-pg-simple';
import bcrypt from 'bcrypt';
import pool from './db.js';
import { enviarCorreo } from "./helpers/email.js";
import 'dotenv/config';
import { connectMongo } from './config/mongo.js';
import medicamentoRoutes from './routes/medicamento.routes.js';

const app = express();
const port = Number(process.env.PORT || 3000);

// Conexión a MongoDB (BD NoSQL para datos de APIs)
connectMongo().catch(() => {
  // Si Mongo no está levantado, el resto del sistema sigue funcionando
});

// ==============================
// CONFIGURACIÓN
// ==============================
app.set('view engine', 'ejs');
app.set('views', './views');
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

// Conectar MongoDB (NoSQL - para datos de APIs)
connectMongo().catch(() => {
  // Si Mongo falla, el sistema principal (PostgreSQL) puede seguir funcionando,
  // pero la parte de APIs/CRUD NoSQL no.
});

// ==============================
// SESIONES
// ==============================
const PgSession = pgSession(session);

app.use(
  session({
    store: new PgSession({
      pool: pool,
      tableName: 'session'
    }),
    secret: process.env.SESSION_SECRET || 'mi_clave_segura',
    resave: false,
    saveUninitialized: false,
    cookie: { maxAge: 24 * 60 * 60 * 1000 } // 1 día
  })
);

// ==============================
// RUTA PRINCIPAL
// ==============================
app.get('/', (req, res) => res.render('index'));

// ==============================
// NUEVO: MÓDULO MVC APIs + MongoDB
// - API 1: OpenFDA (consulta)
// - Persistencia: MongoDB (Medicamentos)
// - CRUD: Medicamentos (vistas EJS)
// - API 2: LibreTranslate (traducción)
// ==============================
app.use(medicamentoRoutes);

// Rutas módulo APIs (MVC): medicamentos + API 1 + API 2
app.use(medicamentoRoutes);

// ===============================================
//           REGISTRO DE PACIENTE
// ===============================================
app.get('/paciente/registro', (req, res) => {
  res.render('paciente/registro');
});

app.post('/paciente/registro', async (req, res) => {
  try {
    const { nombre, apellido, correo, contrasena } = req.body;

    const existe = await pool.query(
      'SELECT * FROM PACIENTES WHERE correo = $1',
      [correo]
    );

    if (existe.rowCount > 0) {
      return res.send('⚠️ Ya existe un usuario con ese correo.');
    }

    const hash = await bcrypt.hash(contrasena, 10);

    await pool.query(
      `INSERT INTO PACIENTES (nombre, apellido, correo, contrasena, fecha_nacimiento, genero)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [nombre, apellido, correo, hash, '2000-01-01', 'No especificado']
    );

    res.redirect('/paciente/login');
  } catch (error) {
    console.error('❌ Error en registro paciente:', error);
    res.status(500).send('Error al registrar paciente.');
  }
});

// ===============================================
//           LOGIN PACIENTE
// ===============================================
app.get('/paciente/login', (req, res) => {
  res.render('paciente/login');
});

app.post('/paciente/login', async (req, res) => {
  try {
    const { correo, contrasena } = req.body;

    const result = await pool.query(
      'SELECT * FROM PACIENTES WHERE correo = $1',
      [correo]
    );

    if (result.rowCount === 0)
      return res.send('⚠️ Usuario no encontrado.');

    const paciente = result.rows[0];
    const coincide = await bcrypt.compare(contrasena, paciente.contrasena);

    if (!coincide) return res.send('❌ Contraseña incorrecta.');

    req.session.paciente = {
      id: paciente.id,
      nombre: paciente.nombre
    };

    res.redirect('/paciente/dashboard');

  } catch (error) {
    console.error('❌ Error login paciente:', error);
    res.status(500).send('Error al iniciar sesión.');
  }
});

// ===============================================
//           PANEL PACIENTE
// ===============================================
app.get('/paciente/dashboard', async (req, res) => {
  if (!req.session.paciente) return res.redirect('/paciente/login');

  const paciente_id = req.session.paciente.id;

  try {
    const citas = await pool.query(`
      SELECT c.id, c.fecha_cita, c.estado, 
             m.nombre AS medico, m.apellido AS medico_apellido, 
             e.nombre AS especialidad
      FROM CITAS c
      JOIN MEDICO_TURNO mt ON c.medico_turno_id = mt.id
      JOIN MEDICOS m ON mt.medico_id = m.id
      JOIN ESPECIALIDADES e ON m.especialidad_id = e.id
      WHERE c.paciente_id = $1
      ORDER BY c.fecha_cita DESC
    `, [paciente_id]);

    res.render('paciente/dashboard', {
      nombre: req.session.paciente.nombre,
      citas: citas.rows
    });

  } catch (err) {
    console.error('❌ Error al cargar dashboard paciente:', err);
    res.status(500).send('Error al cargar tus citas.');
  }
});

// ===============================================
//        SOLICITAR CITA
// ===============================================
app.get('/paciente/solicitar', async (req, res) => {
  if (!req.session.paciente) return res.redirect('/paciente/login');

  try {
    const medicos = await pool.query(`
      SELECT mt.id, m.nombre, m.apellido, e.nombre AS especialidad
      FROM MEDICO_TURNO mt
      JOIN MEDICOS m ON mt.medico_id = m.id
      JOIN ESPECIALIDADES e ON m.especialidad_id = e.id
    `);

    res.render('paciente/solicitar', { medicos: medicos.rows });

  } catch (error) {
    console.error('❌ Error formulario cita:', error);
    res.status(500).send('Error al cargar formulario.');
  }
});

app.post('/paciente/guardar-cita', async (req, res) => {
  if (!req.session.paciente) return res.redirect('/paciente/login');

  try {
    const { medico_turno_id, fecha_cita } = req.body;
    const paciente_id = req.session.paciente.id;

    await pool.query(
      'INSERT INTO CITAS (medico_turno_id, paciente_id, fecha_cita, estado) VALUES ($1, $2, $3, $4)',
      [medico_turno_id, paciente_id, fecha_cita, 'Pendiente']
    );

    res.render('paciente/exito', {
      nombre: req.session.paciente.nombre,
      fecha: fecha_cita
    });

  } catch (error) {
    console.error('❌ Error al guardar cita:', error);
    res.status(500).send('Error al solicitar la cita.');
  }
});

// ===============================================
//       CANCELAR CITA (PACIENTE)
// ===============================================
app.post('/paciente/cancelar-cita/:id', async (req, res) => {
  try {
    if (!req.session.paciente) return res.redirect('/paciente/login');

    const { id } = req.params;

    // Obtener datos para el correo ANTES de cancelar
    const info = await pool.query(`
      SELECT p.correo, p.nombre AS paciente_nombre,
             m.nombre AS medico_nombre, m.apellido AS medico_apellido,
             c.fecha_cita
      FROM CITAS c
      JOIN PACIENTES p ON c.paciente_id = p.id
      JOIN MEDICO_TURNO mt ON c.medico_turno_id = mt.id
      JOIN MEDICOS m ON mt.medico_id = m.id
      WHERE c.id = $1
    `, [id]);

    await pool.query(`
      UPDATE CITAS 
      SET estado = 'Cancelada'
      WHERE id = $1
    `, [id]);

    // Enviar correo al paciente
    if (info.rowCount > 0) {
      const datos = info.rows[0];
      try {
        await enviarCorreo(
          datos.correo,
          "Tu cita ha sido cancelada",
          `
            <h2>Hola ${datos.paciente_nombre}</h2>
            <p>Tu cita con el doctor <strong>${datos.medico_nombre} ${datos.medico_apellido}</strong> ha sido cancelada por el paciente.</p>
            <p>Si fue un error, puedes solicitar una nueva cita desde el sistema.</p>
          `
        );
      } catch (e) {
        console.error("Error enviando correo de cancelación (paciente):", e);
      }
    }

    res.redirect('/paciente/dashboard');

  } catch (error) {
    console.error("❌ Error cancelando cita del paciente:", error);
    res.status(500).send("Error al cancelar la cita.");
  }
});

// ✅ NUEVO: PACIENTE ACEPTA CITA REPROGRAMADA
app.post('/paciente/aceptar-reprogramada/:id', async (req, res) => {
  try {
    if (!req.session.paciente) return res.redirect('/paciente/login');

    const { id } = req.params;

    await pool.query(`
      UPDATE CITAS
      SET estado = 'Aceptada'
      WHERE id = $1
    `, [id]);

    res.redirect('/paciente/dashboard');
  } catch (error) {
    console.error("❌ Error aceptando cita reprogramada:", error);
    res.status(500).send("Error al aceptar la cita.");
  }
});

// ✅ NUEVO: PACIENTE CANCELA CITA REPROGRAMADA
app.post('/paciente/cancelar-reprogramada/:id', async (req, res) => {
  try {
    if (!req.session.paciente) return res.redirect('/paciente/login');

    const { id } = req.params;

    await pool.query(`
      UPDATE CITAS
      SET estado = 'Cancelada'
      WHERE id = $1
    `, [id]);

    res.redirect('/paciente/dashboard');
  } catch (error) {
    console.error("❌ Error cancelando cita reprogramada:", error);
    res.status(500).send("Error al cancelar la cita.");
  }
});

// ===============================================
// LOGOUT
// ===============================================
app.get('/logout', (req, res) => {
  req.session.destroy(() => res.redirect('/'));
});

// ===============================================
//               SECCIÓN DOCTOR
// ===============================================
app.get('/doctor', (req, res) => {
  res.redirect('/doctor/login');
});

// ----- LOGIN DOCTOR -----
app.get('/doctor/login', (req, res) => {
  res.render('doctor/login');
});

app.post('/doctor/login', async (req, res) => {
  try {
    const { correo, contrasena } = req.body;

    const result = await pool.query(
      'SELECT * FROM MEDICOS WHERE correo_electronico = $1',
      [correo]
    );

    if (result.rowCount === 0)
      return res.send("⚠️ Doctor no encontrado.");

    const doctor = result.rows[0];

    const coincide = await bcrypt.compare(contrasena, doctor.contrasena);

    if (!coincide)
      return res.send("❌ Contraseña incorrecta.");

    req.session.doctor = {
      id: doctor.id,
      nombre: doctor.nombre,
      apellido: doctor.apellido
    };

    res.redirect('/doctor/dashboard');

  } catch (error) {
    console.error("❌ Error login doctor:", error);
    res.status(500).send("Error al iniciar sesión.");
  }
});

// ---- MIDDLEWARE ----
function authDoctor(req, res, next) {
  if (!req.session.doctor) return res.redirect('/doctor/login');
  next();
}

// ---- DASHBOARD DOCTOR ----
app.get('/doctor/dashboard', authDoctor, async (req, res) => {
  const doctor_id = req.session.doctor.id;

  const citas = await pool.query(`
    SELECT COUNT(*) AS total
    FROM CITAS c
    JOIN MEDICO_TURNO mt ON c.medico_turno_id = mt.id
    WHERE mt.medico_id = $1
  `, [doctor_id]);

  res.render('doctor/dashboard', {
    doctor: req.session.doctor,
    total_citas: citas.rows[0].total
  });
});

// ---- LISTA CITAS DOCTOR ----
app.get('/doctor/citas', authDoctor, async (req, res) => {
  const doctor_id = req.session.doctor.id;

  const result = await pool.query(`
    SELECT 
      c.id,
      c.fecha_cita,
      c.estado,
      p.nombre AS paciente,
      p.apellido AS paciente_apellido,
      e.nombre AS especialidad
    FROM CITAS c
    JOIN PACIENTES p ON c.paciente_id = p.id
    JOIN MEDICO_TURNO mt ON c.medico_turno_id = mt.id
    JOIN MEDICOS m ON mt.medico_id = m.id
    JOIN ESPECIALIDADES e ON m.especialidad_id = e.id
    WHERE m.id = $1
    ORDER BY c.fecha_cita ASC
  `, [doctor_id]);

  res.render('doctor/citas', {
    doctor: req.session.doctor,
    citas: result.rows
  });
});

// ---- ACEPTAR CITA ----
app.post('/doctor/cita-aceptada/:id', authDoctor, async (req, res) => {
  try {
    const { id } = req.params;

    const info = await pool.query(`
      SELECT p.correo, p.nombre AS paciente_nombre,
             m.nombre AS medico_nombre, m.apellido AS medico_apellido,
             c.fecha_cita
      FROM CITAS c
      JOIN PACIENTES p ON c.paciente_id = p.id
      JOIN MEDICO_TURNO mt ON c.medico_turno_id = mt.id
      JOIN MEDICOS m ON mt.medico_id = m.id
      WHERE c.id = $1
    `, [id]);

    await pool.query(`
      UPDATE CITAS 
      SET estado = 'Aceptada'
      WHERE id = $1
    `, [id]);

    if (info.rowCount > 0) {
      const datos = info.rows[0];
      try {
        await enviarCorreo(
          datos.correo,
          "Tu cita ha sido aceptada",
          `
            <h2>Hola ${datos.paciente_nombre}</h2>
            <p>Tu cita con el doctor <strong>${datos.medico_nombre} ${datos.medico_apellido}</strong> ha sido <b>aceptada</b>.</p>
            <p>Fecha de la cita: <strong>${datos.fecha_cita}</strong></p>
          `
        );
      } catch (e) {
        console.error("Error enviando correo de aceptación:", e);
      }
    }

    res.redirect('/doctor/citas');

  } catch (error) {
    console.error("❌ Error al aceptar cita:", error);
    res.status(500).send("Error al aceptar la cita.");
  }
});

// ---- CANCELAR CITA (DOCTOR) ----
app.post('/doctor/cita-cancelar/:id', authDoctor, async (req, res) => {
  try {
    const { id } = req.params;

    const info = await pool.query(`
      SELECT p.correo, p.nombre AS paciente_nombre,
             m.nombre AS medico_nombre, m.apellido AS medico_apellido,
             c.fecha_cita
      FROM CITAS c
      JOIN PACIENTES p ON c.paciente_id = p.id
      JOIN MEDICO_TURNO mt ON c.medico_turno_id = mt.id
      JOIN MEDICOS m ON mt.medico_id = m.id
      WHERE c.id = $1
    `, [id]);

    await pool.query(`
      UPDATE CITAS 
      SET estado = 'Cancelada'
      WHERE id = $1
    `, [id]);

    if (info.rowCount > 0) {
      const datos = info.rows[0];
      try {
        await enviarCorreo(
          datos.correo,
          "Tu cita ha sido cancelada",
          `
            <h2>Hola ${datos.paciente_nombre}</h2>
            <p>Tu cita con el doctor <strong>${datos.medico_nombre} ${datos.medico_apellido}</strong> ha sido cancelada por el médico.</p>
            <p>Por favor ingresa al sistema para agendar una nueva cita.</p>
          `
        );
      } catch (e) {
        console.error("Error enviando correo de cancelación (doctor):", e);
      }
    }

    res.redirect('/doctor/citas');

  } catch (error) {
    console.error("❌ Error al cancelar cita:", error);
    res.status(500).send("Error al cancelar la cita.");
  }
});

// ---- MARCAR COMO ATENDIDA ----
app.post('/doctor/cita-atendida/:id', authDoctor, async (req, res) => {
  try {
    const { id } = req.params;

    await pool.query(`
      UPDATE CITAS 
      SET estado = 'Atendida'
      WHERE id = $1
    `, [id]);

    res.redirect('/doctor/citas');

  } catch (error) {
    console.error("❌ Error al marcar atendida:", error);
    res.status(500).send("Error al marcar la cita.");
  }
});

// ---- ELIMINAR CITA ATENDIDA ----
app.post('/doctor/cita-eliminar/:id', authDoctor, async (req, res) => {
  try {
    const { id } = req.params;

    await pool.query(
      'DELETE FROM CITAS WHERE id = $1',
      [id]
    );

    res.redirect('/doctor/citas');
  } catch (error) {
    console.error("❌ Error al eliminar cita:", error);
    res.status(500).send("Error al eliminar la cita.");
  }
});

// ---- FORMULARIO REPROGRAMAR ----
app.get('/doctor/reprogramar/:id', authDoctor, async (req, res) => {
  try {
    const { id } = req.params;

    const result = await pool.query(`
      SELECT id, fecha_cita 
      FROM CITAS
      WHERE id = $1
    `, [id]);

    if (result.rowCount === 0)
      return res.send("❌ Cita no encontrada.");

    const fecha = result.rows[0].fecha_cita;
    const fechaLocal = new Date(
      fecha.getTime() - fecha.getTimezoneOffset() * 60000
    ).toISOString().slice(0, 16);

    res.render('doctor/reprogramar', {
      id,
      fechaLocal
    });

  } catch (error) {
    console.error("❌ Error al cargar formulario reprogramación:", error);
    res.status(500).send("Error al cargar formulario.");
  }
});

// ---- GUARDAR FECHA REPROGRAMADA ----
app.post('/doctor/reprogramar/:id', authDoctor, async (req, res) => {
  try {
    const { id } = req.params;
    const { nueva_fecha } = req.body;

    const info = await pool.query(`
      SELECT p.correo, p.nombre AS paciente_nombre,
             m.nombre AS medico_nombre, m.apellido AS medico_apellido,
             c.fecha_cita AS fecha_anterior
      FROM CITAS c
      JOIN PACIENTES p ON c.paciente_id = p.id
      JOIN MEDICO_TURNO mt ON c.medico_turno_id = mt.id
      JOIN MEDICOS m ON mt.medico_id = m.id
      WHERE c.id = $1
    `, [id]);

    await pool.query(`
      UPDATE CITAS 
      SET fecha_cita = $1, estado = 'Reprogramada'
      WHERE id = $2
    `, [nueva_fecha, id]);

    if (info.rowCount > 0) {
      const datos = info.rows[0];
      try {
        await enviarCorreo(
          datos.correo,
          "Tu cita ha sido reprogramada",
          `
            <h2>Hola ${datos.paciente_nombre}</h2>
            <p>Tu cita con el doctor <strong>${datos.medico_nombre} ${datos.medico_apellido}</strong> ha sido reprogramada.</p>
            <p>Fecha anterior: <b>${datos.fecha_anterior}</b></p>
            <p>Nueva fecha propuesta: <b>${nueva_fecha}</b></p>
          `
        );
      } catch (e) {
        console.error("Error enviando correo de reprogramación:", e);
      }
    }

    res.redirect('/doctor/citas');

  } catch (error) {
    console.error("❌ Error al reprogramar:", error);
    res.status(500).send("Error al reprogramar la cita.");
  }
});

// ==============================
// SERVIDOR
// ==============================
app.listen(port, () => {
  console.log(`✅ Servidor corriendo en http://localhost:${port}`);
});
