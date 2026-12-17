# Dessine l'icône de l'appli (une boule orange étoilée sur ciel violet). Usage : python tools/make-icons.py
import math, os
from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.join(os.path.dirname(__file__), '..', 'icons')

def star(cx, cy, r_out, r_in, n=5, rot=-math.pi/2):
    pts = []
    for k in range(n * 2):
        r = r_out if k % 2 == 0 else r_in
        a = rot + k * math.pi / n
        pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return pts

def make(size, path, pad_ratio=0.16):
    S = size * 4
    img = Image.new('RGB', (S, S), (42, 26, 94))
    # ciel en dégradé
    d = ImageDraw.Draw(img)
    for y in range(S):
        t = y / S
        c = tuple(int(a + (b - a) * t) for a, b in zip((42, 26, 94), (217, 103, 63)))
        d.line([(0, y), (S, y)], fill=c)
    # boule
    pad = int(S * pad_ratio)
    r = (S - 2 * pad) // 2
    cx = cy = S // 2
    ball = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    px = ball.load()
    lx, ly = cx - r * 0.35, cy - r * 0.4
    for y in range(cy - r, cy + r):
        for x in range(cx - r, cx + r):
            if (x - cx) ** 2 + (y - cy) ** 2 <= r * r:
                dist = math.hypot(x - lx, y - ly) / (r * 1.6)
                t = min(1, dist)
                col = tuple(int(a + (b - a) * t) for a, b in zip((255, 214, 102), (232, 98, 10)))
                px[x, y] = col + (255,)
    img.paste(ball, (0, 0), ball)
    d = ImageDraw.Draw(img)
    d.ellipse([cx - r, cy - r, cx + r, cy + r], outline=(120, 50, 10), width=max(4, S // 90))
    d.polygon(star(cx, cy + r * 0.05, r * 0.42, r * 0.17), fill=(214, 38, 30))
    # reflet
    hl = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    hd = ImageDraw.Draw(hl)
    hd.ellipse([cx - r * 0.62, cy - r * 0.72, cx - r * 0.18, cy - r * 0.38], fill=(255, 255, 255, 170))
    hl = hl.filter(ImageFilter.GaussianBlur(S // 120))
    img.paste(hl, (0, 0), hl)
    img.resize((size, size), Image.LANCZOS).save(os.path.join(ROOT, path))

make(512, 'icon-512.png')
make(192, 'icon-192.png')
make(180, 'apple-touch-icon.png')
make(512, 'icon-maskable-512.png', pad_ratio=0.24)
print('icônes ok')
