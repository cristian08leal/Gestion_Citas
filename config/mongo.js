import mongoose from 'mongoose';
import 'dotenv/config';

export async function connectMongo() {
  const uri = process.env.MONGO_URI;
  if (!uri) {
    console.warn('⚠️ MONGO_URI no está configurado. Se omite conexión a MongoDB.');
    return;
  }

  try {
    await mongoose.connect(uri);
    console.log('✅ Conexión a MongoDB exitosa');
  } catch (err) {
    console.error('❌ Error conectando a MongoDB:', err);
    throw err;
  }
}
