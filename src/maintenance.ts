import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { root, custom } from "./paths.ts";
import pkg from "../package.json" with { type: "json" };

export const vault =
  process.platform === "win32" &&
  process.env.SKIN_DESKTOP === "1" &&
  !custom &&
  !process.env.MINESKIN_API_BASE;
export function credential(
  action: "status" | "write" | "read" | "forget",
  key = "",
) {
  if (!vault) throw Error("Windows kimlik bilgileri deposu kullanılamıyor");
  try {
    return execFileSync(
      join(root, "Skin Studio.exe"),
      ["--credential", action],
      { input: key, windowsHide: true, timeout: 5000, encoding: "utf8" },
    );
  } catch {
    throw Error(
      "MineSkin anahtarı için Windows Kimlik Bilgileri Yöneticisi açılamadı",
    );
  }
}
export function release(tag: string) {
  const latest = /^v?(\d+\.\d+\.\d+)$/.exec(tag)?.[1];
  if (!latest) throw Error("Yayın sürümü okunamadı");
  const parts = latest.split(".").map(Number);
  const delta = pkg.version
    .split(".")
    .map((n, i) => parts[i] - Number(n))
    .find((d) => d !== 0);
  return { latest, available: (delta ?? 0) > 0 };
}
export async function checkUpdates() {
  const res = await fetch(
    "https://api.github.com/repos/ysft1rt-art/Skin-Studio/releases/latest",
    {
      headers: { "User-Agent": "SkinStudio/" + pkg.version },
      signal: AbortSignal.timeout(8000),
    },
  );
  if (res.status === 404)
    throw Error("Herkese açık bir GitHub sürümü bulunamadı.");
  if (!res.ok) throw Error("Güncelleme denetlenemedi. Daha sonra tekrar dene.");
  return release(((await res.json()) as { tag_name: string }).tag_name);
}
