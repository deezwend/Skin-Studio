import { PNG } from "pngjs";
import { writeFileSync } from "node:fs";
const img = new PNG({ width: 128, height: 128 });
for (let y = 0; y < 128; y++)
  for (let x = 0; x < 128; x++) {
    const dx = Math.abs(x - 64),
      dy = y - 64;
    if (dx > 56 || Math.abs(dy) > 63 - dx * 0.55) continue;
    const rgb =
      dy < -dx * 0.55
        ? [167, 133, 255]
        : x < 64
          ? [118, 73, 237]
          : [80, 48, 186];
    if (dx >= 20 && dx <= 37 && dy + dx * 0.55 >= 25 && dy + dx * 0.55 < 42)
      rgb.fill(255);
    img.data.set([...rgb, 255], (x + y * 128) * 4);
  }
const png = PNG.sync.write(img),
  head = Buffer.alloc(22);
head.set([0, 0, 1, 0, 1, 0, 128, 128, 0, 0, 1, 0, 32, 0]);
head.writeUInt32LE(png.length, 14);
head.writeUInt32LE(22, 18);
writeFileSync(
  new URL("studio.ico", import.meta.url),
  Buffer.concat([head, png]),
);
