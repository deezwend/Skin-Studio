import { render, type Hit, type View } from "./render.ts";
import {
  surfaces,
  offset,
  hex,
  type Pixels,
  type Rect,
  type Model,
} from "./skin.ts";
export function draw(
  canvas: HTMLCanvasElement,
  model: Model,
  p: Pixels,
  view: View,
  flat: boolean,
  dark = false,
) {
  const { width, height } = view;
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;
  if (!flat) {
    const { data, hit } = render(model, p, view);
    ctx.putImageData(
      new ImageData(new Uint8ClampedArray(data), width, height),
      0,
      0,
    );
    return hit;
  }
  const scale = (Math.min(width, height) / 72) * (view.zoom ?? 1);
  const x0 = (width - scale * 64) / 2 + (view.panX ?? 0),
    y0 = (height - scale * 64) / 2 + (view.panY ?? 0);
  const rects = surfaces(model).filter(
    (r) =>
      !view.hidden?.includes(r.part) &&
      !(r.layer === "outer" && view.hideOuter),
  );
  ctx.translate(x0, y0);
  ctx.scale(scale, scale);
  for (const r of rects) {
    sheet(ctx, p, r, r.u, r.v, dark);
    ctx.lineWidth = 0.15;
    ctx.strokeStyle = dark ? "#8d75ff" : "#6e62ba";
    ctx.strokeRect(r.u, r.v, r.w, r.h);
  }
  return (x: number, y: number): Hit | undefined => {
    const u = Math.floor((x - x0) / scale),
      v = Math.floor((y - y0) / scale);
    const r = rects.find(
      (r) => u >= r.u && u < r.u + r.w && v >= r.v && v < r.v + r.h,
    );
    return r ? { r, x: u - r.u, y: v - r.v } : undefined;
  };
}
function sheet(
  ctx: CanvasRenderingContext2D,
  p: Pixels,
  r: Rect,
  u = 0,
  v = 0,
  dark = false,
) {
  const c1 = dark ? "#232333" : "#e3e3ef";
  const c2 = dark ? "#1b1b28" : "#f7f7fb";
  for (let y = 0; y < r.h; y++)
    for (let x = 0; x < r.w; x++) {
      const i = offset(r, x, y);
      if (p[i + 3] < 255) {
        ctx.fillStyle = (x + y) % 2 ? c1 : c2;
        ctx.fillRect(u + x, v + y, 1, 1);
      }
      ctx.fillStyle = hex(p, i);
      ctx.fillRect(u + x, v + y, 1.01, 1.01);
    }
}
export function preview(
  node: HTMLCanvasElement,
  {
    p,
    r,
    grid = false,
    dark = false,
  }: { p: Pixels; r: Rect; grid?: boolean; dark?: boolean },
) {
  function paint({
    p,
    r,
    grid = false,
    dark = false,
  }: {
    p: Pixels;
    r: Rect;
    grid?: boolean;
    dark?: boolean;
  }) {
    node.width = r.w * 32;
    node.height = r.h * 32;
    const c = node.getContext("2d")!;
    c.scale(32, 32);
    sheet(c, p, r, 0, 0, dark);
    if (grid) {
      c.lineWidth = 0.04;
      c.strokeStyle = dark ? "#ffffff28" : "#ffffff50";
      for (let x = 0; x < r.w; x++)
        for (let y = 0; y < r.h; y++) c.strokeRect(x, y, 1, 1);
    }
  }
  paint({ p, r, grid, dark });
  return { update: paint };
}
