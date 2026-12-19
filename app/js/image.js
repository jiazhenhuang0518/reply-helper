// 截图 → 压缩、长图切段 → data URL 数组
import { sliceRects } from "./core.js";

const MAX_W = 1080;

async function load(file) {
  if (globalThis.createImageBitmap) {
    try { return await createImageBitmap(file); } catch {}
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

export async function fileToSlices(file) {
  const img = await load(file);
  const iw = img.width, ih = img.height;
  if (!iw || !ih) throw new Error("这张图打不开");
  const scale = Math.min(1, MAX_W / iw);
  const w = Math.round(iw * scale), h = Math.round(ih * scale);
  const out = [];
  for (const r of sliceRects(w, h)) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = r.h;
    const g = c.getContext("2d");
    g.fillStyle = "#fff";
    g.fillRect(0, 0, w, r.h);
    g.drawImage(img, 0, r.y / scale, iw, r.h / scale, 0, 0, w, r.h);
    out.push(c.toDataURL("image/jpeg", 0.85));
  }
  if (img.close) img.close();
  return out;
}
