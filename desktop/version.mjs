import { readFileSync, writeFileSync } from "node:fs";
import pkg from "../package.json" with { type: "json" };

export const version = pkg.version;
if (!/^\d+\.\d+\.\d+$/.test(version)) throw Error("Sürüm biçimi geçersiz");
const numeric = version.replaceAll(".", ",") + ",0";
const rewrite = (file, pattern, replacement) => {
  const raw = readFileSync(file, "utf8");
  if (!pattern.test(raw)) throw Error(file);
  const next = raw.replace(pattern, replacement);
  if (next !== raw) writeFileSync(file, next);
};
for (const file of ["desktop/Cargo.toml", "desktop/Cargo.lock"])
  rewrite(file, /(name = "skin-studio"\r?\nversion = ")[^"]+/, "$1" + version);
rewrite(
  "desktop/studio.rc",
  /((?:FILE|PRODUCT)VERSION )[\d,]+/g,
  "$1" + numeric,
);
rewrite(
  "desktop/studio.rc",
  /(VALUE "(?:File|Product)Version", ")[^"]+/g,
  "$1" + version,
);
rewrite(
  "desktop/studio.iss",
  /(AppVersion=|OutputBaseFilename=Skin-Studio-)[\d.]+/g,
  "$1" + version,
);
rewrite(
  "package-lock.json",
  /^( {2,6}"version": ")[^"]+/gm,
  (line, prefix, offset, source) =>
    offset < source.indexOf('"dependencies"') ? prefix + version : line,
);
