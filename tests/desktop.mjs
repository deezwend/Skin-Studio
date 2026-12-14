import { execFileSync } from "node:child_process";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { resolve, join } from "node:path";
import { mkdirSync, mkdtempSync, readFileSync, existsSync } from "node:fs";
import assert from "node:assert/strict";
mkdirSync("test-output", { recursive: true });
const dir = mkdtempSync(resolve("test-output/installed-"));
const profile = mkdtempSync(resolve("test-output/agent-profile-"));
const run = (exe, args) =>
  execFileSync(exe, args, {
    windowsHide: true,
    timeout: 60000,
    env: { ...process.env, SKIN_STUDIO_PROFILE: profile },
  });
run(resolve("release/Skin-Studio-0.3.0-Setup.exe"), [
  "/VERYSILENT",
  "/SUPPRESSMSGBOXES",
  "/NORESTART",
  "/PORTABLE=1",
  "/TASKS=codex,antigravity",
  "/DIR=" + dir,
]);
assert.equal(existsSync(join(dir, "unins000.exe")), false);
for (const f of [
  "Skin Studio.exe",
  "node.exe",
  "src/web.mjs",
  "src/mcp.mjs",
  "DESIGN.md",
  "CONNECT.md",
  "src/connect.mjs",
  "setup-mcp.mjs",
  "dist/index.html",
]) {
  assert.deepEqual(
    readFileSync(join(dir, f)),
    readFileSync(join("release/app", f)),
  );
}
const cmd = (...args) =>
  JSON.parse(
    run(join(dir, "node.exe"), [
      join(dir, "src/connect.mjs"),
      ...args,
    ]).toString(),
  );
assert.equal(cmd("status", "codex").state, "configured");
assert.equal(cmd("test", "antigravity").tools, 13);
assert.equal(cmd("status", "claude").state, "missing");
assert.equal(
  JSON.parse(
    run(join(dir, "node.exe"), [
      join(dir, "setup-mcp.mjs"),
      "connect",
      "cursor",
    ]).toString(),
  ).tools,
  13,
);
assert.equal(cmd("remove", "cursor").state, "missing");
assert.equal(cmd("remove", "codex").state, "missing");
assert.equal(cmd("remove", "antigravity").state, "missing");
run(join(dir, "Skin Studio.exe"), ["--smoke-test"]);
const client = new Client({ name: "desktop-test", version: "1" });
try {
  await client.connect(
    new StdioClientTransport({
      command: join(dir, "node.exe"),
      args: [join(dir, "src/mcp.mjs")],
    }),
  );
  assert.equal((await client.listTools()).tools.length, 13);
  const list = await client.callTool({ name: "list_projects", arguments: {} });
  assert.equal(JSON.parse(list.content[0].text).projects[0].name, "Mor Gece");
  const result = await client.callTool({
    name: "design_layer",
    arguments: {
      id: 1,
      revision: 1,
      edit: { action: "asset", asset: "varsity" },
    },
  });
  assert.equal(JSON.parse(result.content[0].text).sheets[1].key, 2);
  const guide = await client.callTool({
    name: "get_design_guide",
    arguments: {},
  });
  assert.match(guide.content[0].text, /design_layer/);
  const png = await client.callTool({
    name: "export_skin",
    arguments: { id: 1, revision: 2 },
  });
  assert.equal(png.content[1].mimeType, "image/png");
  console.log("Installer, WebView2, bundled MCP, layers and export OK");
} finally {
  await client.close();
}
