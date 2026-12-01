import { LoginError, loginWithUsername } from "../server/login.js";

const MAX_BODY_BYTES = 12_000;

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.statusCode = status;
  res.setHeader("Cache-Control", "no-store, max-age=0");
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Content-Length", Buffer.byteLength(body));
  res.end(body);
}

function sameOrigin(req) {
  const origin = req.headers?.origin;
  if (!origin) return true;
  const host = req.headers?.["x-forwarded-host"] || req.headers?.host || "";
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

async function readBody(req) {
  if (req.body !== undefined && req.body !== null) {
    if (typeof req.body === "string") {
      if (Buffer.byteLength(req.body) > MAX_BODY_BYTES) {
        throw new Error("TOO_LARGE");
      }
      return req.body.trim() ? JSON.parse(req.body) : {};
    }
    if (typeof req.body === "object") return req.body;
  }
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(new Error("TOO_LARGE"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      const raw = Buffer.concat(chunks).toString("utf8");
      if (!raw.trim()) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error("BAD_JSON"));
      }
    });
    req.on("error", reject);
  });
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return sendJson(res, 405, {
      ok: false,
      code: "METHOD_NOT_ALLOWED",
      error: "Metode tidak diizinkan.",
    });
  }
  if (!sameOrigin(req)) {
    return sendJson(res, 403, {
      ok: false,
      code: "ORIGIN_REJECTED",
      error: "Permintaan lintas situs ditolak.",
    });
  }

  let body;
  try {
    body = await readBody(req);
  } catch (error) {
    return sendJson(res, error?.message === "TOO_LARGE" ? 413 : 400, {
      ok: false,
      code: error?.message === "TOO_LARGE" ? "BODY_TOO_LARGE" : "BAD_JSON",
      error: "Format permintaan tidak valid.",
    });
  }

  try {
    const result = await loginWithUsername({
      handle: body?.handle,
      password: body?.password,
    });
    return sendJson(res, 200, result);
  } catch (error) {
    if (error instanceof LoginError) {
      return sendJson(res, error.status, {
        ok: false,
        code: error.code,
        error: error.message,
      });
    }
    console.error("[soalin:api-login]", error?.message || error);
    return sendJson(res, 500, {
      ok: false,
      code: "INTERNAL_ERROR",
      error: "Login belum dapat diproses. Coba lagi.",
    });
  }
}
