export default async function handler(req, res) {
  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Método no permitido' });
  }

  const claveCorrecta = process.env.RESPALDO_CLAVE_CELULAR;
  const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
  const claveRecibida = String(body?.clave || '');

  if (!claveCorrecta || !claveRecibida || claveRecibida !== claveCorrecta) {
    return res.status(401).json({ ok: false, error: 'Clave incorrecta' });
  }

  const redisUrl = process.env.UPSTASH_REDIS_REST_URL;
  const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN;

  if (!redisUrl || !redisToken) {
    return res.status(500).json({ ok: false, error: 'Faltan variables de Redis' });
  }

  try {
    const resp = await fetch(`${redisUrl}/get/barlosprimos:respaldo_vivo`, {
      headers: {
        Authorization: `Bearer ${redisToken}`
      }
    });

    const json = await resp.json();
    let parsed = null;

    if (json?.result) {
      parsed = typeof json.result === 'string' ? JSON.parse(json.result) : json.result;
    }

    return res.status(200).json({ ok: true, data: parsed });
  } catch (err) {
    console.error('Error en respaldo-ver:', err);
    return res.status(500).json({ ok: false, error: 'Error al leer respaldo' });
  }
}