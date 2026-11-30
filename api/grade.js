import { gradeAttempt, GradeError } from "../server/grader.js";

const MAX_BODY_BYTES = 2_000_000;

function setHeaders(res) {
  res.setHeader("Cache-Control", "no-store, max-age=0");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
}

function sameOrigin(req) {
  const origin = req.headers?.origin;
  if (!origin) return true;
  const host =
    req.headers?.["x-forwarded-host"] || req.headers?.host || "";
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Content-Length", Buffer.byteLength(body));
  res.end(body);
}

async function readBody(req) {
  if (req.body !== undefined && req.body !== null) {
    if (typeof req.body === "string") {
      if (Buffer.byteLength(req.body) > MAX_BODY_BYTES) {
        const error = new Error("Body terlalu besar.");
        error.code = "TOO_LARGE";
        throw error;
      }
      if (!req.body.trim()) return {};
      try {
        return JSON.parse(req.body);
      } catch {
        const error = new Error("JSON tidak valid.");
        error.code = "BAD_JSON";
        throw error;
      }
    }
    if (typeof req.body === "object") return req.body;
  }

  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        const error = new Error("Body terlalu besar.");
        error.code = "TOO_LARGE";
        reject(error);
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
        const error = new Error("JSON tidak valid.");
        error.code = "BAD_JSON";
        reject(error);
      }
    });
    req.on("error", reject);
  });
}

function bearerToken(req) {
  const header = String(req.headers?.authorization || "");
  if (!header.startsWith("Bearer ")) return "";
  return header.slice(7).trim();
}

export default async function handler(req, res) {
  setHeaders(res);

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

  const token = bearerToken(req);
  if (!token) {
    return sendJson(res, 401, {
      ok: false,
      code: "UNAUTHENTICATED",
      error: "Masuk terlebih dahulu untuk mengirim jawaban.",
    });
  }

  let body;
  try {
    body = await readBody(req);
  } catch (error) {
    if (error?.code === "TOO_LARGE") {
      return sendJson(res, 413, {
        ok: false,
        code: "BODY_TOO_LARGE",
        error: "Jawaban terlalu besar. Kurangi panjang jawaban lalu coba lagi.",
      });
    }
    return sendJson(res, 400, {
      ok: false,
      code: "BAD_JSON",
      error: "Format permintaan tidak valid.",
    });
  }

  try {
    const result = await gradeAttempt({
      attemptId: body?.attemptId,
      idToken: token,
      answersInput: body?.answers,
    });
    return sendJson(res, 200, result);
  } catch (error) {
    if (error instanceof GradeError) {
      return sendJson(res, error.status, {
        ok: false,
        code: error.code,
        error: error.message,
      });
    }
    console.error("[soalin:api-grade]", error?.message || error);
    return sendJson(res, 500, {
      ok: false,
      code: "INTERNAL_ERROR",
      error: "Penilaian belum berhasil. Coba lagi beberapa saat lagi.",
    });
  }
}
