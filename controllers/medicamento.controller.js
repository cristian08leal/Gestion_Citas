import Medicamento from '../models/nosql/medicamento.model.js';
import { buscarMedicamentos, mapearOpenFda } from '../services/openfda.service.js';
import { traducirTexto } from '../services/translate.service.js';

// Vista: lista de medicamentos guardados
export async function listar(req, res) {
  const meds = await Medicamento.find().sort({ createdAt: -1 });
  res.render('medicamentos/index', { meds, query: '' });
}

// API 1: búsqueda en OpenFDA (retorna JSON)
export async function buscarEnApi(req, res) {
  try {
    const { query } = req.query;
    if (!query) return res.status(400).json({ error: 'query es requerido' });

    const results = await buscarMedicamentos(query, 10);
    const mapped = results.map(mapearOpenFda);
    res.status(200).json(mapped);
  } catch (err) {
    console.error('❌ Error OpenFDA:', err?.response?.data || err);
    res.status(502).json({ error: 'No se pudo consultar OpenFDA' });
  }
}

// Vista: formulario crear
export async function verCrear(req, res) {
  res.render('medicamentos/create');
}

// CRUD: crear (MongoDB)
export async function crear(req, res) {
  try {
    const { nombre, fabricante, proposito, advertencias, fdaId } = req.body;
    if (!nombre) return res.status(400).send('nombre es requerido');

    await Medicamento.create({ nombre, fabricante, proposito, advertencias, fdaId });
    res.redirect('/medicamentos');
  } catch (err) {
    console.error('❌ Error creando medicamento:', err);
    res.status(500).send('Error creando medicamento');
  }
}

// Vista: formulario editar
export async function verEditar(req, res) {
  const med = await Medicamento.findById(req.params.id);
  if (!med) return res.status(404).send('Medicamento no encontrado');
  res.render('medicamentos/edit', { med });
}

// CRUD: actualizar
export async function actualizar(req, res) {
  try {
    const med = await Medicamento.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!med) return res.status(404).send('Medicamento no encontrado');
    res.redirect('/medicamentos');
  } catch (err) {
    console.error('❌ Error actualizando medicamento:', err);
    res.status(500).send('Error actualizando medicamento');
  }
}

// CRUD: eliminar
export async function eliminar(req, res) {
  try {
    const med = await Medicamento.findByIdAndDelete(req.params.id);
    if (!med) return res.status(404).send('Medicamento no encontrado');
    res.redirect('/medicamentos');
  } catch (err) {
    console.error('❌ Error eliminando medicamento:', err);
    res.status(500).send('Error eliminando medicamento');
  }
}

// API 2: traducir advertencias (LibreTranslate) y mostrarlo en JSON
export async function traducirAdvertencias(req, res) {
  try {
    const med = await Medicamento.findById(req.params.id);
    if (!med) return res.status(404).json({ error: 'Medicamento no encontrado' });

    const target = req.body.target || 'es';
    const texto = med.advertencias || '';
    const traducido = await traducirTexto(texto, 'en', target);

    res.status(200).json({ id: med._id, advertenciasTraducidas: traducido });
  } catch (err) {
    console.error('❌ Error traduciendo:', err?.response?.data || err);
    res.status(502).json({ error: 'No se pudo traducir el texto' });
  }
}
