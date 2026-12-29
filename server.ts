import express, { type NextFunction, type Request, type Response } from "express";
import path from "path";
import helmet from "helmet";
import { config } from "./server/config.js";
import { api } from "./server/routes.js";

const app = express();
app.disable("x-powered-by");
// Necessário para req.ip refletir o cliente real atrás de proxy (Cloud Run, Render, Nginx...).
// Sem isso, qualquer um forjava X-Forwarded-For e burlava o limite diário.
app.set("trust proxy", config.trustProxy);

app.use(
  helmet({
    contentSecurityPolicy: config.isProd
      ? {
          useDefaults: true,
          directives: {
            "script-src": ["'self'"],
            "style-src": ["'self'", "'unsafe-inline'"], // animações do motion usam style inline
            "img-src": ["'self'", "data:"],
            "connect-src": ["'self'"],
            "frame-ancestors": ["'none'"],
          },
        }
      : false, // o Vite em desenvolvimento injeta scripts inline
    crossOriginEmbedderPolicy: false,
  }),
);

// Bloqueia chamadas de outros sites usando o navegador do visitante (CSRF / uso indevido da API).
app.use("/api", (req: Request, res: Response, next: NextFunction) => {
  if (req.method === "GET" || req.method === "HEAD") return next();
  const origin = req.get("origin");
  if (origin) {
    let host = "";
    try { host = new URL(origin).host; } catch { /* inválido */ }
    if (host !== req.get("host")) return res.status(403).json({ error: "Origem não permitida.", code: "BAD_ORIGIN" });
  }
  if (!req.is("application/json") && req.headers["content-length"] !== "0" && req.path !== "/admin/logout") {
    return res.status(415).json({ error: "Envie os dados como JSON.", code: "BAD_CONTENT_TYPE" });
  }
  next();
});

app.use("/api", express.json({ limit: "64kb" }));
app.use("/api", (req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  next();
});
app.use("/api", api);

// JSON malformado ou corpo grande demais
app.use((err: any, _req: Request, res: Response, next: NextFunction) => {
  if (err?.type === "entity.too.large") return res.status(413).json({ error: "Requisição grande demais.", code: "TOO_LARGE" });
  if (err?.type === "entity.parse.failed") return res.status(400).json({ error: "JSON inválido.", code: "BAD_JSON" });
  next(err);
});

async function start() {
  if (!config.isProd) {
    const { createServer } = await import("vite");
    const vite = await createServer({ server: { middlewareMode: true }, appType: "spa" });
    app.use(vite.middlewares);
  } else {
    const dist = path.join(process.cwd(), "dist");
    // Arquivos com hash no nome podem ser cacheados por 1 ano; o index.html nunca.
    app.use("/assets", express.static(path.join(dist, "assets"), { immutable: true, maxAge: "1y", index: false }));
    app.use(express.static(dist, { index: false, maxAge: "1h" }));
    app.get("*", (_req, res) => {
      res.setHeader("Cache-Control", "no-cache");
      res.sendFile(path.join(dist, "index.html"));
    });
  }

  app.listen(config.port, "0.0.0.0", () => {
    console.log(`Servidor em http://localhost:${config.port} (${config.isProd ? "produção" : "desenvolvimento"})`);
    console.log(`Chave do servidor: ${config.geminiApiKey ? "configurada" : "ausente (apenas BYOK)"} | trust proxy: ${config.trustProxy}`);
  });
}

start();
