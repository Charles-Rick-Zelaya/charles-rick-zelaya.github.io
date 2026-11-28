"""Build step for the CÔS site: product images + catalog.

Reads the curated product set (transparent 1200 px PNGs + productos.csv) and writes
  assets/p/<id>-400.webp, assets/p/<id>-800.webp   web-sized images with alpha
  js/catalog.js                                    window.COS_DATA = {...}

usage: python3 -I tools/build.py [--src ~/Desktop/COS-Productos] [--skip-images]
"""
import csv
import hashlib
import json
import re
import sys
from pathlib import Path

from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parent))
import stores as S  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
args = sys.argv[1:]
SRC = Path(args[args.index('--src') + 1]).expanduser() if '--src' in args else Path.home() / 'Desktop' / 'COS-Productos'
SKIP_IMAGES = '--skip-images' in args
OUT_IMG = ROOT / 'assets' / 'p'
SIZES = (400, 800)

by_csv = {s['csv']: s for s in S.STORES if s['csv']}


def clean_name(text):
    text = re.sub(r'\s*\(L\s?[\d,]+\)', '', text)          # price
    text = re.split(r'\s+—\s+', text)[0]                    # trailing notes
    text = re.sub(r'\s*\((foto|tono|modelo|no está|sitio|post)[^)]*\)', '', text, flags=re.I)
    return text.strip().rstrip('"').strip()


def stats(im):
    """mean luminance (0..1) and mean colour of the opaque pixels, plus fill ratio of the bbox"""
    small = im.resize((96, 96), Image.LANCZOS)
    raw = small.tobytes()
    px = [tuple(raw[i:i + 4]) for i in range(0, len(raw), 4)]
    tot = sum(a for *_, a in px) or 1
    r = sum(p[0] * p[3] for p in px) / tot
    g = sum(p[1] * p[3] for p in px) / tot
    b = sum(p[2] * p[3] for p in px) / tot
    lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255
    bbox = im.getchannel('A').point(lambda v: 255 if v > 16 else 0).getbbox() or (0, 0, im.width, im.height)
    return lum, (round(r), round(g), round(b)), bbox


def pick_tone(pid, lum):
    h = int(hashlib.md5(pid.encode()).hexdigest()[:6], 16)
    if lum > 0.70:                       # very light products need a darker tile
        return ('sage', 'deep', 'sage')[h % 3]
    if lum < 0.34:                       # dark products stay on light tiles
        return ('bone', 'mist')[h % 2]
    return ('bone', 'mist', 'bone', 'sage', 'bone', 'deep', 'mist', 'bone')[h % 8]


rows = list(csv.DictReader(open(SRC / 'productos.csv', encoding='utf-8')))
# stores that left CÔS keep their photos in the source folder, but stay out of the site
gone = sorted({r['tienda'] for r in rows if r['tienda'] not in by_csv})
rows = [r for r in rows if r['tienda'] in by_csv]
rows.sort(key=lambda r: r['archivo'])
OUT_IMG.mkdir(parents=True, exist_ok=True)

products, total_bytes = [], {s: 0 for s in SIZES}
for r in rows:
    store = by_csv[r['tienda']]
    stem = Path(r['archivo']).stem
    nn = stem[:2]
    key = (r['tienda'], nn)
    pid = f"{store['id']}-{nn}"
    src = SRC / r['archivo']
    im = Image.open(src).convert('RGBA')
    lum, rgb, bbox = stats(im)
    if not SKIP_IMAGES:
        for size in SIZES:
            out = OUT_IMG / f'{pid}-{size}.webp'
            im.resize((size, size), Image.LANCZOS).save(out, 'WEBP', quality=80 if size == 400 else 82, method=6, alpha_quality=88)
            total_bytes[size] += out.stat().st_size
    price = re.search(r'\(L\s?([\d,]+)\)', r['producto'])
    brand = S.BRANDS.get(key) or (r['marca'] if r['marca'] and r['marca'] not in (r['tienda'], store['name'], store.get('full')) else None)
    products.append({
        'id': pid,
        'store': store['id'],
        'name': S.NAMES.get(key) or clean_name(r['producto']),
        'brand': brand,
        'price': f"L {price.group(1)}" if price else None,
        'post': r['post_instagram'] or None,
        'ref': r['origen'].startswith('web'),          # photo of an equivalent piece from another seller
        'tone': pick_tone(pid, lum),
        'l': round(lum, 2),                              # mean luminance of the product, 0..1
        # how much of the square canvas the product uses (w, h as 0..1) -> lets tiles scale tall/wide items
        'box': [round((bbox[2] - bbox[0]) / im.width, 2), round((bbox[3] - bbox[1]) / im.height, 2)],
    })

by_store = {}
for p in products:
    by_store.setdefault(p['store'], []).append(p['id'])

stores = []
for s in S.STORES:
    stores.append({k: v for k, v in {
        'id': s['id'], 'name': s['name'], 'full': s.get('full'), 'cat': s['cat'], 'ig': s['ig'],
        'tagline': s['tagline'], 'blurb': s['blurb'], 'tags': s['tags'], 'products': by_store.get(s['id'], []),
    }.items() if v is not None})

# ---- wall order: a curated opening set, then everything else shuffled so neighbours differ ----------
OPENING = ['sol-marino-05', 'import-504-01', 'aromatique-04', 'de-abolengo-01', 'sisters-shop-06', 'pontlo-01',
           'sol-marino-07', 'cozy-home-deco-04', 'galante-03', 'de-abolengo-09', 'zohra-04', 'pink-stuff-home-01',
           'soho-shop-04', 'import-504-02', 'cozy-home-deco-03', 'mix-and-match-01', 'sol-marino-01', 'sisters-shop-01',
           'aromatique-01', 'galante-05', 'pontlo-04', 'soho-shop-06', 'pink-stuff-home-02', 'zohra-03']
ids = [p['id'] for p in products]
missing = [i for i in OPENING if i not in ids]
assert not missing, missing
rest = sorted((i for i in ids if i not in OPENING), key=lambda i: hashlib.md5(i.encode()).hexdigest())
store_of = {p['id']: p['store'] for p in products}
wall = list(OPENING)
while rest:                                  # greedy: avoid the same store within the last 4 tiles
    recent = {store_of[i] for i in wall[-4:]}
    nxt = next((i for i in rest if store_of[i] not in recent), rest[0])
    wall.append(nxt); rest.remove(nxt)

FEATURE = {                                  # up to 6 floating cut-outs per category card; [] = show the store names
    'joyeria': ['sol-marino-05', 'sol-marino-07', 'de-abolengo-01', 'de-abolengo-09', 'soho-shop-03', 'sol-marino-01'],
    'moda': ['mix-and-match-01'],
    'belleza': ['import-504-01', 'sisters-shop-06', 'import-504-04', 'sisters-shop-01', 'sisters-shop-02', 'import-504-03'],
    'hogar': ['aromatique-04', 'cozy-home-deco-01', 'pink-stuff-home-01', 'pink-stuff-home-02', 'cozy-home-deco-03', 'aromatique-01'],
    'hallazgos': [],
}
for cat, lst in FEATURE.items():
    assert all(i in ids for i in lst), (cat, [i for i in lst if i not in ids])

cats = []
for c in S.CATEGORIES:
    cats.append({**c, 'stores': [s['id'] for s in S.STORES if s['cat'] == c['id']], 'feature': FEATURE[c['id']]})

data = {'site': S.SITE, 'cats': cats, 'stores': stores, 'products': products, 'wall': wall,
        'brands': S.BRAND_WALL, 'events': S.EVENTS}
js = 'window.COS_DATA = ' + json.dumps(data, ensure_ascii=False, separators=(',', ':')) + ';\n'
(ROOT / 'js').mkdir(exist_ok=True)
(ROOT / 'js' / 'catalog.js').write_text(js, encoding='utf-8')

# drop web images that no product points to any more (stores that left)
used = {f'{p["id"]}-{size}.webp' for p in products for size in SIZES}
stale = [f for f in OUT_IMG.glob('*.webp') if f.name not in used]
for f in stale:
    f.unlink()


def inject(html, name, content):
    a, b = f'<!-- build:{name} -->', f'<!-- /build:{name} -->'
    i, j = html.index(a) + len(a), html.index(b)
    return html[:i] + content + html[j:]


index = ROOT / 'index.html'
if index.exists():
    html = index.read_text(encoding='utf-8')
    dims, d = (ROOT / 'assets' / 'brand' / 'wordmark-path.txt').read_text(encoding='utf-8').splitlines()[:2]
    w, h = dims.split()
    html = inject(html, 'wordmark', f'<symbol id="i-wordmark" viewBox="0 0 {w} {h}"><path d="{d}"/></symbol>')
    items = ''.join(
        '<li>' + (f'<a href="https://www.instagram.com/{s["ig"]}/">{s["name"]}</a>' if s['ig'] else s['name']) + f' · {s["tagline"]}</li>'
        for s in S.STORES)
    html = inject(html, 'noscript', f'<noscript><ul class="noscript-list">{items}</ul></noscript>')
    index.write_text(html, encoding='utf-8')

print(f'products {len(products)} | stores {len(stores)} ({sum(1 for s in stores if s["products"])} with photos) | cats {len(cats)}')
if gone:
    print(f'skipped {len(gone)} stores no longer listed: {", ".join(gone)}')
if stale:
    print(f'removed {len(stale)} stale images from assets/p')
if not SKIP_IMAGES:
    for size in SIZES:
        print(f'  {size}px: {total_bytes[size] / 1024:.0f} KB total, {total_bytes[size] / 1024 / len(products):.1f} KB avg')
from collections import Counter
print('tones', dict(Counter(p['tone'] for p in products)))
print('catalog.js', len(js.encode()) // 1024, 'KB')
