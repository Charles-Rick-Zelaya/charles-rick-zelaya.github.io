"""Vector redraw of the CÔS wordmark.

The only source available is the 150 px Instagram avatar, so the wordmark is rebuilt
parametrically from measurements of that image: every letter is made of crescents
(thick at top and bottom, hairline at the sides), plus the circumflex.

Coordinates below are in the "12x crop" space used while measuring
(crop x 16..134, y 42..96 of the avatar, scaled 12x).

usage:
  python3 -I tools/make_logo.py                 -> writes assets/brand/cos-wordmark.svg (+ favicon)
  python3 -I tools/make_logo.py --overlay REF.png OUT.png   -> debug overlay against the reference crop
"""
import math
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def smooth(a, b, x):
    """smoothstep 0..1 between a and b"""
    if a == b:
        return 1.0 if x >= b else 0.0
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def blade(a0, a1, a):
    """1 before a0, then a blade-like taper that reaches 0 at a1"""
    if a <= a0:
        return 1.0
    if a >= a1:
        return 0.0
    return math.cos((a - a0) / (a1 - a0) * math.pi / 2)


def bez(p0, c1, c2, p1, t):
    u = 1 - t
    return (u * u * u * p0[0] + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t * t * t * p1[0],
            u * u * u * p0[1] + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t * t * t * p1[1])


def bez_stroke(segs, keys, n_per=22, p=2.3):
    """Variable-width stroke along a chain of cubic Beziers.
    keys: [(u, width)] with u = segment index + t, increasing. Thick keys get a flat top,
    thin keys a point, so each lobe reads as a crescent."""
    cl, us = [], []
    for i, (p0, c1, c2, p1) in enumerate(segs):
        for k in range(n_per):
            cl.append(bez(p0, c1, c2, p1, k / n_per)); us.append(i + k / n_per)
    cl.append(segs[-1][3]); us.append(float(len(segs)))

    def width(u):
        for (ua, wa), (ub, wb) in zip(keys, keys[1:]):
            if ua <= u <= ub:
                x = (u - ua) / (ub - ua)
                if wa >= wb:
                    return wb + (wa - wb) * (1 - x ** p)
                return wa + (wb - wa) * (1 - (1 - x) ** p)
        return keys[-1][1]

    left, right = [], []
    for i, (x, y) in enumerate(cl):
        xa, ya = cl[max(0, i - 1)]
        xb, yb = cl[min(len(cl) - 1, i + 1)]
        dx, dy = xb - xa, yb - ya
        L = math.hypot(dx, dy) or 1.0
        nx, ny = -dy / L, dx / L
        h = width(us[i]) / 2
        left.append((x + nx * h, y + ny * h)); right.append((x - nx * h, y - ny * h))
    return left + right[::-1]


def crescent(cx, cy, R, thick, a_from, a_to, up=True, n=56):
    """Closed polygon: outer circular arc from a_from..a_to (degrees, measured from the
    apex: 0 = top if up else bottom, positive = to the right), inner edge at R - thick(a)."""
    outer, inner = [], []
    for i in range(n + 1):
        a = a_from + (a_to - a_from) * i / n
        t = max(0.0, thick(a))
        r = math.radians(a)
        sx, sy = math.sin(r), (-math.cos(r) if up else math.cos(r))
        outer.append((cx + R * sx, cy + R * sy))
        inner.append((cx + (R - t) * sx, cy + (R - t) * sy))
    return outer + inner[::-1]


def stroke(points, widths, n_per=28, taper_end=True):
    """Variable-width stroke along a Catmull-Rom spline through `points`.
    widths: one width per control point (interpolated smoothly)."""
    P = [points[0]] + list(points) + [points[-1]]
    W = [widths[0]] + list(widths) + [widths[-1]]
    cl, ws = [], []
    for i in range(1, len(P) - 2):
        p0, p1, p2, p3 = P[i - 1], P[i], P[i + 1], P[i + 2]
        w0, w1, w2, w3 = W[i - 1], W[i], W[i + 1], W[i + 2]
        for k in range(n_per):
            t = k / n_per
            t2, t3 = t * t, t * t * t
            f = lambda a, b, c, d: 0.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3)
            cl.append((f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])))
            ws.append(max(0.0, f(w0, w1, w2, w3)))
    cl.append(points[-1]); ws.append(max(0.0, widths[-1]))
    left, right = [], []
    for i, (x, y) in enumerate(cl):
        xa, ya = cl[max(0, i - 1)]
        xb, yb = cl[min(len(cl) - 1, i + 1)]
        dx, dy = xb - xa, yb - ya
        L = math.hypot(dx, dy) or 1.0
        nx, ny = -dy / L, dx / L
        h = ws[i] / 2
        left.append((x + nx * h, y + ny * h)); right.append((x - nx * h, y - ny * h))
    return left + right[::-1]


def build():
    shapes = []

    # ---- shared crescent profiles -------------------------------------------------
    # top crescent: 29 at the apex, pointed tips on the horizontal (p = 4)
    def top_profile(t0, end_l=90.0, end_r=90.0, cut_r=None):
        def f(a):
            lim = end_l if a < 0 else end_r
            v = t0 * (1 - min(1.0, abs(a) / lim) ** 4)
            if cut_r and a > 0:
                v *= blade(cut_r[0], cut_r[1], a)
            return v
        return f

    # bottom crescent: lune between two circles -> (R - r) + d*cos(a); tips slightly above centre
    def bottom_profile(base, d, cut_r=None):
        def f(a):
            v = base + d * math.cos(math.radians(a))
            if cut_r and a > 0:
                v *= blade(cut_r[0], cut_r[1], a)
            return v
        return f

    # ---- C ------------------------------------------------------------------------
    cxC = 243.0
    shapes.append(crescent(cxC, 335.5, 184.5, top_profile(29.5, cut_r=(40, 70)), -90, 70, up=True))
    shapes.append(crescent(cxC, 355.0, 230.5, bottom_profile(2.3, 29.2, cut_r=(30, 59)), -94.5, 59, up=False))

    # ---- O ------------------------------------------------------------------------
    cxO = 720.0
    shapes.append(crescent(cxO, 335.0, 183.0, top_profile(28.5), -90, 90, up=True))
    shapes.append(crescent(cxO, 359.3, 226.7, bottom_profile(2.3, 28.7), -94.6, 94.6, up=False))
    # circumflex
    shapes.append([(cxO, 44), (cxO + 97, 116), (cxO + 47, 116), (cxO, 77), (cxO - 47, 116), (cxO - 97, 116)])

    # ---- S ------------------------------------------------------------------------
    cxS = 1197.0
    S = lambda x, y: (cxS + x, y)
    segs = [
        (S(121, 207), S(100, 177), S(54, 164), S(0, 164)),          # cap, right half
        (S(0, 164), S(-78, 164), S(-138, 198), S(-138, 250)),       # cap, left half -> shoulder
        (S(-138, 250), S(-138, 308), S(138, 412), S(138, 470)),     # spine
        (S(138, 470), S(138, 524), S(78, 563), S(0, 563)),          # cup, right half
        (S(0, 563), S(-62, 563), S(-112, 541), S(-144, 506)),       # cup, left half -> tip
    ]
    keys = [(0.0, 21), (1.0, 29.5), (2.0, 7.5), (2.5, 30), (3.0, 8.5), (4.0, 31), (5.0, 0)]
    shapes.append(bez_stroke(segs, keys))
    # beak on the cap's right end
    shapes.append([S(108, 191), S(140, 199), S(137, 237), S(111, 216)])
    return shapes


def bounds(shapes):
    xs = [x for s in shapes for x, _ in s]; ys = [y for s in shapes for _, y in s]
    return min(xs), min(ys), max(xs), max(ys)


def path_d(shape, ox, oy, k):
    return 'M' + 'L'.join(f'{(x - ox) * k:.1f} {(y - oy) * k:.1f}' for x, y in shape) + 'Z'


def write_svg():
    shapes = build()
    x0, y0, x1, y1 = bounds(shapes)
    k = 1000 / (x1 - x0)                       # normalise the wordmark to 1000 units wide
    w, h = 1000, (y1 - y0) * k
    d = ' '.join(path_d(s, x0, y0, k) for s in shapes)
    out = ROOT / 'assets' / 'brand'
    out.mkdir(parents=True, exist_ok=True)
    (out / 'cos-wordmark.svg').write_text(
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h:.1f}" role="img" aria-label="CÔS">'
        f'<path fill="currentColor" d="{d}"/></svg>\n', encoding='utf-8')
    (out / 'wordmark-path.txt').write_text(f'{w} {h:.1f}\n{d}\n', encoding='utf-8')
    # favicon: the Ô on sage
    o = shapes[2:5]
    ox0, oy0, ox1, oy1 = bounds(o)
    size = max(ox1 - ox0, oy1 - oy0)
    kk = 62 / size
    cx, cy = (ox0 + ox1) / 2, (oy0 + oy1) / 2
    dd = ' '.join('M' + 'L'.join(f'{50 + (x - cx) * kk:.2f} {50 + (y - cy) * kk:.2f}' for x, y in s) + 'Z' for s in o)
    (out / 'favicon.svg').write_text(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="24" fill="#838770"/>'
        f'<path fill="#fff" d="{dd}"/></svg>\n', encoding='utf-8')
    print('wordmark', w, round(h, 1), 'paths', len(shapes), 'bytes', len(d))


def overlay(ref, out):
    from PIL import Image, ImageDraw
    base = Image.open(ref).convert('RGB')
    SS = 3
    mask = Image.new('L', (base.width * SS, base.height * SS), 0)
    dr = ImageDraw.Draw(mask)
    for s in build():
        dr.polygon([(x * SS, y * SS) for x, y in s], fill=255)
    mask = mask.resize(base.size, Image.LANCZOS)
    red = Image.new('RGB', base.size, (255, 40, 40))
    comp = Image.composite(Image.blend(base, red, 0.55), base, mask)
    # right half: clean render on sage
    clean = Image.new('RGB', base.size, (131, 135, 112))
    clean.paste(Image.new('RGB', base.size, (255, 255, 255)), (0, 0), mask)
    sheet = Image.new('RGB', (base.width, base.height * 3 + 20), (30, 30, 30))
    sheet.paste(base, (0, 0)); sheet.paste(comp, (0, base.height + 10)); sheet.paste(clean, (0, base.height * 2 + 20))
    sheet.save(out)
    print(out, sheet.size)


if __name__ == '__main__':
    if len(sys.argv) > 1 and sys.argv[1] == '--overlay':
        overlay(sys.argv[2], sys.argv[3])
    else:
        write_svg()
