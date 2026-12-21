# Dessine l'icône (boule à 4 étoiles) et l'aperçu du lien. Usage : python tools/make-icons.py
# Il faut Pillow et rsvg-convert (paquet librsvg).
import io, math, os, subprocess
from PIL import Image

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')

DEFS = '''
<radialGradient id="ball" cx=".40" cy=".34" r=".78"><stop offset="0" stop-color="#FFE27A"/><stop offset=".34" stop-color="#FFBE3D"/><stop offset=".70" stop-color="#FF8F0A"/><stop offset="1" stop-color="#C94A08"/></radialGradient>
<radialGradient id="low" cx=".5" cy="1.02" r=".55"><stop offset="0" stop-color="#FFF0A0" stop-opacity=".85"/><stop offset="1" stop-color="#FFF0A0" stop-opacity="0"/></radialGradient>
<linearGradient id="star" x1="0" y1="0" x2=".4" y2="1"><stop offset="0" stop-color="#F23A2C"/><stop offset="1" stop-color="#B3120D"/></linearGradient>
<radialGradient id="halo"><stop offset=".45" stop-color="#FFF4B8" stop-opacity=".95"/><stop offset=".68" stop-color="#FFE27A" stop-opacity=".45"/><stop offset="1" stop-color="#FFE27A" stop-opacity="0"/></radialGradient>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#35207A"/><stop offset=".55" stop-color="#8A3A9A"/><stop offset="1" stop-color="#F08A4B"/></linearGradient>
'''

def star(cx, cy, r, rot=0):
    pts = []
    for k in range(10):
        q = r if k % 2 == 0 else r * .43
        a = math.radians(rot) - math.pi / 2 + k * math.pi / 5
        pts.append(f'{cx + q * math.cos(a):.1f},{cy + q * math.sin(a):.1f}')
    return f'<polygon points="{" ".join(pts)}" fill="url(#star)" stroke="#8E0E0A" stroke-width="{r * .05:.1f}" stroke-linejoin="round"/>'

def ball(cx, cy, r):
    # quatre étoiles en losange légèrement penché
    stars = ''.join(star(cx + x * r, cy + y * r, r * .235, 8)
                    for x, y in ((.06, -.40), (.42, .04), (-.42, .02), (-.02, .46)))
    return (f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="url(#ball)"/><circle cx="{cx}" cy="{cy}" r="{r}" fill="url(#low)"/>{stars}'
            f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="none" stroke="#8A3A00" stroke-width="{r * .04:.1f}"/>'
            f'<ellipse cx="{cx - r * .47}" cy="{cy - r * .60}" rx="{r * .20}" ry="{r * .115}" fill="#fff" opacity=".9" transform="rotate(-38 {cx - r * .47} {cy - r * .60})"/>')

def render(w, h, body):
    svg = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}"><defs>{DEFS}</defs>{body}</svg>'
    png = subprocess.run(['rsvg-convert'], input=svg.encode(), stdout=subprocess.PIPE, check=True).stdout
    return Image.open(io.BytesIO(png)).convert('RGB')

def icon(name, size, r):
    im = render(1024, 1024, '<rect width="1024" height="1024" fill="url(#sky)"/>'
                f'<circle cx="512" cy="512" r="{r * 1.45}" fill="url(#halo)" opacity=".75"/>' + ball(512, 512, r))
    im.resize((size, size), Image.LANCZOS).save(os.path.join(ROOT, 'icons', name))

def preview():
    # 1200 x 630, même style que l'icône ; la boule est au centre, car certaines messageries recadrent en carré
    im = render(1200, 630, '<rect width="1200" height="630" fill="url(#sky)"/>'
                '<circle cx="600" cy="315" r="357" fill="url(#halo)" opacity=".75"/>' + ball(600, 315, 246))
    im.save(os.path.join(ROOT, 'img', 'apercu.jpg'), quality=90)

icon('icon-512.png', 512, 400)
icon('icon-192.png', 192, 400)
icon('apple-touch-icon.png', 180, 400)
icon('icon-maskable-512.png', 512, 330)
preview()
print('icônes et aperçu ok')
