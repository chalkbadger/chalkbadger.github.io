#!/usr/bin/env python3
"""Make the link-preview card for chalkbadger.com: share-card.png (1200x630) at the repository root.

    python3 scripts/share-card.py

Needs Python 3 and Pillow (pip install pillow). Uses the site's own fonts in site/fonts.
The same drawing code makes assay.chalkbadger.com's cards (chalkbadger/assay, scripts/cards.py).
"""
import random
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
FONTS = ROOT / 'site' / 'fonts'
W, H = 1200, 630
SLATE, CHALK, CHALK_DIM, GOLD = (43, 49, 51), (241, 238, 230), (210, 206, 196), (242, 215, 133)


def font(name, size):
    return ImageFont.truetype(str(FONTS / name), size)


def wrap(draw, text, face, width):
    lines, line = [], ''
    for word in text.split():
        trial = (line + ' ' + word).strip()
        if draw.textlength(trial, font=face) <= width or not line:
            line = trial
        else:
            lines.append(line)
            line = word
    return lines + [line]


def board():
    """The slate chalkboard with a faint chalk dust, the same every run."""
    img = Image.new('RGB', (W, H), SLATE)
    dust = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(dust)
    rng = random.Random(7)
    for _ in range(9000):
        x, y = rng.randrange(W), rng.randrange(H)
        d.point((x, y), fill=(255, 255, 255, rng.randrange(6, 22)))
    for cx, cy, r in ((260, 150, 420), (980, 520, 360)):
        for i in range(r, 0, -12):
            d.ellipse((cx - i, cy - i * 0.7, cx + i, cy + i * 0.7), fill=(255, 255, 255, 1))
    img.paste(dust, (0, 0), dust)
    return img


def brand(img, label='chalkbadger'):
    """The badger logo in chalk white, then the wordmark."""
    logo = Image.open(ROOT / 'site' / 'chalkbadger.png').convert('RGBA')
    logo = logo.resize((64, int(64 * logo.height / logo.width)))
    # The logo is dark on light: its darkness (inside its own alpha) becomes the chalk mask.
    dark = logo.convert('L').point(lambda v: 255 - v)
    alpha = Image.composite(dark, Image.new('L', logo.size, 0), logo.getchannel('A'))
    white = Image.new('RGBA', logo.size, CHALK + (255,))
    white.putalpha(alpha)
    img.paste(white, (72, 60), white)
    ImageDraw.Draw(img).text((150, 62), label, font=font('bricolage-grotesque-700.woff2', 44), fill=CHALK)


def chalk_underline(draw, x0, x1, y):
    """A rough, hand-drawn underline in gold."""
    rng = random.Random(int(x0 + x1))
    pts = [(x, y + rng.uniform(-2.5, 2.5)) for x in range(int(x0), int(x1), 18)] + [(x1, y)]
    draw.line(pts, fill=GOLD, width=6, joint='curve')
    draw.line([(px, py + 5) for px, py in pts[1:-1]], fill=GOLD + (120,), width=2)


def default_card(tagline, footer, out):
    img = board()
    brand(img)
    draw = ImageDraw.Draw(img, 'RGBA')
    face = font('bricolage-grotesque-700.woff2', 76)
    lines = wrap(draw, tagline, face, W - 144)
    y = 210
    for line in lines:
        draw.text((72, y), line, font=face, fill=CHALK)
        y += 88
    last = lines[-1]
    chalk_underline(draw, 72, 72 + draw.textlength(last, font=face), y + 4)
    draw.text((72, H - 82), footer, font=font('atkinson-hyperlegible-700.woff2', 30), fill=CHALK_DIM)
    img.save(out, optimize=True)



if __name__ == '__main__':
    default_card('Know what your agent can do without asking.', 'chalkbadger.com', ROOT / 'share-card.png')
