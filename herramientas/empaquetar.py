"""Crea dist/RutasPasto.html: toda la app en un solo archivo que se abre con doble clic."""
import base64, re
from pathlib import Path
R = Path(__file__).resolve().parent.parent; A = R/"app"; (R/"dist").mkdir(exist_ok=True)
t = lambda n: (A/n).read_text(encoding="utf8"); b = lambda n: base64.b64encode((A/n).read_bytes()).decode()
h = t("index.html"); css = t("estilos.css").replace("fuente/archivo.woff2", "data:font/woff2;base64,"+b("fuente/archivo.woff2"))
h = h.replace('<link rel="stylesheet" href="estilos.css">', "<style>"+css+"</style>").replace('<link rel="manifest" href="manifest.webmanifest">\n', "")
h = re.sub(r'<link rel="apple-touch-icon"[^>]*>\n', "", h).replace("iconos/icono-192.png", "data:image/png;base64,"+b("iconos/icono-192.png"))
for n in ("datos.js", "motor.js", "mapa.js", "app.js"): h = h.replace(f'<script src="{n}"></script>', "<script>"+t(n).replace("</script", "<\\/script")+"</script>")
assert "src=\"datos" not in h; o = R/"dist"/"RutasPasto.html"; o.write_text(h, encoding="utf8", newline="\n"); print(o, round(o.stat().st_size/1024), "KB")
