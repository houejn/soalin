import { createServer } from "node:http";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
for (const file of [".env.local", ".env"]) {
  const envPath = path.join(__dirname, file);
  if (existsSync(envPath)) {
    dotenv.config({ path: envPath, override: false });
  }
}

const { createServer: createViteServer } = await import("vite");
const { default: gradeHandler } = await import("./api/grade.js");
const { default: healthHandler } = await import("./api/health.js");
const { default: loginHandler } = await import("./api/login.js");

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || "127.0.0.1";

const vite = await createViteServer({
  server: { middlewareMode: true },
  appType: "spa",
});

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
    if (url.pathname === "/api/grade") {
      await gradeHandler(req, res);
      return;
    }
    if (url.pathname === "/api/health") {
      await healthHandler(req, res);
      return;
    }
    if (url.pathname === "/api/login") {
      await loginHandler(req, res);
      return;
    }
    if (url.pathname.startsWith("/api/")) {
      res.statusCode = 404;
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.end(
        JSON.stringify({
          ok: false,
          code: "NOT_FOUND",
          error: "Endpoint API tidak ditemukan.",
        }),
      );
      return;
    }
    vite.middlewares(req, res, (error) => {
      if (error) {
        vite.ssrFixStacktrace(error);
        console.error(error);
        res.statusCode = 500;
        res.end("Terjadi kesalahan server pengembangan.");
      }
    });
  } catch (error) {
    console.error("[soalin:dev-server]", error);
    if (!res.headersSent) {
      res.statusCode = 500;
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.end(
        JSON.stringify({
          ok: false,
          code: "DEV_SERVER_ERROR",
          error: "Server pengembangan mengalami kesalahan.",
        }),
      );
    }
  }
});

server.on("upgrade", (req, socket, head) => {
  try {
    vite.ws.handleUpgrade(req, socket, head);
  } catch {
    socket.destroy();
  }
});

server.listen(PORT, HOST, () => {
  console.log(`Soalin berjalan di http://${HOST}:${PORT}`);
  if (!process.env.DEEPSEEK_API_KEY) {
    console.warn(
      "DEEPSEEK_API_KEY belum diisi. Soal objektif tetap bisa dinilai, soal isian/uraian akan gagal.",
    );
  }
  if (!process.env.FIREBASE_PROJECT_ID && !process.env.FIREBASE_SERVICE_ACCOUNT_JSON) {
    console.warn(
      "Firebase Admin belum dikonfigurasi. Endpoint /api/grade membutuhkan service account.",
    );
  }
});
