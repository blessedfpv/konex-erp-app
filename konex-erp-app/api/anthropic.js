/**
 * Proxy hacia la API de Anthropic.
 *
 * Existe por una razón concreta: la clave de API no puede estar en el
 * navegador. Si la metes en el bundle de React, cualquiera que abra las
 * herramientas de desarrollo la copia y te factura consumo a tu cuenta.
 * Aquí la clave vive en las variables de entorno de Vercel y solo el
 * servidor la ve.
 *
 * De paso resuelve el CORS: api.anthropic.com no acepta peticiones
 * directas desde un dominio cualquiera.
 *
 * Variables de entorno necesarias:
 *   ANTHROPIC_API_KEY   obligatoria
 */

export const config = {
  runtime: "nodejs",
  maxDuration: 60, // las llamadas con MCP a Shopify pueden tardar
};

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Solo se admite POST" });
  }

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return res.status(500).json({
      error:
        "Falta ANTHROPIC_API_KEY. Añádela en Vercel → Settings → Environment Variables, " +
        "o en el archivo .env.local si estás en local.",
    });
  }

  try {
    const upstream = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
        // Necesaria mientras el conector MCP siga en beta
        "anthropic-beta": "mcp-client-2025-04-04",
      },
      body: JSON.stringify(req.body),
    });

    const texto = await upstream.text();
    res.status(upstream.status);
    res.setHeader("content-type", "application/json");
    return res.send(texto);
  } catch (e) {
    return res.status(502).json({ error: "No se pudo contactar con la API: " + e.message });
  }
}
