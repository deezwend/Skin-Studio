import pkg from "../package.json" with { type: "json" };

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
