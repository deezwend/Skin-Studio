import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { mkdtempSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { execFileSync } from "node:child_process";

import pkg from "../package.json" with { type: "json" };
const tmp = () => mkdtempSync(join(tmpdir(), "skin-release-"));
const data = tmp();
process.env.SKIN_STUDIO_DATA = data;
const { release } = await import("../src/maintenance.ts");
const db = await import("../src/store.ts");
const { migrate, daily } = await import("../src/database.ts");
test("failed composition leaves no orphan", () => {
  const before = db.list();
  assert.throws(() =>
    db.compose({
      create: { name: "Test", model: "classic" },
      steps: [{ action: "remove", key: 1 }],
    }),
  );
  assert.deepEqual(db.list(), before);
});
test("WAL migration preserves colliding IDs, layers, locks and redo. Retry is safe", () => {
  const legacy = tmp();
  const local = db.create("Own", "classic");
  const png = db.encode(db.get(local.id).pixels);
  const old = new DatabaseSync(join(legacy, "studio.sqlite"));
  old.exec(`PRAGMA journal_mode=WAL;
 CREATE TABLE projects(id INTEGER PRIMARY KEY,name TEXT,model TEXT,revision INTEGER,pos INTEGER,last INTEGER,locks TEXT);
 CREATE TABLE versions(id INTEGER,pos INTEGER,png BLOB,PRIMARY KEY(id,pos));
 CREATE TABLE artwork(id INTEGER,pos INTEGER,stack TEXT NOT NULL,PRIMARY KEY(id,pos));
 INSERT INTO projects VALUES(1,'Old','classic',6,0,1,'["head"]');`);
  for (let i = 0; i < 2; i++)
    old.prepare("INSERT INTO versions VALUES(1,?,?)").run(i, png);
  old
    .prepare("INSERT INTO artwork VALUES(1,1,?)")
    .run(
      JSON.stringify([
        {
          key: 0,
          name: "Base",
          visible: true,
          opacity: 100,
          png: png.toString("base64"),
        },
      ]),
    );
  mkdirSync(join(legacy, "exports"));
  writeFileSync(join(legacy, "exports", "A.png"), png);
  assert.equal(migrate(legacy), 1);
  assert.equal(migrate(legacy), 0);
  const row = db.list()[0];
  assert.notEqual(row.id, 1);
  assert.equal(row.revision, 6);
  assert.equal(row.redo, true);
  assert.deepEqual(row.locks, ["head"]);
  assert.equal(db.get(local.id).name, "Own");
  db.update(row.id, 6, "redo");
  assert.equal(db.get(row.id).stack[0].name, "Base");
  assert.equal(old.prepare("SELECT revision FROM projects").get()?.revision, 6);
  assert.deepEqual(readFileSync(join(data, "exports", "A.png")), png);
  old.close();
});
test("recover a layered version as a new project, archive, delete, restore without overwriting", () => {
  const { id } = db.create("Original", "slim");
  db.update(id, 1, { action: "asset", asset: "varsity" });
  const copy = db.organize(id, 2, "duplicate", undefined, 1)!;
  assert.deepEqual(db.get(copy).stack, db.get(id).stack);
  db.organize(copy, 1, "rename", "Copy");
  assert.throws(() => db.organize(copy, 1, "archive"));
  db.organize(copy, 2, "archive");
  assert.throws(() => db.get(copy));
  assert.equal(db.list(true)[0].id, copy);
  const backup = db.snapshot("manual");
  db.organize(copy, 3, "delete");
  assert.equal(db.list(true).length, 0);
  assert.throws(() => db.restore("../studio.sqlite"));
  const before = db.list().length;
  assert.equal(db.restore(backup), before + 1);
  assert.equal(db.list().length, before * 2);
  assert.equal(db.list(true)[0].name, "Copy");
  assert.equal(db.get(id).name, "Original");
  daily();
  daily();
  assert.equal(
    db.snapshots().filter((x) => x.name.startsWith("daily")).length,
    1,
  );
});
test("undo is bounded and stops at retained start", () => {
  const { id } = db.create("History", "classic");
  for (let i = 0; i < 103; i++) db.update(id, i + 1, []);
  assert.equal(db.timeline(id).frames.length, 101);
  for (let i = 0; i < 100; i++) db.update(id, undefined, "undo");
  assert.equal(db.get(id).undo, false);
  assert.throws(() => db.update(id, undefined, "undo"));
  assert.equal(db.previousPixels(id), null);
});
test("upgrade snapshots before use and preserves preferences", () => {
  db.setSetting("release", "0.4.0");
  db.setSetting("theme", "ocean");
  execFileSync(process.execPath, ["src/database.ts"], { windowsHide: true });
  assert.equal(db.setting("release"), pkg.version);
  assert.equal(db.setting("theme"), "ocean");
  assert.ok(db.snapshots().some((f) => f.name.startsWith("upgrade-")));
});
test("release metadata and stable comparison", () => {
  assert.equal(release("v" + pkg.version).available, false);
  assert.equal(release("v999.0.0").available, true);
  assert.throws(() => release("dev"));
  for (const f of [
    "desktop/Cargo.toml",
    "desktop/studio.iss",
    "desktop/studio.rc",
  ])
    assert.ok(readFileSync(resolve(f), "utf8").includes(pkg.version));
  assert.equal(
    JSON.parse(readFileSync("package-lock.json", "utf8")).version,
    pkg.version,
  );
});
