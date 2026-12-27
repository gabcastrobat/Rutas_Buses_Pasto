from PIL import Image, ImageDraw
from pathlib import Path
S = 2048; k = S/108
im = Image.new("RGB", (S, S), "#222A2A"); d = ImageDraw.Draw(im)
P = lambda *a: [(x*k, y*k) for x, y in a]; R = lambda x, y, a, b, r, c: d.rounded_rectangle([x*k, y*k, a*k, b*k], r*k, fill=c)
d.ellipse([58*k, 22*k, 84*k, 48*k], fill="#F39120")
d.polygon(P((10, 72), (42, 30), (50, 37), (57, 32), (92, 72)), fill="#4FBBBC")
d.polygon(P((42, 30), (50, 37), (57, 32), (62, 37.5), (54, 43), (47, 40), (38, 46), (33.5, 41)), fill="#E2DAC2")
d.rectangle([0, 77*k, S, S], fill="#3C4848")
R(25, 48, 83, 78, 5, "#EC4624")
for x in (30, 43, 56): d.rectangle([x*k, 53*k, (x+10)*k, 63*k], fill="#E2DAC2")
d.polygon(P((69, 53), (78, 53), (80, 63), (69, 63)), fill="#E2DAC2"); d.rectangle([25*k, 67*k, 83*k, 70*k], fill="#F39120")
for x in (38, 70):
    d.ellipse([(x-6)*k, 72*k, (x+6)*k, 84*k], fill="#222A2A"); d.ellipse([(x-2)*k, 76*k, (x+2)*k, 80*k], fill="#E2DAC2")
o = Path(__file__).resolve().parent.parent/"app"/"iconos"
for n in (192, 512): im.resize((n, n), Image.LANCZOS).save(o/f"icono-{n}.png")
