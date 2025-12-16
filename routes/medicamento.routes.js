import { Router } from 'express';
import * as c from '../controllers/medicamento.controller.js';

const router = Router();

// Vistas CRUD
router.get('/medicamentos', c.listar);
router.get('/medicamentos/nuevo', c.verCrear);
router.post('/medicamentos', c.crear);
router.get('/medicamentos/:id/editar', c.verEditar);
router.post('/medicamentos/:id', c.actualizar);
router.post('/medicamentos/:id/eliminar', c.eliminar);

// API 1 (consulta externa)
router.get('/api/medicamentos/buscar', c.buscarEnApi);

// API 2 (traducción)
router.post('/api/medicamentos/:id/traducir', c.traducirAdvertencias);

export default router;
