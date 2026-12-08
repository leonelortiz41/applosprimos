export default async function handler(req, res) {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, x-sync-key');
    if (req.method === 'OPTIONS') {
        return res.status(200).end();
    }

    if (req.method !== 'POST') {
        return res.status(405).json({ ok: false, error: 'Método no permitido' });
    }

    const claveEsperada = process.env.RESPALDO_SYNC_KEY;
    const claveRecibida = req.headers['x-sync-key'];

    if (!claveEsperada || claveRecibida !== claveEsperada) {
        return res.status(401).json({ ok: false, error: 'No autorizado' });
    }

    const redisUrl = process.env.UPSTASH_REDIS_REST_URL;
    const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN;

    if (!redisUrl || !redisToken) {
        return res.status(500).json({ ok: false, error: 'Faltan variables de Redis' });
    }

    const data = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
    if (!data || typeof data !== 'object') {
        return res.status(400).json({ ok: false, error: 'Payload inválido' });
    }

    const payload = {
        guardadoEn: new Date().toISOString(),
        horaLocal: data.horaLocal || '',
        cantidad: data.cantidad || 0,
        resumen: data.resumen || null,
        textoPlano: data.textoPlano || '',
        pedidos: Array.isArray(data.pedidos) ? data.pedidos : []
    };

    try {
        // Guarda el último estado bajo la clave "barlosprimos:respaldo_vivo"
        const resp = await fetch(`${redisUrl}/set/barlosprimos:respaldo_vivo`, {
            method: 'POST',
            headers: {
                Authorization: `Bearer ${redisToken}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(JSON.stringify(payload))
        });

        if (!resp.ok) {
            return res.status(502).json({ ok: false, error: 'Error al escribir en Redis' });
        }

        return res.status(200).json({ ok: true, horaLocal: payload.horaLocal });
    } catch (err) {
        console.error('Error en respaldo-guardar:', err);
        return res.status(500).json({ ok: false, error: 'Error interno' });
    }
}