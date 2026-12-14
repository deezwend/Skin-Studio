import test, { after } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { createHash } from "node:crypto";
import { execFileSync, spawn } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, readdirSync, writeFileSync, mkdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { once } from "node:events";
import type { AddressInfo } from "node:net";

const installerBytes = Buffer.concat([Buffer.from("MZ"), Buffer.alloc(4096, 7)]);
const sha = (bytes: Buffer) =>
  "sha256:" + createHash("sha256").update(bytes).digest("hex");
let releaseResponse: Record<string, unknown> = {};
let releaseStatus = 200;
let releaseHeaders: Record<string, string> = {};
let assetBody = installerBytes;
let hits = 0;
let assetHits = 0;
let base = "";
const mock = createServer((req, res) => {
  if (req.url === "/releases/latest") {
    hits++;
    res.writeHead(releaseStatus, {
      "Content-Type": "application/json",
      ...releaseHeaders,
    });
    res.end(JSON.stringify(releaseResponse));
    return;
  }
  if (req.url?.startsWith("/asset/")) {
    assetHits++;
    res.writeHead(200, {
      "Content-Type": "application/octet-stream",
      "Content-Length": assetBody.length,
    });
    res.end(assetBody);
    return;
  }
  res.writeHead(404).end();
});
mock.listen(0, "127.0.0.1");
await once(mock, "listening");
base = `http://127.0.0.1:${(mock.address() as AddressInfo).port}`;
const data = mkdtempSync(join(tmpdir(), "skin-update-"));
process.env.SKIN_STUDIO_DATA = data;
process.env.SKIN_STUDIO_UPDATE_API = base + "/releases/latest";
delete process.env.SKIN_DESKTOP;
const updates = await import("../src/maintenance.ts");
after(() => {
  mock.close();
});

function setRelease(
  version: string,
  options: { digest?: string; asset?: boolean; size?: number } = {},
) {
  releaseResponse = {
    tag_name: "v" + version,
    name: "Test " + version,
    body: "Sürüm notları",
    published_at: "2026-12-15T00:00:00.000Z",
    html_url: "https://github.com/ysft1rt-art/Skin-Studio/releases/latest",
    assets:
      options.asset === false
        ? []
        : [
            {
              name: `Skin-Studio-${version}-Setup.exe`,
              size: options.size ?? installerBytes.length,
              browser_download_url: `${base}/asset/Skin-Studio-${version}-Setup.exe`,
              digest: options.digest ?? sha(installerBytes),
            },
          ],
  };
}

test("update check selects installer asset, caches and refreshes on force", async () => {
  setRelease("999.0.0");
  const first = await updates.checkUpdates();
  assert.equal(first.latest, "999.0.0");
  assert.equal(first.available, true);
  assert.equal(first.asset?.name, "Skin-Studio-999.0.0-Setup.exe");
  assert.equal(first.asset?.digest, sha(installerBytes));
  assert.equal(
    first.page,
    "https://github.com/ysft1rt-art/Skin-Studio/releases/latest",
  );
  assert.equal(first.notes, "Sürüm notları");
  const before = hits;
  const cached = await updates.checkUpdates();
  assert.equal(cached.latest, "999.0.0");
  assert.equal(cached.cached, true);
  assert.equal(hits, before);
  setRelease("1000.0.0");
  const forced = await updates.checkUpdates({ force: true });
  assert.equal(forced.latest, "1000.0.0");
  assert.equal(hits, before + 1);
  setRelease("999.0.0", { asset: false });
  const noAsset = await updates.checkUpdates({ force: true });
  assert.equal(noAsset.available, true);
  assert.equal(noAsset.asset, undefined);
});

test("update mode defaults to automatic and validates changes", () => {
  assert.equal(updates.updateMode(), "auto");
  updates.setUpdateMode("manual");
  assert.equal(updates.updateMode(), "manual");
  updates.setUpdateMode("notify");
  assert.equal(updates.updateMode(), "notify");
  updates.setUpdateMode("auto");
  assert.equal(updates.updateMode(), "auto");
  assert.throws(
    () => updates.setUpdateMode("bogus" as never),
    /kipi geçersiz/,
  );
});

test("update status and installer plan expose safe arguments", async () => {
  setRelease("999.0.0");
  await updates.checkUpdates({ force: true });
  const status = updates.updateStatus();
  assert.equal(status.mode, "auto");
  assert.equal(status.canInstall, false);
  assert.equal(status.release?.latest, "999.0.0");
  assert.equal(status.download.state, "idle");
  assert.equal(status.download.total, installerBytes.length);
  assert.equal(
    updates.isAllowedAssetUrl(
      "https://github.com/ysft1rt-art/Skin-Studio/releases/download/v1/Skin-Studio-1-Setup.exe",
      false,
    ),
    true,
  );
  assert.equal(
    updates.isAllowedAssetUrl("https://evil.example/Skin-Studio-Setup.exe", false),
    false,
  );
  assert.equal(updates.isAllowedAssetUrl(`${base}/asset/x.exe`, true), true);
  assert.equal(
    updates.isAllowedAssetUrl("http://evil.example/x.exe", true),
    false,
  );
  const plan = updates.installerPlan("999.0.0", join(data, "setup.exe"), {
    target: resolve(data, "target"),
    portable: true,
  });
  assert.ok(plan.args.includes("/VERYSILENT"));
  assert.ok(plan.args.includes("/SUPPRESSMSGBOXES"));
  assert.ok(plan.args.includes("/DIR=" + resolve(data, "target")));
  assert.ok(plan.args.includes("/PORTABLE=1"));
  assert.ok(plan.args.some((arg) => arg.startsWith("/LOG=")));
  assert.equal(plan.relaunch, undefined);
  const installed = updates.installerPlan("999.0.0", join(data, "setup.exe"), {
    target: resolve(data, "target"),
    portable: false,
  });
  assert.ok(!installed.args.includes("/PORTABLE=1"));
});

test("download verifies SHA-256, stores ready installer and reuses it", async () => {
  setRelease("999.0.0");
  await updates.checkUpdates({ force: true });
  const status = await updates.downloadUpdate();
  assert.equal(status.download.state, "ready");
  assert.equal(status.download.version, "999.0.0");
  const file = status.download.file!;
  assert.ok(resolve(file).startsWith(resolve(data, "updates")));
  assert.deepEqual(readFileSync(file), installerBytes);
  const before = assetHits;
  const again = await updates.downloadUpdate();
  assert.equal(again.download.state, "ready");
  assert.equal(assetHits, before);
  const ready = JSON.parse(
    readFileSync(join(data, "updates", "ready.json"), "utf8"),
  ) as { version: string; sha256: string; size: number };
  assert.equal(ready.version, "999.0.0");
  assert.equal(
    ready.sha256,
    createHash("sha256").update(installerBytes).digest("hex"),
  );
  assert.equal(ready.size, installerBytes.length);
  assert.throws(
    () => updates.installUpdate(),
    /yalnızca kurulu Windows masaüstü uygulamasında/,
  );
});

test("download rejects checksum, size and payload mismatches without leftovers", async () => {
  setRelease("999.0.1", { digest: "sha256:" + "0".repeat(64) });
  await updates.checkUpdates({ force: true });
  await assert.rejects(() => updates.downloadUpdate(), /SHA-256/);
  let status = updates.updateStatus();
  assert.equal(status.download.state, "error");
  assert.match(status.download.error ?? "", /SHA-256/);
  const folder = join(data, "updates", "999.0.1");
  if (existsSync(folder))
    assert.equal(
      readdirSync(folder).filter((name) => name.endsWith(".part")).length,
      0,
    );
  assert.equal(existsSync(join(folder, "Skin-Studio-999.0.1-Setup.exe")), false);

  setRelease("999.0.2", { size: installerBytes.length + 5 });
  await updates.checkUpdates({ force: true });
  await assert.rejects(() => updates.downloadUpdate(), /boyutu beklenenden farklı/);

  const bad = Buffer.from("not-an-installer");
  assetBody = bad;
  setRelease("999.0.3", { digest: sha(bad), size: bad.length });
  await updates.checkUpdates({ force: true });
  await assert.rejects(
    () => updates.downloadUpdate(),
    /geçerli bir Windows yükleyicisi değil/,
  );
  status = updates.updateStatus();
  assert.equal(status.download.state, "error");
  assetBody = installerBytes;
});

test("update check reports GitHub errors clearly", async () => {
  releaseStatus = 404;
  await assert.rejects(
    () => updates.checkUpdates({ force: true }),
    /Herkese açık bir GitHub sürümü bulunamadı/,
  );
  releaseStatus = 429;
  await assert.rejects(
    () => updates.checkUpdates({ force: true }),
    /istek sınırına ulaşıldı/,
  );
  releaseStatus = 403;
  releaseHeaders = { "x-ratelimit-remaining": "0" };
  await assert.rejects(
    () => updates.checkUpdates({ force: true }),
    /istek sınırına ulaşıldı/,
  );
  releaseStatus = 500;
  releaseHeaders = {};
  await assert.rejects(
    () => updates.checkUpdates({ force: true }),
    /denetlenemedi/,
  );
  releaseStatus = 200;
  releaseHeaders = {};
});

test(
  "PowerShell updater waits for the app, runs the installer silently and records the result",
  { skip: process.platform !== "win32" },
  async () => {
    const dir = mkdtempSync(join(tmpdir(), "skin-helper-"));
    const target = join(dir, "app dir");
    mkdirSync(target, { recursive: true });
    const fake = join(dir, "fake-installer.cmd");
    writeFileSync(
      fake,
      '@echo off\r\n> "%~dp0args.txt" echo %*\r\nexit /b 0\r\n',
    );
    const parent = spawn(process.execPath, ["-e", "setTimeout(() => {}, 400)"], {
      stdio: "ignore",
    });
    const plan = updates.installerPlan("1.2.3", fake, {
      target,
      portable: true,
      parentPid: parent.pid!,
      waitMs: 10000,
      dir,
    });
    updates.writeUpdater(plan);
    assert.ok(existsSync(plan.script));
    assert.ok(existsSync(plan.config));
    execFileSync(
      "powershell.exe",
      [
        "-NoProfile",
        "-NonInteractive",
        "-ExecutionPolicy",
        "Bypass",
        "-File",
        plan.script,
        "-Config",
        plan.config,
      ],
      { windowsHide: true, timeout: 30000 },
    );
    const result = JSON.parse(readFileSync(plan.result, "utf8")) as {
      ok: boolean;
      version: string;
      at: string;
    };
    assert.equal(result.ok, true);
    assert.equal(result.version, "1.2.3");
    assert.match(result.at, /^\d{4}-\d{2}-\d{2}T/);
    const argsText = readFileSync(join(dir, "args.txt"), "utf8");
    assert.match(argsText, /\/VERYSILENT/);
    assert.match(argsText, /"\/DIR=.*app dir"/);
    assert.match(argsText, /\/PORTABLE=1/);

    writeFileSync(fake, "@echo off\r\nexit /b 3\r\n");
    const dead = spawn(process.execPath, ["-e", "0"], { stdio: "ignore" });
    await once(dead, "exit");
    const failed = updates.installerPlan("1.2.4", fake, {
      target,
      portable: true,
      parentPid: dead.pid!,
      waitMs: 10000,
      dir,
    });
    updates.writeUpdater(failed);
    assert.throws(() =>
      execFileSync(
        "powershell.exe",
        [
          "-NoProfile",
          "-NonInteractive",
          "-ExecutionPolicy",
          "Bypass",
          "-File",
          failed.script,
          "-Config",
          failed.config,
        ],
        { windowsHide: true, timeout: 30000 },
      ),
    );
    const failure = JSON.parse(readFileSync(failed.result, "utf8")) as {
      ok: boolean;
      error: string;
    };
    assert.equal(failure.ok, false);
    assert.match(failure.error, /Kurulum kodu: 3/);
  },
);
