"""Contact sheet helper for visual review during development.

usage: python3 -I tools/grid.py OUT.jpg COLS CELL_W [--bg R,G,B] img1 [img2 ...]
Each image is scaled to CELL_W wide and labelled with its file stem.
"""
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

args = sys.argv[1:]
out, cols, cw = args[0], int(args[1]), int(args[2])
files = args[3:]
bg = (255, 255, 255)
if files and files[0] == '--bg':
    bg = tuple(int(v) for v in files[1].split(','))
    files = files[2:]

ims = []
for f in files:
    im = Image.open(f)
    if im.mode in ('RGBA', 'LA', 'P'):
        im = im.convert('RGBA')
        base = Image.new('RGBA', im.size, bg + (255,))
        base.alpha_composite(im)
        im = base
    im = im.convert('RGB')
    h = round(im.height * cw / im.width)
    ims.append((Path(f).stem, im.resize((cw, h), Image.LANCZOS)))

lab, gap = 16, 6
rows = (len(ims) + cols - 1) // cols
rh = [max(im.height for _, im in ims[r * cols:(r + 1) * cols]) + lab + gap for r in range(rows)]
sheet = Image.new('RGB', (cols * (cw + gap), sum(rh)), (255, 255, 255))
d, font = ImageDraw.Draw(sheet), ImageFont.load_default(size=12)
y = 0
for r in range(rows):
    for c, (name, im) in enumerate(ims[r * cols:(r + 1) * cols]):
        x = c * (cw + gap)
        d.text((x + 2, y + 1), name[:int(cw / 6.5)], fill=(200, 0, 0), font=font)
        sheet.paste(im, (x, y + lab))
    y += rh[r]
sheet.save(out, quality=82)
print(out, sheet.size)
