# Dessine une texture de mer de nuages orange qui se répète sans raccord. Usage : python tools/make-clouds.py
import os, random
from PIL import Image, ImageDraw, ImageFilter

W = 512
random.seed(11)
OUT = os.path.join(os.path.dirname(__file__), '..', 'img', 'clouds.png')

def cloud_shape():
    """Un nuage cumulus : des bosses alignées, plus hautes au milieu."""
    n = random.randint(4, 7)
    width = random.uniform(70, 150)
    circles = []
    for k in range(n):
        t = k / (n - 1) - 0.5
        r = (1 - abs(t) * 1.1) * random.uniform(16, 30) + 8
        circles.append((t * width, -r * 0.55 + random.uniform(-4, 4), r))
    return circles

clouds = [(random.uniform(0, W), random.uniform(0, W), cloud_shape()) for _ in range(46)]
clouds.sort(key=lambda c: c[1])

layers = [  # (décalage x, décalage y, échelle du rayon, couleur)
    (0, 9, 1.05, (226, 104, 8)),
    (0, 0, 1.0, (255, 166, 38)),
    (-3, -5, 0.78, (255, 196, 72)),
    (-5, -9, 0.48, (255, 226, 135)),
]

big = Image.new('RGB', (W * 3, W * 3), (240, 128, 16))
d = ImageDraw.Draw(big)
for cx, cy, shape in clouds:
    for ox in (0, W, 2 * W):
        for oy in (0, W, 2 * W):
            for dx, dy, s, col in layers:
                for x, y, r in shape:
                    if s < 0.5 and r < 24:
                        continue
                    X, Y, R = cx + ox + x + dx, cy + oy + y + dy, r * s
                    d.ellipse([X - R, Y - R, X + R, Y + R], fill=col)
                # fond plat du nuage
                xs = [x for x, _, _ in shape]
                if s == 1.0:
                    d.rectangle([cx + ox + min(xs), cy + oy - 6, cx + ox + max(xs), cy + oy + 6], fill=col)

big = big.filter(ImageFilter.GaussianBlur(3.2))
big.crop((W, W, 2 * W, 2 * W)).save(OUT, optimize=True)
print('ok', os.path.getsize(OUT) // 1024, 'Ko')
