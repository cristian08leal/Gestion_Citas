import axios from 'axios';
import 'dotenv/config';

export async function traducirTexto(texto, source = 'en', target = 'es') {
  const url = process.env.LIBRETRANSLATE_URL;
  if (!url) throw new Error('LIBRETRANSLATE_URL no está configurado');

  const { data } = await axios.post(
    url,
    { q: texto, source, target, format: 'text' },
    { timeout: 8000 }
  );

  return data.translatedText;
}
