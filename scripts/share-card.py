#!/usr/bin/env python3
"""Make chalkbadger.com's link-preview cards (1200x630 PNG).

    npm run cards        # or: python3 scripts/share-card.py

Needs Python 3 and Pillow (pip install pillow). Uses the site's own fonts in site/fonts. Writes:
- share-card.png: the default card (every page without its own).
- cards/warnings/<id>.png: each warning, amber when open, gray when resolved.
- cards/tools/<id>.png: each tool, coloured by its status (open warning, badge, unchecked).
- cards/findings/<id>.png: each test, green for Enforced, blue for Guarded, gray when not current.
Run it after adding or changing a warning, tool or test; npm test checks every card exists.
The same drawing code makes assay.chalkbadger.com's cards (chalkbadger/assay, scripts/cards.py).
"""
import json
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



AMBER, GREEN, BLUE, GRAY = (201, 138, 11), (46, 164, 79), (0, 126, 198), (120, 128, 126)


def page_card(kind_label, colour, title, line, out):
    """A page's card: the status pill and edge in its colour, the title, one line of detail."""
    img = board()
    brand(img)
    draw = ImageDraw.Draw(img, 'RGBA')
    draw.rectangle((0, 0, 14, H), fill=colour)
    pill = font('atkinson-hyperlegible-700.woff2', 30)
    pw = draw.textlength(kind_label, font=pill) + 44
    draw.rounded_rectangle((72, 178, 72 + pw, 230), radius=26, fill=colour)
    draw.text((94, 186), kind_label, font=pill, fill=(255, 255, 255))
    face = font('bricolage-grotesque-700.woff2', 60)
    lines = wrap(draw, title, face, W - 144)
    if len(lines) > 3:
        lines = lines[:3]
        lines[2] = lines[2].rstrip('.,;:') + '…'
    y = 258
    for text in lines:
        draw.text((72, y), text, font=face, fill=CHALK)
        y += 70
    body = font('atkinson-hyperlegible-700.woff2', 32)
    line = wrap(draw, line, body, W - 144)[0] if line else ''
    draw.text((72, y + 14), line, font=body, fill=CHALK_DIM)
    draw.text((72, H - 82), 'chalkbadger.com', font=font('atkinson-hyperlegible-700.woff2', 30), fill=CHALK_DIM)
    out.parent.mkdir(parents=True, exist_ok=True)
    img.save(out, optimize=True)


def content(name):
    return json.loads((ROOT / 'content' / (name + '.json')).read_text())


def main():
    default_card('Know what your agent can do without asking.', 'chalkbadger.com', ROOT / 'share-card.png')
    tools, warnings, assays, cases = content('tools'), content('warnings'), content('assays'), content('questions')
    cards = ROOT / 'cards'
    for old in cards.glob('*/*.png'):
        old.unlink()
    current = lambda a: a.get('badge', {}).get('status') == 'Current'
    for w in warnings:
        name = tools.get(w.get('tool'), {}).get('name') or w.get('scope', '')
        is_open = w['status'] == 'Open'
        page_card('Open warning' if is_open else 'Resolved', AMBER if is_open else GRAY, w['title'], name,
                  cards / 'warnings' / (w['id'].lower() + '.png'))
    for tid, t in tools.items():
        open_count = sum(1 for w in warnings if w.get('tool') == tid and w['status'] == 'Open')
        badges = [a for a in assays.values() if a['tool'] == tid and current(a)]
        if open_count:
            label, colour = ('1 open warning' if open_count == 1 else f'{open_count} open warnings'), AMBER
        elif badges:
            enforced = any(a['badge'].get('kind') != 'Pattern' for a in badges)
            label, colour = ('1 badge' if len(badges) == 1 else f'{len(badges)} badges'), GREEN if enforced else BLUE
        else:
            label, colour = 'Unchecked', GRAY
        page_card(label, colour, t['name'], t['focus'], cards / 'tools' / (tid + '.png'))
    for q in cases:
        if not q.get('tested'):
            continue
        a = assays[str(q['tested'])]
        badge = a.get('badge', {})
        if current(a):
            label, colour = ('Guarded', BLUE) if badge.get('kind') == 'Pattern' else ('Enforced', GREEN)
            title = a['heading']
        else:
            label, colour, title = badge.get('status', 'Not current'), GRAY, a['id']
        name = tools[a['tool']]['name']
        version = badge.get('message', '').split(' · ')[1] if ' · ' in badge.get('message', '') else ''
        line = version if version.lower().startswith(name.lower()) else name + (', ' + version if version else '')
        page_card(label, colour, title, line, cards / 'findings' / (q['id'] + '.png'))


if __name__ == '__main__':
    main()
