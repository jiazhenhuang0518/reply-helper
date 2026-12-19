#!/usr/bin/env python3
"""生成图标：深色底 + 柔粉对话气泡和爱心。python3 tools/make_icons.py"""
from pathlib import Path
from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parent.parent / "app" / "icons"
BG = (15, 12, 13)
AC = (240, 167, 160)


def draw(size, pad):
    s = 4 * size
    im = Image.new("RGB", (s, s), BG)
    d = ImageDraw.Draw(im)
    p = int(s * pad)
    w = s - 2 * p
    # 气泡
    box = (p, p + int(w * .08), p + w, p + int(w * .78))
    d.rounded_rectangle(box, radius=int(w * .2), fill=AC)
    d.polygon([(p + int(w * .22), box[3] - 2), (p + int(w * .18), p + w - int(w * .06)), (p + int(w * .42), box[3] - 2)], fill=AC)
    # 爱心
    cx, cy, r = s // 2, (box[1] + box[3]) // 2 + int(w * .02), int(w * .13)
    d.ellipse((cx - 2 * r, cy - r - r // 2, cx, cy + r // 2), fill=BG)
    d.ellipse((cx, cy - r - r // 2, cx + 2 * r, cy + r // 2), fill=BG)
    d.polygon([(cx - 2 * r + r // 8, cy + r // 6), (cx + 2 * r - r // 8, cy + r // 6), (cx, cy + 2 * r)], fill=BG)
    return im.resize((size, size), Image.LANCZOS)


OUT.mkdir(parents=True, exist_ok=True)
draw(192, .16).save(OUT / "icon-192.png")
draw(512, .16).save(OUT / "icon-512.png")
draw(512, .26).save(OUT / "icon-maskable-512.png")
draw(180, .16).save(OUT / "apple-touch-icon.png")
print("ok")
