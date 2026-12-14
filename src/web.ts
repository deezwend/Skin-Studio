import { checkUpdates, credential, vault } from "./maintenance.ts";
import { isThemeId } from "./themes.ts";
import { name } from "./schema.ts";
import pkg from "../package.json" with { type: "json" };
import { actions, agentIds, manage, overview } from "./agents.ts";
import { uploadToMineSkin, visibilities } from "./mineskin.ts";
import { createServer, type ServerResponse } from "node:http";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import * as db from "./store.ts";
import { id, change } from "./schema.ts";
const port = Number(process.env.SKIN_PORT ?? 37164);
let host: string, origin: string;
const sseClients = new Set<ServerResponse>();
let lastFingerprint = "";
function broadcast(source: "ui" | "agent") {
  const list = db.list();
  const payload = `data: ${JSON.stringify({ source, projects: list, ts: Date.now() })}\n\n`;
  for (const client of sseClients) {
    try {
      client.write(payload);
    } catch {
      sseClients.delete(client);
    }
  }
}
const commands = z.discriminatedUnion("cmd", [
  z
    .object({
      cmd: z.literal("settings"),
      agentsSeen: z.literal(true).optional(),
      theme: z.string().refine(isThemeId).optional(),
      active: id.optional(),
    })
    .strict(),
  z
    .object({
      cmd: z.literal("manage"),
      action: z.enum(["archive", "unarchive", "delete", "rename", "duplicate"]),
      ...change,
      name: name.optional(),
      position: z.number().int().nonnegative().optional(),
    })
    .strict(),
  z.object({ cmd: z.literal("library") }).strict(),
  z.object({ cmd: z.literal("timeline"), id }).strict(),
  z.object({ cmd: z.literal("backup") }).strict(),
  z.object({ cmd: z.literal("restore"), file: z.string().max(120) }).strict(),
  z.object({ cmd: z.literal("updates") }).strict(),
  z.object({ cmd: z.literal("key"), forget: z.boolean().optional() }).strict(),
  z.object({ cmd: z.literal("agents") }).strict(),
  z
    .object({
      cmd: z.literal("agent"),
      agent: z.enum(agentIds),
      action: z.enum(actions),
    })
    .strict(),
  z.object({ cmd: z.literal("save_export"), ...change }),
  z
    .object({
      cmd: z.literal("mineskin_upload"),
      ...change,
      name: z.string().trim().max(48).optional(),
      visibility: z.enum(visibilities).default("unlisted"),
      remember: z.boolean().optional(),
      useSaved: z.boolean().optional(),
      apiKey: z.string().trim().max(256).optional(),
    })
    .strict(),
]);
async function run(c: z.infer<typeof commands>) {
  switch (c.cmd) {
    case "settings":
      if (c.agentsSeen) db.setSetting("agentsSeen", "1");
      if (c.theme) db.setSetting("theme", c.theme);
      if (c.active) db.setSetting("active", String(c.active));
      return {
        active: Number(db.setting("active")) || null,
        theme: db.setting("theme"),
      };
    case "library":
      return {
        data: db.home,
        version: pkg.version,
        archived: db.list(true),
        backups: db.snapshots(),
      };
    case "timeline":
      return db.timeline(c.id);
    case "manage": {
      const id = db.organize(c.id, c.revision, c.action, c.name, c.position);
      return { id };
    }
    case "backup":
      return { file: db.snapshot("manual") };
    case "restore":
      return { count: db.restore(c.file) };
    case "updates":
      return checkUpdates();
    case "key":
      if (c.forget) credential("forget");
      return { vault, saved: vault && Boolean(credential("status")) };
    case "agents":
      return overview();
    case "agent":
      return manage(c.agent, c.action);
    case "save_export":
      return { path: db.save(c.id, c.revision) };
    case "mineskin_upload": {
      const s = db.get(c.id);
      const { png, file } = db.exported(c.id, c.revision);
      const apiKey = c.apiKey || (c.useSaved ? credential("read") : undefined);
      if (c.useSaved && !apiKey) throw Error("Kayıtlı anahtar bulunamadı");
      const result = await uploadToMineSkin({
        png,
        file,
        name: c.name || s.name,
        variant: s.model,
        visibility: c.visibility,
        apiKey,
      });
      if (c.remember && c.apiKey) credential("write", c.apiKey);
      return result;
    }
  }
}
if (!db.list(true).length) db.create("Mor Gece", "classic", undefined, true);
lastFingerprint = db.fingerprint();
const watcher = setInterval(() => {
  if (!sseClients.size) return;
  try {
    const fp = db.fingerprint();
    if (fp !== lastFingerprint) {
      lastFingerprint = fp;
      broadcast("agent");
    }
  } catch {
    // ignore transient sqlite lock
  }
}, 250);
watcher.unref();
const server = createServer(async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Skin-Studio", pkg.version);
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self' data:; img-src 'self' data: blob:; frame-ancestors 'none'; base-uri 'none'",
  );
  if (
    req.headers.host !== host ||
    (req.headers.origin && req.headers.origin !== origin)
  ) {
    res.writeHead(403).end();
    return;
  }
  const path = req.url ?? "";
  if (req.method === "GET" && path === "/api/events") {
    res.writeHead(200, {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    });
    res.write(
      `data: ${JSON.stringify({ source: "init", projects: db.list(), ts: Date.now() })}\n\n`,
    );
    sseClients.add(res);
    req.on("close", () => sseClients.delete(res));
    return;
  }
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  try {
    if (
      req.method === "POST" &&
      path === "/api" &&
      req.headers["content-type"] === "application/json" &&
      req.headers.origin === origin
    ) {
      const chunks: Buffer[] = [];
      let size = 0;
      for await (const b of req) {
        size += b.length;
        if (size > 1500000) throw Error("Dosya çok büyük");
        chunks.push(b);
      }
      const parsed = commands.parse(
        JSON.parse(Buffer.concat(chunks).toString()),
      );
      const out = await run(parsed);
      res.end(JSON.stringify(out));
      return;
    }
    if (req.method !== "GET") {
      res.writeHead(405).end();
      return;
    }
    if (path === "/api") {
      res.end(JSON.stringify(db.list()));
      return;
    }
    const prevReq = /^\/api\/(\d+)\/prev$/.exec(path);
    if (prevReq) {
      const prev = db.previousPixels(id.parse(Number(prevReq[1])));
      res.end(JSON.stringify({ pixels: prev ? [...prev] : null }));
      return;
    }
    const project = /^\/api\/(\d+)$/.exec(path);
    if (project) {
      const s = db.get(id.parse(Number(project[1])));
      res.end(
        JSON.stringify({
          ...s,
          pixels: [...s.pixels],
          stack: s.stack.map(({ pixels, ...info }) => ({
            ...info,
            pixels: Buffer.from(pixels).toString("base64"),
          })),
        }),
      );
      return;
    }
    const download = /^\/download\/(\d+)\/(\d+)$/.exec(path);
    if (download) {
      const { png, file } = db.exported(+download[1], +download[2]);
      res
        .writeHead(200, {
          "Content-Type": "image/png",
          "Content-Disposition": 'attachment; filename="' + file + '"',
        })
        .end(png);
      return;
    }
    const file =
      path === "/"
        ? "index.html"
        : /^\/assets\/[\w.-]+\.(js|css|woff2)$/.test(path)
          ? path.slice(1)
          : "";
    if (!file) {
      res.writeHead(404).end();
      return;
    }
    const mime = (
      {
        js: "text/javascript",
        html: "text/html",
        css: "text/css",
        woff2: "font/woff2",
      } as Record<string, string>
    )[file.split(".").pop()!];
    let data = readFileSync(join(db.root, "dist", file));
    const theme = db.setting("theme");
    if (file === "index.html") {
      const welcome =
        process.env.SKIN_DESKTOP === "1" && !db.setting("agentsSeen");
      res.setHeader("Cache-Control", "no-store");
      data = Buffer.from(
        data
          .toString()
          .replace(
            '<html lang="tr"',
            '<html lang="tr"' +
              (isThemeId(theme) ? ' data-theme="' + theme + '"' : "") +
              (welcome ? " data-agent-welcome" : ""),
          ),
      );
    }
    res.writeHead(200, { "Content-Type": mime }).end(data);
  } catch (e) {
    res.writeHead(400).end(
      JSON.stringify({
        error: e instanceof Error ? e.message.slice(0, 240) : "Hata",
      }),
    );
  }
});
server.listen(port, "127.0.0.1", () => {
  const addr = server.address();
  if (!addr || typeof addr === "string") throw Error("Port alınamadı");
  host = "127.0.0.1:" + addr.port;
  origin = "http://" + host;
  console.log("Skin Studio " + origin);
});
if (process.env.SKIN_DESKTOP === "1") {
  process.stdin.resume();
  process.stdin.on("end", () => {
    clearInterval(watcher);
    for (const client of sseClients) client.end();
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 400).unref();
  });
}
