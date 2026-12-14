import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { join } from "node:path";
import { mkdirSync, writeFileSync, readFileSync } from "node:fs";
const client = new Client({ name: "skin-studio-cli", version: "0.1.0" });
const [name = "list_projects", input = "{}"] = process.argv.slice(2);
try {
  await client.connect(
    new StdioClientTransport({
      command: process.execPath,
      args: [join(import.meta.dirname, "src/mcp.ts")],
      env: process.env.SKIN_STUDIO_DATA
        ? { SKIN_STUDIO_DATA: process.env.SKIN_STUDIO_DATA }
        : {},
    }),
  );
  if (name === "tools") {
    console.log(JSON.stringify((await client.listTools()).tools, null, 2));
  } else {
    const args = JSON.parse(input === "-" ? readFileSync(0, "utf8") : input);
    const res = await client.callTool({ name, arguments: args });
    if (res.isError) process.exitCode = 1;
    for (const [i, item] of res.content.entries()) {
      if (item.type === "text") console.log(item.text);
      if (item.type === "image" && name === "render_skin") {
        const dir = join(
          process.env.SKIN_STUDIO_DATA ||
            join(import.meta.dirname, "studio-data"),
          "previews",
        );
        mkdirSync(dir, { recursive: true });
        const path = join(
          dir,
          "skin-" + Number(args.id) + "-" + Date.now() + "-" + i + ".png",
        );
        writeFileSync(path, Buffer.from(item.data, "base64"), { flag: "wx" });
        console.log(path);
      }
    }
  }
} finally {
  await client.close();
}
