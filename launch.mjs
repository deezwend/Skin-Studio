import { spawn } from "node:child_process";
const url = "http://127.0.0.1:" + (process.env.SKIN_PORT || 37164);
async function running() {
  try {
    const r = await fetch(url + "/api", {
      signal: AbortSignal.timeout(1500),
      redirect: "error",
    });
    const data = await r.json();
    return Array.isArray(data) && data[0]?.model && data[0]?.revision;
  } catch {
    return false;
  }
}
if (!(await running())) await import("./src/web.ts");
if (await running())
  spawn("explorer.exe", [url], { stdio: "ignore", windowsHide: true }).unref();
