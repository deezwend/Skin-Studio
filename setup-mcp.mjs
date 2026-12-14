import { mkdirSync, writeFileSync, existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
if (process.argv.length > 2) {
  await import("./src/connect.ts");
} else {
  const root = import.meta.dirname;
  const command = process.execPath.replaceAll("\\", "/");
  const script = join(root, "src", "mcp.ts").replaceAll("\\", "/");
  const json =
    JSON.stringify(
      { mcpServers: { "skin-studio": { command, args: [script] } } },
      null,
      2,
    ) + "\n";
  const toml =
    "[mcp_servers.skin-studio]\ncommand = " +
    JSON.stringify(command) +
    "\nargs = " +
    JSON.stringify([script]) +
    "\n";
  for (const [file, body] of [
    [".mcp.json", json],
    [".agents/mcp_config.json", json],
    [".codex/config.toml", toml],
  ]) {
    const path = join(root, file);
    if (existsSync(path)) {
      if (readFileSync(path, "utf8") !== body) {
        console.warn("Dosya korunuyor. Elle birleştir:", path, body);
        process.exitCode = 1;
      }
      continue;
    }
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, body, { flag: "wx" });
    console.log("Oluşturuldu", path);
  }
}
