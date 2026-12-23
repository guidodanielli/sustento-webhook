import { audiosFirmados, TRACKER } from './_lib/energia.js';

/**
 * GET /api/energia?t=<id de la compra>
 *
 * Lo llama la página de escucha (/energia/escuchar/). Si el enlace corresponde
 * a una compra aprobada de la audioguía, devuelve los audios con links firmados
 * y el tracker. Si no, 404, sin decir por qué.
 */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function buscarCompra(id) {
  const query = new URLSearchParams({
    id: `eq.${id}`,
    product_id: 'eq.energia',
    status: 'eq.approved',
    select: 'buyer_name',
    limit: '1'
  });
  const r = await fetch(`${process.env.SUPABASE_URL}/rest/v1/purchases?${query}`, {
    headers: {
      'apikey': process.env.SUPABASE_SERVICE_KEY,
      'Authorization': `Bearer ${process.env.SUPABASE_SERVICE_KEY}`
    }
  });
  if (!r.ok) throw new Error(`Supabase respondió ${r.status}`);
  const filas = await r.json();
  return filas[0] || null;
}

export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });
  // Lleva links firmados de una compra: no lo puede guardar ningún caché.
  res.setHeader('Cache-Control', 'private, no-store');

  const id = String(req.query?.t || '');
  if (!UUID.test(id)) return res.status(404).json({ error: 'Enlace inválido' });

  try {
    const compra = await buscarCompra(id);
    if (!compra) return res.status(404).json({ error: 'Enlace inválido' });
    return res.status(200).json({
      nombre: compra.buyer_name || '',
      audios: await audiosFirmados(),
      tracker: TRACKER
    });
  } catch (err) {
    console.error('Energía: no se pudo abrir la escucha:', err);
    return res.status(500).json({ error: 'Error interno' });
  }
}
