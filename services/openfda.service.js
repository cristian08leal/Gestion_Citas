import axios from 'axios';

const OPENFDA_BASE = 'https://api.fda.gov/drug/label.json';

export async function buscarMedicamentos(termino, limit = 10) {
  // Nota: OpenFDA tiene rate limits; manejen errores con try/catch en el controlador
  const url = `${OPENFDA_BASE}?search=openfda.brand_name:${encodeURIComponent(termino)}&limit=${limit}`;
  const { data } = await axios.get(url, { timeout: 8000 });
  return data.results || [];
}

export function mapearOpenFda(r) {
  return {
    fdaId: r.id,
    nombre: r.openfda?.brand_name?.[0] || 'Sin nombre',
    fabricante: r.openfda?.manufacturer_name?.[0] || '',
    proposito: r.purpose?.[0] || '',
    advertencias: r.warnings?.[0] || ''
  };
}
