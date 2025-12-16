import mongoose from 'mongoose';

const medicamentoSchema = new mongoose.Schema(
  {
    fdaId: { type: String, index: true },
    nombre: { type: String, required: true },
    fabricante: { type: String, default: '' },
    proposito: { type: String, default: '' },
    advertencias: { type: String, default: '' },
    fuente: { type: String, default: 'openfda' }
  },
  { timestamps: true }
);

export default mongoose.model('Medicamento', medicamentoSchema);
