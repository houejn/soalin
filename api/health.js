import { adminConfigured } from "../server/admin.js";
import { aiConfigured, getAIModel } from "../server/deepseek.js";

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store, max-age=0");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Content-Length", Buffer.byteLength(body));
  res.end(body);
}

export default async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return sendJson(res, 405, { ok: false, error: "Metode tidak diizinkan." });
  }

  let admin = false;
  let adminError = "";
  try {
    admin = adminConfigured();
  } catch (error) {
    adminError =
      "Konfigurasi Firebase Admin tidak dapat dibaca. Periksa environment variable service account.";
  }

  return sendJson(res, 200, {
    ok: true,
    aiConfigured: aiConfigured(),
    adminConfigured: admin,
    model: getAIModel(),
    adminError: adminError || undefined,
    timestamp: new Date().toISOString(),
  });
}
