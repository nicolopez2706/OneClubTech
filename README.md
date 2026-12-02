# One Club · Tienda online (demo)

Sitio e-commerce para **One Club** ([@oneclubtech](https://www.instagram.com/oneclubtech/)) — tecnología de primera en Córdoba, Argentina.

Sitio estático (HTML + CSS + JavaScript, sin dependencias ni build). Se abre con doble clic en `index.html` o se publica tal cual en GitHub Pages, Netlify o cualquier hosting.

## Qué incluye

- **Hero animado** con dispositivo 3D que sigue al mouse, anillo de marca girando y contadores.
- **Catálogo** de iPhone, MacBook, fundas, vidrios templados y accesorios, con filtros, búsqueda, orden y favoritos.
- **Ficha de producto** con capacidad, color (la ilustración cambia de color), cantidad y precio en vivo.
- **Configurador de MacBook** con los precios publicados en las historias (Air 13"/15", Pro 14"/16", chip M5).
- **Plan Canje** interactivo: 17 Pro → 18 Pro +USD 400, 17 Pro Max → 18 Pro Max +USD 500, y cotización por DM.
- **Campaña de Navidad** "Este año, Papá Noel trae MacBook": guía de regalos, cuenta regresiva y nieve animada.
- **USD / ARS**: cambia todos los precios a pesos con una cotización de referencia.
- **Simulador de cuotas**, formulario de **regalos empresariales**, pasos de compra y preguntas frecuentes.
- **Carrito** persistente con barra de envío gratis y **checkout en 3 pasos** que arma el pedido y lo manda por WhatsApp o Instagram.
- Responsive (celular, tablet, escritorio), accesible con teclado y respeta "reducir movimiento".

## Cómo editar

Todo el catálogo y la configuración están en **`js/data.js`**:

| Qué | Dónde |
| --- | --- |
| Cotización del dólar | `CONFIG.arsRate` |
| Número de WhatsApp | `CONFIG.whatsapp` (ej. `"5493510000000"`) |
| Monto para envío gratis | `CONFIG.freeShippingUSD` |
| Recargo por cuotas | `CONFIG.plans` |
| Precios de MacBook | `MACS` |
| Productos, colores, capacidades | `PRODUCTS` |
| Guía de regalos | `GIFTS` |

> Los precios de MacBook y del Plan Canje son los publicados por One Club. Los de iPhone y accesorios son valores de referencia para la demo y hay que reemplazarlos por los reales.

## Estructura

```
index.html      página
css/styles.css  estilos y animaciones
js/art.js       ilustraciones de producto en SVG (originales)
js/data.js      catálogo y configuración
js/app.js       lógica: tienda, carrito, checkout, configurador
assets/logo.svg logo
```

Las ilustraciones son vectoriales y originales: no usan logos ni fotos de marcas. Para producción se pueden reemplazar por fotos reales de los productos.
