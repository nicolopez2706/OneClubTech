"""Genera las páginas HTML con la misma cabecera. Uso: python3 tools/build_pages.py
Cada página tiene su contenido propio en tools/pages/<nombre>.html."""
import pathlib
root = pathlib.Path(__file__).resolve().parent.parent
HEAD = """<!doctype html>
<html lang="es-AR">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
  <title>{title}</title>
  <meta name="description" content="{desc}" />
  <meta name="theme-color" content="#0a0a0a" />
  <meta property="og:title" content="{title}" />
  <meta property="og:description" content="{desc}" />
  <link rel="icon" href="assets/logo.svg" type="image/svg+xml" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500;600;700&family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet" />
  <link rel="stylesheet" href="css/styles.css" />
</head>
<body data-page="{page}">
  <div id="oc-header"></div>
  <main>
{main}
  </main>
  <div id="oc-footer"></div>
  <script src="js/config.js"></script>
  <script src="js/backend.js"></script>
  <script src="js/art.js"></script>
  <script src="js/store.js"></script>
  <script src="js/pages/{page}.js"></script>
</body>
</html>
"""
PAGES = {
  "index": ("One Club · Tecnología y mucho más en Villa Allende, Córdoba", "iPhone, MacBook, iPad, Apple Watch, DJI, hogar, termos y mates. Servicio técnico especializado, regalos empresariales y ventas mayoristas. Cuotas y envíos a todo el país desde Villa Allende, Córdoba.", "home"),
  "tienda": ("Tienda · One Club", "iPhone, MacBook, iPad, Apple Watch, accesorios, DJI, hogar, termos, mates, vaporizadores y cigarrillos electrónicos. Nuevos y con garantía, con envíos a todo el país.", "tienda"),
  "servicio": ("Servicio técnico · One Club", "Reparación de iPhone, iPad, Mac y Apple Watch en Villa Allende, Córdoba: pantallas, baterías, pin de carga y más. Diagnóstico sin cargo.", "servicio"),
  "producto": ("Producto · One Club", "Elegí capacidad y color, pagalo en cuotas y recibilo en todo el país.", "producto"),
  "mac": ("MacBook · One Club", "MacBook Air y Pro con chip M5. Configurá la tuya y mirá el precio al instante.", "mac"),
  "canje": ("Plan Canje · One Club", "Entregá tu iPhone como parte de pago y pasate al 18 pagando solo la diferencia.", "canje"),
  "navidad": ("Guía de regalos · One Club", "Este año, Papá Noel trae MacBook. Ideas de regalo para todos los presupuestos.", "navidad"),
  "empresas": ("Empresas y mayoristas · One Club", "Regalos empresariales y productos personalizados con tu logo: termos, mates, vasos térmicos y tecnología. Ventas mayoristas y minoristas.", "empresas"),
  "cuenta": ("Mi cuenta · One Club", "Ingresá o creá tu cuenta para seguir tus pedidos y comprar más rápido.", "cuenta"),
  "arrepentimiento": ("Botón de arrepentimiento · One Club", "Revocá tu compra dentro de los 10 días de recibida, sin costo.", "arrepentimiento"),
  "privacidad": ("Privacidad · One Club", "Qué datos guardamos, para qué los usamos y cómo pedir que los borremos.", "privacidad"),
  "ayuda": ("Ayuda · One Club", "Cómo comprar, cuotas, envíos, retiro en Villa Allende y preguntas frecuentes.", "ayuda"),
}
import json, datetime
SITE = "https://nicolopez2706.github.io/OneClubTech/"
for name, (title, desc, page) in PAGES.items():
    main = (root / "tools" / "pages" / f"{name}.html").read_text()
    (root / f"{name}.html").write_text(HEAD.format(title=title, desc=desc, page=page, main=main))
    print("ok", name)

# Mapa del sitio y robots para Google (se regenera con cada build)
cat = json.loads((root / "data" / "catalog.json").read_text())
today = datetime.date.today().isoformat()
urls = [SITE] + [SITE + f"{n}.html" for n in PAGES if n not in ("index", "producto", "cuenta")]
urls += [SITE + f"producto.html?id={p['id']}" for p in cat["products"] if p.get("stock", True) is not False]
xml = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
xml += "".join(f"  <url><loc>{u.replace('&', '&amp;')}</loc><lastmod>{today}</lastmod></url>\n" for u in urls) + "</urlset>\n"
(root / "sitemap.xml").write_text(xml)
(root / "robots.txt").write_text(f"User-agent: *\nDisallow: /admin.html\nDisallow: /cuenta.html\nSitemap: {SITE}sitemap.xml\n")
print("ok sitemap", len(urls), "urls")
