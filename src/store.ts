import { DatabaseSync } from "node:sqlite";
import {
  mkdirSync,
  readFileSync,
  writeFileSync,
  realpathSync,
  statSync,
} from "node:fs";
import { join, dirname, basename, isAbsolute } from "node:path";
import { fileURLToPath } from "node:url";
import { PNG } from "pngjs";
import {
  inspect,
  quantizeOuterAlpha,
  type Op,
  type Part,
  type Model,
  type Pixels,
  type Meta,
} from "./skin.ts";
import {
  type Sheet,
  type DesignAction,
  type BatchStep,
  baseSheet,
  composite,
  design,
  designBatch,
  checkLocks,
} from "./design.ts";
import { preset } from "./preset.ts";

export const root = fileURLToPath(new URL("../", import.meta.url));
export const home = process.env.SKIN_STUDIO_DATA || join(root, "studio-data");
export const input = join(home, "imports"),
  output = join(home, "exports");
for (const d of [input, output]) mkdirSync(d, { recursive: true });
const db = new DatabaseSync(join(home, "studio.sqlite"));
db.exec(`
 PRAGMA foreign_keys=ON;
 PRAGMA busy_timeout=5000;
 PRAGMA journal_mode=WAL;
 CREATE TABLE IF NOT EXISTS projects(id INTEGER PRIMARY KEY,name TEXT,model TEXT,revision INTEGER,pos INTEGER,last INTEGER,locks TEXT);
 CREATE TABLE IF NOT EXISTS versions(id INTEGER,pos INTEGER,png BLOB,PRIMARY KEY(id,pos));
 CREATE TABLE IF NOT EXISTS artwork(id INTEGER,pos INTEGER,stack TEXT NOT NULL,PRIMARY KEY(id,pos),
 FOREIGN KEY(id,pos) REFERENCES versions(id,pos) ON DELETE CASCADE);
`);
export function encode(p: Pixels, width = 64, height = 64) {
  const png = new PNG({ width, height });
  png.data = Buffer.from(p);
  return PNG.sync.write(png);
}
export function decode(bytes: Buffer) {
  if (
    bytes.length < 33 ||
    bytes.length > 1048576 ||
    bytes.readUInt32BE(16) !== 64 ||
    bytes.readUInt32BE(20) !== 64
  )
    throw Error("64×64 PNG gerekli (en fazla 1 MB)");
  const { data, width, height } = PNG.sync.read(bytes);
  if (width !== 64 || height !== 64) throw Error("64×64 PNG gerekli");
  return new Uint8ClampedArray(data);
}
export function loadImport(file: string) {
  if (isAbsolute(file)) {
    if (!/\.png$/i.test(file)) throw Error("Yalnızca .png dosyası içe aktarılabilir");
    const path = realpathSync(file);
    if (statSync(path).size > 1048576) throw Error("PNG dosyası 1 MB sınırını aşıyor");
    return decode(readFileSync(path));
  }
  if (!/^[\p{L}\p{N}_ .-]+\.png$/iu.test(file) || basename(file) !== file)
    throw Error("Geçersiz PNG dosya adı");
  const path = realpathSync(join(input, file));
  if (dirname(path) !== realpathSync(input) || statSync(path).size > 1048576)
    throw Error("Geçersiz PNG");
  return decode(readFileSync(path));
}
export async function fetchMinecraftSkin(username: string): Promise<{
  name: string;
  model: Model;
  pixels: Pixels;
}> {
  const clean = username.trim();
  if (!/^[A-Za-z0-9_]{3,16}$/.test(clean))
    throw Error("Geçersiz Minecraft kullanıcı adı (3–16 karakter, harf/rakam/_)");
  const profileRes = await fetch(
    `https://api.mojang.com/users/profiles/minecraft/${encodeURIComponent(clean)}`,
    { signal: AbortSignal.timeout(10000) },
  );
  if (profileRes.status === 404 || profileRes.status === 204)
    throw Error(`Minecraft oyuncusu bulunamadı: ${clean}`);
  if (!profileRes.ok)
    throw Error(`Mojang API hatası (${profileRes.status})`);
  const profile = (await profileRes.json()) as { id: string; name: string };
  const sessionRes = await fetch(
    `https://sessionserver.mojang.com/session/minecraft/profile/${profile.id}`,
    { signal: AbortSignal.timeout(10000) },
  );
  if (!sessionRes.ok)
    throw Error(`Skin profili alınamadı (${sessionRes.status})`);
  const session = (await sessionRes.json()) as {
    properties?: { name: string; value: string }[];
  };
  const texProp = session.properties?.find((p) => p.name === "textures");
  if (!texProp) throw Error("Oyuncunun özel skini bulunamadı");
  const texData = JSON.parse(
    Buffer.from(texProp.value, "base64").toString("utf8"),
  ) as {
    textures?: { SKIN?: { url?: string; metadata?: { model?: string } } };
  };
  const skinInfo = texData.textures?.SKIN;
  if (!skinInfo?.url) throw Error("Oyuncunun aktif skini yok");
  const skinRes = await fetch(skinInfo.url, {
    signal: AbortSignal.timeout(10000),
  });
  if (!skinRes.ok) throw Error("Skin PNG indirilemedi");
  const bytes = Buffer.from(await skinRes.arrayBuffer());
  const pixels = decode(bytes);
  const model: Model = skinInfo.metadata?.model === "slim" ? "slim" : "classic";
  return { name: profile.name, model, pixels };
}
function atomic<T>(fn: () => T) {
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = fn();
    db.exec("COMMIT");
    return result;
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}
type Row = {
  id: number;
  name: string;
  model: Model;
  revision: number;
  locks: string;
  pos: number;
  last: number;
};
function meta(r: Row): Meta {
  return {
    id: r.id,
    name: r.name,
    model: r.model,
    revision: r.revision,
    locks: JSON.parse(r.locks),
    undo: r.pos > 0,
    redo: r.pos < r.last,
  };
}
export function list() {
  return (
    db.prepare("SELECT * FROM projects ORDER BY id DESC").all() as Row[]
  ).map(meta);
}
function pack(stack: Sheet[]) {
  return JSON.stringify(
    stack.map(({ pixels, ...s }) => ({
      ...s,
      png: encode(pixels).toString("base64"),
    })),
  );
}
function unpack(text: string | null, p: Pixels): Sheet[] {
  if (!text) return [baseSheet(p)];
  return JSON.parse(text).map(
    ({ png, ...s }: Omit<Sheet, "pixels"> & { png: string }) => ({
      ...s,
      pixels: decode(Buffer.from(png, "base64")),
    }),
  );
}
export function get(id: number) {
  const r = db
    .prepare(
      "SELECT p.*,v.png,a.stack FROM projects p JOIN versions v USING(id,pos) LEFT JOIN artwork a USING(id,pos) WHERE p.id=?",
    )
    .get(id) as (Row & { png: Uint8Array; stack: string | null }) | undefined;
  if (!r) throw Error("Proje bulunamadı");
  const pixels = decode(Buffer.from(r.png));
  return { ...meta(r), pixels, stack: unpack(r.stack, pixels), pos: r.pos };
}
export function create(
  name: string,
  model: Model,
  pixels: Pixels = preset(model),
  ifEmpty = false,
) {
  return atomic(() => {
    if (ifEmpty && list().length) return list()[0];
    const id = Number(
      db
        .prepare(
          "INSERT INTO projects(name,model,revision,pos,last,locks) VALUES(?,?,1,0,0,'[]')",
        )
        .run(name, model).lastInsertRowid,
    );
    db.prepare("INSERT INTO versions VALUES(?,?,?)").run(id, 0, encode(pixels));
    return list()[0];
  });
}
export function update(
  id: number,
  revision: number | undefined,
  action:
    | Op[]
    | DesignAction
    | { action: "batch"; steps: BatchStep[]; quantizeOuterAlpha?: boolean }
    | { locks: Part[] }
    | "undo"
    | "redo",
) {
  return atomic(() => {
    const s = get(id);
    if (revision !== undefined && s.revision !== revision)
      throw Error(
        "Proje başka bir oturumda değişti. Güncel sürümü tekrar oku.",
      );
    if (
      Array.isArray(action) ||
      (typeof action === "object" && "action" in action)
    ) {
      let stack =
        !Array.isArray(action) && action.action === "batch"
          ? designBatch(s.model, s.stack, s.locks, action.steps, s.revision + 1)
          : design(
              s.model,
              s.stack,
              s.locks,
              Array.isArray(action)
                ? { action: "paint", key: 0, ops: action }
                : action,
              s.revision + 1,
            );
      if (
        !Array.isArray(action) &&
        action.action === "batch" &&
        action.quantizeOuterAlpha
      ) {
        stack = stack.map((sheet) => ({
          ...sheet,
          pixels: quantizeOuterAlpha(s.model, sheet.pixels),
        }));
        if (s.locks.length)
          checkLocks(s.model, s.locks, composite(s.stack), composite(stack));
      }
      const png = encode(composite(stack));
      db.prepare("DELETE FROM versions WHERE id=? AND pos>?").run(id, s.pos);
      db.prepare("INSERT INTO versions VALUES(?,?,?)").run(id, s.pos + 1, png);
      if (stack.length > 1)
        db.prepare("INSERT INTO artwork VALUES(?,?,?)").run(
          id,
          s.pos + 1,
          pack(stack),
        );
      db.prepare(
        "UPDATE projects SET revision=revision+1,pos=pos+1,last=pos+1 WHERE id=?",
      ).run(id);
    } else if (typeof action === "string") {
      if (!s[action]) throw Error("Geçmiş sınırına ulaşıldı");
      const pos = s.pos + (action === "undo" ? -1 : 1);
      const next = db
        .prepare(
          "SELECT png,stack FROM versions LEFT JOIN artwork USING(id,pos) WHERE id=? AND pos=?",
        )
        .get(id, pos)!;
      if (s.locks.length) {
        const p = decode(Buffer.from(next.png as Uint8Array));
        checkLocks(s.model, s.locks, s.pixels, p);
        const restored = unpack(next.stack as string | null, p);
        const keys = new Set(
          [...s.stack, ...restored].map((layer) => layer.key),
        );
        for (const key of keys)
          checkLocks(
            s.model,
            s.locks,
            s.stack.find((l) => l.key === key)?.pixels ??
              new Uint8ClampedArray(16384),
            restored.find((l) => l.key === key)?.pixels ??
              new Uint8ClampedArray(16384),
          );
      }
      db.prepare(
        "UPDATE projects SET revision=revision+1,pos=? WHERE id=?",
      ).run(pos, id);
    } else
      db.prepare(
        "UPDATE projects SET revision=revision+1,locks=? WHERE id=?",
      ).run(JSON.stringify([...new Set(action.locks)]), id);
    return list().find((m) => m.id === id)!;
  });
}
export function previousPixels(id: number): Pixels | null {
  const s = get(id);
  if (s.pos <= 0) return null;
  const row = db
    .prepare("SELECT png FROM versions WHERE id=? AND pos=?")
    .get(id, s.pos - 1) as { png: Uint8Array } | undefined;
  return row ? decode(Buffer.from(row.png)) : null;
}
export function fingerprint() {
  const rows = db
    .prepare("SELECT id,revision,pos,locks FROM projects ORDER BY id DESC")
    .all() as { id: number; revision: number; pos: number; locks: string }[];
  return rows.map((r) => `${r.id}:${r.revision}:${r.pos}:${r.locks}`).join("|");
}
export function exported(id: number, revision?: number) {
  const s = get(id);
  if (revision !== undefined && s.revision !== revision)
    throw Error("Sürüm değişti");
  if (!inspect(s.model, s.pixels).valid)
    throw Error("Ana katmanda saydam piksel var. Önce eksik bölgeleri boya.");
  const png = encode(s.pixels);
  return {
    png,
    file: "skin-" + id + "-" + s.model + "-v" + s.revision + ".png",
  };
}
export function save(id: number, revision?: number) {
  const { png, file } = exported(id, revision),
    path = join(output, file);
  try {
    writeFileSync(path, png, { flag: "wx" });
  } catch (err) {
    if (
      (err as NodeJS.ErrnoException).code !== "EEXIST" ||
      !readFileSync(path).equals(png)
    )
      throw err;
  }
  return path;
}
