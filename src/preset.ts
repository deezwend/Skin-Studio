import { surfaces, each, empty, rgba, type Model } from "./skin.ts";
const colors: Record<string, string> = {
  n: "181528",
  k: "242039",
  d: "322b4b",
  h: "493759",
  j: "675071",
  s: "f1ac8d",
  S: "ffcfab",
  t: "cb7f75",
  w: "fffbff",
  e: "8350db",
  a: "be91ff",
  p: "7540d5",
  P: "9955fc",
  l: "b67bff",
  v: "5228a3",
  b: "3d207e",
  u: "dad6f6",
  g: "a39ec4",
  z: "626080",
};
const face = [
  "kkdhhddk",
  "dhjjhhdd",
  "kdhhdddk",
  "ddtdktdk",
  "tnnSSnnt",
  "SwpSSpwS",
  "sSSSSSSs",
  "tsSSSSst",
];
const fringe = [
  "kddkkhdk",
  "khhj.dhd",
  "dhhdd.dh",
  "kd.d..dk",
  "d......d",
  "........",
  "........",
  "........",
];
const hoodie = [
  "bvnttnvb",
  "vpvnnvpv",
  "ppvvvvpp",
  "PpPppPpP",
  "lpPPPPpl",
  "pPPPPPPp",
  "pPppppPp",
  "ppvvvvpp",
  "vpPPPPpv",
  "vpPPPPpv",
  "bvvvvvvb",
  "knkkkknk",
];
const star = [
  "........",
  "...a....",
  "...w....",
  "..awa...",
  "awwwwwa.",
  "..awa...",
  "...w....",
  "...a....",
  ".....a..",
  "........",
  "........",
  "........",
];
export function preset(model: Model, blank = false) {
  const p = empty();
  for (const r of surfaces(model))
    each(r, (i, x, y) => {
      const { part, face: f, w } = r,
        front = f === "front",
        back = f === "back",
        top = f === "top",
        outer = r.layer === "outer";
      const q = part.startsWith("left") ? w - 1 - x : x;
      const edge = x === 0 || x === w - 1;
      const n = (x * 29 + y * 53 + x * y * 7) % 11;
      let c = ".";
      if (blank) c = outer ? "." : "u";
      else if (part === "head") {
        if (outer) {
          if (front) c = fringe[y][x];
          else if (top)
            c = x === 3 || x === 4 ? "k" : n < 2 ? "h" : n < 6 ? "d" : "k";
          else if (f !== "bottom") {
            const a = f === "right" ? x : 7 - x;
            if (!back && ((y === 2 && a >= 3 && a < 5) || (y < 3 && a === 3)))
              c = "n";
            else if (!back && y >= 3 && y <= 6 && a >= 2 && a <= 5)
              c = [".kk.", "kPlk", "kppk", ".nn."][y - 3][a - 2];
            else if (y < 2 || (y < 4 && n < 5)) c = n < 6 ? "d" : "k";
            else if (y === 7 && x > 0 && x < 7) c = "v";
          }
        } else if (front) c = face[y][x];
        else if (f === "bottom") c = edge ? "k" : "s";
        else
          c =
            !top && y >= 6
              ? n < 5
                ? "k"
                : "n"
              : n < 2
                ? "h"
                : n < 6
                  ? "d"
                  : "k";
      } else if (part === "body") {
        if (outer) {
          if (front && [2, 5].includes(x) && y > 1 && y < 6)
            c = y === 5 ? "g" : "w";
          if (front && y === 8 && x > 1 && x < 6) c = "l";
          if (back) c = star[y][x];
          if (y < 2 && !front && f !== "bottom") c = y ? "v" : "l";
        } else
          c = front
            ? hoodie[y][x]
            : top
              ? "l"
              : f === "bottom"
                ? "n"
                : y > 9
                  ? "b"
                  : edge
                    ? "v"
                    : n < 4
                      ? "p"
                      : "P";
      } else if (part.endsWith("Arm")) {
        if (outer) {
          if (y === 4) c = "u";
          if (y === 5) c = "l";
          if (y === 9) c = "b";
        } else
          c = top
            ? "l"
            : f === "bottom"
              ? "s"
              : y >= 10
                ? edge
                  ? "s"
                  : "S"
                : y === 0
                  ? "l"
                  : y === 8
                    ? "v"
                    : y >= 6
                      ? n < 4
                        ? "d"
                        : "k"
                      : q === 0
                        ? "p"
                        : n < 6
                          ? "P"
                          : "p";
      } else {
        if (outer) {
          if (y === 8) c = q === 0 ? "p" : "k";
          if (y === 10) c = front ? "w" : q === 1 ? "P" : "u";
        } else
          c =
            f === "bottom"
              ? "g"
              : top
                ? "k"
                : y === 11
                  ? "g"
                  : y === 10
                    ? "w"
                    : y === 9
                      ? "p"
                      : q === 0 && y < 7
                        ? "d"
                        : y === 5 && q === 1
                          ? "h"
                          : y === 7 || q === 3
                            ? "n"
                            : n < 4
                              ? "d"
                              : "k";
      }
      if (c !== ".") p.set(rgba("#" + colors[c]), i);
    });
  return p;
}
