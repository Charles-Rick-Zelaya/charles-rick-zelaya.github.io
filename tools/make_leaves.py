"""Olive-branch shadow layers, echoing the leaf pattern behind the CÔS logo.

Writes assets/brand/leaves-a.webp, leaves-b.webp, leaves-c.webp: white shapes whose alpha
channel carries the leaves, with the softness (blur) baked in. They are used as CSS masks,
so each section picks its own leaf colour and animating them costs only a transform.

usage: python3 -I tools/make_leaves.py
"""
import math
import random
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
W, H = 1600, 1000          # design space
OUT_W, SS = 1400, 2        # output width, supersampling


def cubic(p0, c1, c2, p1, n=14):
    pts = []
    for i in range(n + 1):
        t = i / n; u = 1 - t
        pts.append((u * u * u * p0[0] + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t * t * t * p1[0],
                    u * u * u * p0[1] + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t * t * t * p1[1]))
    return pts


def leaf(x, y, ang, length, width, bend):
    """lanceolate leaf from its base (x, y) pointing along `ang` (radians) -> polygon"""
    c, s = math.cos(ang), math.sin(ang)

    def tr(u, v):                                   # local (along, across) -> world
        return x + u * c - v * s, y + u * s + v * c

    tip = tr(length, bend * length)
    a1 = tr(length * 0.30, -width + bend * length * 0.2)
    a2 = tr(length * 0.74, -width * 0.86 + bend * length * 0.7)
    b1 = tr(length * 0.74, width * 0.86 + bend * length * 0.7)
    b2 = tr(length * 0.30, width + bend * length * 0.2)
    return cubic((x, y), a1, a2, tip) + cubic(tip, b1, b2, (x, y))[1:]


def branch(rng, x0, y0, ang, length, n_leaves, scale):
    """a gently curved stem with alternating leaves -> list of polygons"""
    polys = []
    curve = rng.uniform(-0.5, 0.5)
    pts = []
    for i in range(41):
        t = i / 40
        a = ang + curve * t
        pts.append((x0 + math.cos(ang + curve * t * 0.5) * length * t, y0 + math.sin(ang + curve * t * 0.5) * length * t, a))
    left, right = [], []
    for i, (px, py, a) in enumerate(pts):                      # stem as a thin tapered ribbon
        w = 3.2 * scale * (1 - i / 40) + 0.5
        left.append((px - math.sin(a) * w, py + math.cos(a) * w)); right.append((px + math.sin(a) * w, py - math.cos(a) * w))
    polys.append(left + right[::-1])
    for k in range(n_leaves):
        t = 0.10 + 0.86 * k / max(1, n_leaves - 1)
        px, py, a = pts[min(40, round(t * 40))]
        side = 1 if k % 2 == 0 else -1
        spread = rng.uniform(0.42, 0.95) * side
        ln = rng.uniform(120, 215) * scale * (1.0 - 0.38 * t)
        polys.append(leaf(px, py, a + spread, ln, ln * rng.uniform(0.085, 0.125), rng.uniform(-0.10, 0.10)))
    px, py, a = pts[-1]                                        # terminal leaf
    ln = rng.uniform(110, 160) * scale
    polys.append(leaf(px, py, a + rng.uniform(-0.2, 0.2), ln, ln * 0.10, 0.0))
    return polys


# name: (seed, blur radius in output px, [(start x, start y, direction deg, length as fraction of W, leaves, scale)])
LAYERS = {
    'a': (11, 1.6, [(-0.04, 0.16, 18, 0.62, 13, 1.25), (1.05, 0.30, 172, 0.55, 11, 1.1), (0.22, 1.08, -62, 0.50, 10, 1.2),
                    (0.80, -0.08, 110, 0.48, 9, 1.0)]),
    'b': (23, 9.0, [(-0.05, 0.78, -22, 0.60, 12, 1.5), (0.55, -0.10, 78, 0.52, 10, 1.3), (1.06, 0.82, 196, 0.50, 10, 1.35)]),
    'c': (37, 3.5, [(0.08, -0.08, 52, 0.55, 11, 0.9), (1.04, 0.55, 205, 0.50, 10, 0.95), (0.42, 1.08, -98, 0.46, 9, 0.85),
                    (-0.05, 0.50, 4, 0.40, 8, 0.8)]),
}

out = ROOT / 'assets' / 'brand'
out.mkdir(parents=True, exist_ok=True)
k = OUT_W / W
for name, (seed, blur, specs) in LAYERS.items():
    rng = random.Random(seed)
    mask = Image.new('L', (round(W * k * SS), round(H * k * SS)), 0)
    dr = ImageDraw.Draw(mask)
    for x, y, a, ln, n, sc in specs:
        for poly in branch(rng, x * W, y * H, math.radians(a), ln * W, n, sc):
            dr.polygon([(px * k * SS, py * k * SS) for px, py in poly], fill=255)
    mask = mask.resize((round(W * k), round(H * k)), Image.LANCZOS).filter(ImageFilter.GaussianBlur(blur))
    img = Image.new('RGBA', mask.size, (255, 255, 255, 0))
    img.putalpha(mask)
    dest = out / f'leaves-{name}.webp'
    img.save(dest, 'WEBP', quality=40, alpha_quality=72, method=6)
    print(dest.name, mask.size, dest.stat().st_size // 1024, 'KB')

for old in out.glob('leaves-*.svg'):
    old.unlink()
