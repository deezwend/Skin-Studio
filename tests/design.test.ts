import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import {
  assetPixels,
  baseSheet,
  composite,
  design,
  effect,
  styles,
  library,
  type Asset,
  type Effect,
} from "../src/design.ts";
import {
  inspect,
  offset,
  rect,
  hex,
  empty,
  surfaces,
  each,
} from "../src/skin.ts";
import { preset } from "../src/preset.ts";
const body = { part: "body", layer: "base", face: "front" } as const;
for (const model of ["classic", "slim"] as const) {
  test(
    model + " all assets draw inside surfaces and can be hidden losslessly",
    () => {
      const p = preset(model),
        indices = new Set<number>();
      for (const r of surfaces(model)) each(r, (i) => indices.add(i));
      for (const id of Object.keys(library) as Asset[]) {
        const a = assetPixels(model, id);
        assert.ok(
          a.some((v) => v),
          id,
        );
        for (let i = 0; i < a.length; i += 4)
          if (a[i + 3]) assert.ok(indices.has(i));
        const sheets = design(
          model,
          [baseSheet(p)],
          [],
          { action: "asset", asset: id },
          2,
        );
        const merged = composite(sheets);
        assert.ok(inspect(model, merged).valid);
        assert.notDeepEqual(p, merged, id);
        sheets[1].visible = false;
        assert.deepEqual(composite(sheets), p);
      }
    },
  );
  test(
    model + " all effects preserve alpha, hidden areas and unrelated faces",
    () => {
      const p = preset(model),
        r = rect(model, body),
        selected = new Set<number>();
      each(r, (i) => selected.add(i));
      for (const style of Object.keys(styles) as Effect["style"][]) {
        const args = { ...body, style, strength: 80, seed: 32 };
        const out = effect(model, p, args);
        assert.deepEqual(out, effect(model, p, args));
        assert.notDeepEqual(out, p);
        for (let i = 0; i < p.length; i++) {
          if (i % 4 === 3 || !selected.has(i - (i % 4)))
            assert.equal(p[i], out[i]);
        }
        assert.deepEqual(effect(model, empty(), args), empty());
      }
    },
  );
}
test("stack respects opacity, isolation, ordering, locks and opacity cutouts", () => {
  const model = "classic",
    p = preset(model);
  const outer = offset(rect(model, { ...body, layer: "outer" }), 2, 3);
  assert.ok(p[outer + 3] > 0);
  const sheets = design(
    model,
    [baseSheet(p)],
    [],
    { action: "asset", asset: "varsity" },
    2,
  );
  assert.equal(composite(sheets)[outer + 3], 0);
  assert.throws(() =>
    design(
      model,
      sheets,
      ["body"],
      { action: "settings", key: 2, visible: false },
      3,
    ),
  );
  const active = design(
    model,
    sheets,
    [],
    { action: "add", name: "detail" },
    4,
  );
  const marked = design(
    model,
    active,
    [],
    {
      action: "paint",
      key: 4,
      ops: [{ ...body, op: "fill", color: "#ff0000" }],
    },
    5,
  );
  const i = offset(rect(model, body), 3, 3);
  assert.equal(hex(composite(marked), i), "#ff0000");
  assert.deepEqual(p, marked[0].pixels);
  const blended = design(
    model,
    marked,
    [],
    { action: "settings", key: 4, opacity: 50 },
    6,
  );
  assert.notEqual(hex(composite(blended), i), "#ff0000");
  const moved = design(model, marked, [], { action: "down", key: 4 }, 7);
  assert.equal(hex(composite(moved), i), hex(composite(sheets), i));
  assert.throws(() =>
    design(model, moved, [], { action: "remove", key: 0 }, 8),
  );
});
test("stdio and storage: legacy project, guide, sheets, reload, locked history, branching and export", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "skin-studio-layers-"));
  t.after(() => {
    try {
      rmSync(dir, { recursive: true, force: true });
    } catch {}
  });
  process.env.SKIN_STUDIO_DATA = dir;
  const db = await import("../src/store.ts");
  const { id } = db.create("Test", "slim");
  const client = new Client({ name: "test", version: "1" });
  await client.connect(
    new StdioClientTransport({
      command: process.execPath,
      args: [resolve("src/mcp.ts")],
      env: { SKIN_STUDIO_DATA: dir },
    }),
  );
  t.after(() => client.close());
  async function call(name: string, args: Record<string, unknown> = {}) {
    const r = await client.callTool({ name, arguments: args });
    const text = (r.content as { text: string }[])[0].text;
    assert.ok(!r.isError, text);
    return name === "get_design_guide" ? text : JSON.parse(text);
  }
  assert.match(await call("get_design_guide"), /design_layer/);
  assert.equal((await call("list_assets")).library.length, Object.keys(library).length);
  const prompts = await client.listPrompts();
  assert.equal(prompts.prompts.length, 4);
  const added = await call("design_layer", {
    id,
    revision: 1,
    edit: { action: "asset", asset: "knit" },
  });
  assert.equal(added.sheets[1].key, 2);
  assert.equal(added.sheets[1].cut, undefined);
  const art = db.get(id);
  assert.deepEqual(art.pixels, composite(art.stack));
  await call("design_layer", {
    id,
    revision: 2,
    edit: {
      action: "effect",
      key: 2,
      effect: { ...body, style: "metal", strength: 45 },
    },
  });
  assert.notDeepEqual(art.pixels, db.get(id).pixels);
  await call("apply_operations", {
    id,
    revision: 3,
    key: 2,
    operations: [
      { ...body, op: "pixels", points: [{ x: 2, y: 2, color: "#fedcba" }] },
    ],
  });
  assert.equal(
    (await call("read_face", { id, key: 2, ...body })).rows[2][2],
    "#fedcba",
  );
  assert.notEqual(
    (await call("read_face", { id, key: 0, ...body })).rows[2][2],
    "#fedcba",
  );
  db.update(id, 4, { locks: ["body"] });
  assert.throws(() => db.update(id, 5, "undo"));
  db.update(id, 5, { locks: [] });
  db.update(id, 6, "undo");
  db.update(id, 7, "redo");
  const exported = db.save(id, 8);
  assert.deepEqual(db.decode(readFileSync(exported)), db.get(id).pixels);
  db.update(id, 8, "undo");
  db.update(id, 9, { action: "remove", key: 2 });
  assert.equal(db.get(id).stack.length, 1);
  assert.throws(() => db.update(id, 10, "redo"));
  db.update(id, 10, "undo");
  assert.equal(db.get(id).stack.length, 2);
  // Test compose_skin atomic batch pipeline + group effects + symmetry + contact sheet
  const composed = await client.callTool({
    name: "compose_skin",
    arguments: {
      id,
      steps: [
        { action: "asset", asset: "hoodie", color: "#2d5a27" },
        {
          action: "effect",
          key: "last",
          effect: {
            part: "clothing",
            layer: "base",
            style: "autoShade",
            strength: 50,
          },
        },
        {
          action: "paint",
          key: "last",
          symmetry: true,
          ops: [
            {
              part: "rightArm",
              face: "front",
              layer: "outer",
              op: "pixels",
              points: [{ x: 0, y: 1, color: "#ffee00" }],
            },
          ],
        },
      ],
    },
  });
  assert.ok(!composed.isError);
  const cContent = composed.content as { type: string; text?: string; data?: string }[];
  const cMeta = JSON.parse(cContent[0].text!);
  assert.equal(cMeta.sheets.length, 3);
  assert.equal(cContent[1].type, "image");
  const lastKey = cMeta.sheets[2].key;
  const leftArmFace = await call("read_face", {
    id,
    key: lastKey,
    part: "leftArm",
    face: "front",
    layer: "outer",
  });
  assert.equal(leftArmFace.rows[1][leftArmFace.r.w - 1], "#ffee00");
  // Contact sheet render via render_skin
  const cs = await client.callTool({
    name: "render_skin",
    arguments: { id, contactSheet: true },
  });
  assert.ok(!cs.isError);
  assert.equal((cs.content as unknown[]).length, 2);
});
