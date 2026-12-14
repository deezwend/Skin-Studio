export type ToneMode = "standard" | "skin" | "hair";

export type RGB = [number, number, number];

export type ColorRamp = {
  highlight: string;
  light: string;
  base: string;
  shadow: string;
  deep: string;
};

const clamp = (v: number, lo: number, hi: number) =>
  v < lo ? lo : v > hi ? hi : v;

export function hexToRgb(c: string): RGB {
  const clean = c.startsWith("#") ? c.slice(1) : c;
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

export function rgbToHex(rgb: readonly number[]): string {
  return (
    "#" +
    rgb
      .slice(0, 3)
      .map((v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, "0"))
      .join("")
  );
}

export function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b),
    min = Math.min(r, g, b);
  let h = 0,
    s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    h =
      max === r
        ? (g - b) / d + (g < b ? 6 : 0)
        : max === g
          ? (b - r) / d + 2
          : (r - g) / d + 4;
    h /= 6;
  }
  return [h, s, l];
}

export function hslToRgb(h: number, s: number, l: number): RGB {
  h = ((h % 1) + 1) % 1;
  s = clamp(s, 0, 1);
  l = clamp(l, 0, 1);
  if (s === 0) {
    const v = Math.round(l * 255);
    return [v, v, v];
  }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const hue = (t: number) => {
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  return [
    Math.round(hue(h + 1 / 3) * 255),
    Math.round(hue(h) * 255),
    Math.round(hue(h - 1 / 3) * 255),
  ];
}

function shortestHueDelta(from: number, to: number): number {
  let d = ((to - from) % 1 + 1) % 1;
  if (d > 0.5) d -= 1;
  return d;
}

/**
 * Pixel-art hue-shifted tonal adjustment.
 * - Darkening shifts hue toward cool violet/blue (or warm rose-terracotta for skin)
 *   and modestly boosts saturation so shadows stay rich instead of grey/muddy.
 * - Lightening shifts hue toward warm sunlight yellow/peach with clean highlight lift.
 */
export function shiftTone(
  rgb: readonly number[],
  amount: number,
  mode: ToneMode = "standard",
): RGB {
  if (Math.abs(amount) < 1e-4) {
    return [
      clamp(Math.round(rgb[0]), 0, 255),
      clamp(Math.round(rgb[1]), 0, 255),
      clamp(Math.round(rgb[2]), 0, 255),
    ];
  }
  const n = clamp(amount, -0.95, 0.95);
  const [h, s, l] = rgbToHsl(rgb[0], rgb[1], rgb[2]);

  // Preserve clean neutral greys/whites/blacks without garish tinting.
  const chromaScale = clamp((s - 0.04) / 0.16, 0, 1);

  let nextL: number;
  if (n < 0) {
    nextL = l * (1 + n * 0.85);
  } else {
    nextL = l + (1 - l) * n * 0.78;
  }

  let nextH = h;
  let nextS = s;

  if (mode === "skin") {
    // Skin shadows warm slightly toward reddish-rose/plum (hue ~0.97 / 350deg) so faces never look ashy.
    // Skin highlights lift slightly warmer/peachier (hue ~0.09 / 32deg) with slightly softer saturation.
    const targetHue = n < 0 ? 0.975 : 0.095;
    const shiftStrength = Math.abs(n) * (n < 0 ? 0.22 : 0.14) * chromaScale;
    nextH = h + shortestHueDelta(h, targetHue) * shiftStrength;
    nextS =
      n < 0
        ? clamp(s + Math.abs(n) * 0.16 * (0.3 + 0.7 * chromaScale), 0, 0.88)
        : clamp(s * (1 - n * 0.18), 0, 1);
  } else if (mode === "hair") {
    // Hair shadows push slightly cooler/deeper violet-blue (0.68), highlights push subtly warmer (0.11).
    const targetHue = n < 0 ? 0.68 : 0.11;
    const shiftStrength = Math.abs(n) * (n < 0 ? 0.18 : 0.14) * chromaScale;
    nextH = h + shortestHueDelta(h, targetHue) * shiftStrength;
    nextS =
      n < 0
        ? clamp(s + Math.abs(n) * 0.12 * chromaScale, 0, 0.92)
        : clamp(s * (1 - n * 0.1), 0, 1);
  } else {
    // Standard clothing/material hue-shift: cool indigo shadow (~0.69), warm sun highlight (~0.13).
    const targetHue = n < 0 ? 0.69 : 0.13;
    const shiftStrength = Math.abs(n) * (n < 0 ? 0.19 : 0.15) * chromaScale;
    nextH = h + shortestHueDelta(h, targetHue) * shiftStrength;
    nextS =
      n < 0
        ? clamp(s + Math.abs(n) * 0.14 * chromaScale, 0, 0.95)
        : clamp(s * (1 - n * 0.12), 0, 1);
  }

  return hslToRgb(nextH, nextS, nextL);
}

export function buildRamp(hexColor: string, mode: ToneMode = "standard"): ColorRamp {
  const rgb = hexToRgb(hexColor);
  return {
    highlight: rgbToHex(shiftTone(rgb, mode === "skin" ? 0.26 : 0.32, mode)),
    light: rgbToHex(shiftTone(rgb, mode === "skin" ? 0.12 : 0.15, mode)),
    base: rgbToHex(rgb),
    shadow: rgbToHex(shiftTone(rgb, mode === "skin" ? -0.18 : -0.22, mode)),
    deep: rgbToHex(shiftTone(rgb, mode === "skin" ? -0.35 : -0.42, mode)),
  };
}

export function blendRgb(a: readonly number[], b: readonly number[], t: number): RGB {
  const k = clamp(t, 0, 1);
  return [
    Math.round(a[0] + (b[0] - a[0]) * k),
    Math.round(a[1] + (b[1] - a[1]) * k),
    Math.round(a[2] + (b[2] - a[2]) * k),
  ];
}
