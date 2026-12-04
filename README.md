# One Club · Tienda online

Tienda online de **One Club** ([@oneclubtech](https://www.instagram.com/oneclubtech/)): iPhone, MacBook y accesorios en Córdoba, con envíos a todo el país.

Sitio estático (HTML, CSS y JavaScript, sin dependencias). Se publica gratis con GitHub Pages.

## Páginas

| Página | Archivo |
| --- | --- |
| Inicio: vidriera de productos, comparador de iPhone, destacados | `index.html` |
| Tienda con filtros (`tienda.html?cat=iphone`, `mac`, `fundas`, `vidrios`, `accesorios`) | `tienda.html` |
| Ficha de producto (`producto.html?id=ip18p`) | `producto.html` |
| Configurador de MacBook | `mac.html` |
| Plan Canje | `canje.html` |
| Guía de regalos de Navidad | `navidad.html` |
| Regalos empresariales | `empresas.html` |
| Cómo comprar, cuotas, envíos y preguntas | `ayuda.html` |
| **Panel del vendedor** | `admin.html` |

## Panel del vendedor (`admin.html`)

Desde el panel se puede, sin tocar código:

- Cargar productos nuevos, editarlos, duplicarlos o eliminarlos (nombre, precio, etiqueta, descripción, capacidades con su precio extra, colores, características y foto).
- Cambiar precios directo en la tabla y marcar productos sin stock.
- Subir o bajar precios en masa por categoría (ej. +5% a todos los iPhone).
- Elegir qué dólar usar para mostrar precios en pesos (blue, oficial, MEP, tarjeta o manual) y sumarle un ajuste %.
- Cambiar WhatsApp, Instagram, envío gratis y planes de cuotas.

**Cómo se guarda:** los cambios quedan como borrador en el navegador y se pueden ver con **Vista previa** antes de que los vean los clientes. Al tocar **Publicar en la web**, el panel guarda `data/catalog.json` en este repositorio y la web se actualiza sola en 1 o 2 minutos.

Para publicar, el panel necesita una llave de GitHub (se configura una sola vez en la pestaña *Conexión*, con permisos *Contents* y *Actions* de lectura y escritura sobre este repositorio). La llave queda guardada solo en el navegador de quien la carga. Sin llave se puede descargar la copia `.json` y subirla a mano.

> El panel es una página pública sin usuario y contraseña: cualquiera que entre puede jugar con un borrador en su propio navegador, pero **solo quien tiene la llave puede publicar cambios**.

## Base de datos, cuentas y clientes

La tienda tiene cuentas de clientes (`cuenta.html`): registro con nombre, apellido, mail, celular, DNI y ciudad, ingreso, recuperar contraseña, historial de pedidos y edición de datos. Cada compra queda guardada (con o sin cuenta) y en el panel aparecen las pestañas **Ventas** y **Clientes** con esa información.

- **Modo demo (como está ahora):** todo se guarda en el navegador de quien mira la web. Sirve para mostrarla sin configurar nada.
- **Modo real:** se activa conectando una base de datos gratuita de Supabase. Los pasos están en [`supabase/LEEME.md`](supabase/LEEME.md) y las tablas y reglas de seguridad en [`supabase/schema.sql`](supabase/schema.sql). Con la base conectada, el panel pide mail y contraseña, se abre desde cualquier compu y publica directo (ya no hace falta la llave de GitHub para los productos).

Las contraseñas las guarda Supabase encriptadas: nadie puede verlas. Los precios de cada pedido se recalculan en la base, y cada cliente solo ve sus propios datos.

## Stock, envíos y legales

- **Unidades:** en la tabla de *Productos* (columna *Unidades*) se carga cuántas hay; los productos con capacidad o color se cargan por variante. Un pedido **pendiente** reserva las unidades (la web muestra disponible = unidades − reservadas); al pasarlo a **confirmado, enviado o entregado** se descuentan; **cancelado** o borrar la venta las devuelve. Las ventas cargadas a mano siguen la misma regla. En la tienda las opciones agotadas se ven tachadas ("¡Últimas 2 unidades!").
- **Cancelados y Papelera:** un pedido cancelado (con motivo opcional) va a *Pedidos cancelados*, sigue apareciendo en los reportes como cancelado (Excel, PDF, contador) sin sumar en la facturación, y se puede reactivar. *Borrar* una venta la manda a la *Papelera* (motivo opcional): no cuenta en ningún lado (reportes, gráficos, exportaciones, Clientes) ni la ve el cliente, y se puede recuperar con el estado que tenía.
- **Envíos:** en *Ajustes* se carga el costo por provincia (y un valor para el resto del país). El checkout lo suma solo; arriba del monto de envío sin cargo no se cobra.
- **Legales:** Botón de arrepentimiento (`arrepentimiento.html`, con código de trámite y listado en *Ventas*), link a Defensa del Consumidor, y razón social, CUIT, dirección y horarios editables en *Ajustes*.
- **Google y anuncios:** datos estructurados de producto y tienda, `sitemap.xml` (se regenera con `python3 tools/build_pages.py`), y Google Analytics / Píxel de Meta que se activan cargando sus códigos en `js/config.js`.

## Opiniones, avisos de stock y mails automáticos

- **Opiniones** (ficha de producto): solo opinan clientes con cuenta que compraron ese producto (pedido confirmado, enviado o entregado). Se publican solas y el vendedor las oculta o borra en *Opiniones y avisos*. Suman estrellas a Google (datos estructurados).
- **Avisame cuando vuelva**: aparece cuando la opción elegida no tiene stock. Al cargar stock (o volver a marcar el producto con stock y publicar) la base manda el mail sola.
- **Mails automáticos**: "Recibimos tu pedido", "Tu pedido está en camino / listo para retirar" (al pasar el pedido a *Enviado*) y "Volvió el producto". Salen desde la base con [Resend](https://resend.com) vía `pg_net`. Se configuran en *Ajustes → Mails automáticos* (remitente + clave); mientras estén vacíos no sale nada. Todo queda en "Últimos mails".

## Ventas y reportes (pestaña *Ventas* del admin)

- **Pedidos de la web:** el checkout termina en la web con el código `OC-XXXXX` y el pedido entra solo al panel, arriba de *Ventas* en "Pedidos nuevos por confirmar" (contador en la pestaña, sonido y aviso; se revisa cada 30 segundos). El cliente puede además escribir por WhatsApp con un mensaje corto. Las ventas por Instagram o en persona se cargan con *+ Registrar venta*.
- **Ver resultados:** filtros por período, categoría, producto y forma de pago; total vendido, unidades, ticket promedio y comparación con el período anterior; gráfico mes a mes; productos más vendidos; ventas por categoría y por forma de pago; detalle de cada venta.
- **Exportar:** *Excel* descarga un archivo con 4 hojas (Resumen, Por mes, Productos, Detalle) según los filtros elegidos. *PDF* arma un reporte listo para imprimir o guardar como PDF.
- **Ejemplos:** al principio se muestran ventas de ejemplo para ver cómo funciona. *Borrar ejemplos* las elimina y deja solo las ventas reales.

> En modo demo las ventas se guardan en el navegador donde se cargan. Con la base de datos conectada quedan en la nube y los pedidos de la web entran solos.

## Dólar automático

`.github/workflows/dolar.yml` corre todos los días a las **8:00 de Argentina**, consulta [dolarapi.com](https://dolarapi.com) y actualiza `data/dolar.json`. La web toma de ahí la cotización elegida en el panel. Si un día la tarea no corre, la web intenta consultar la cotización en vivo. También se puede forzar desde el panel (*Dólar → Actualizar ahora*) o desde la pestaña *Actions* de GitHub.

## Datos

- `data/catalog.json`: productos, ajustes y guía de regalos (lo edita el panel).
- `data/dolar.json`: cotizaciones del día (lo actualiza la tarea automática).

Los precios de MacBook y del Plan Canje son los publicados por One Club. Los de iPhone y accesorios son de referencia y se reemplazan desde el panel.

## Estructura del código

```
css/styles.css     estilos de la tienda
css/admin.css      estilos del panel
js/art.js          ilustraciones de producto en SVG (originales, sin logos de marcas)
js/store.js        núcleo: datos, moneda, carrito, checkout, header y footer
js/pages/*.js      lógica de cada página
js/admin.js        panel del vendedor
tools/             plantillas para regenerar las páginas (python3 tools/build_pages.py)
```

## Publicar con GitHub Pages

1. *Settings → General*: el repositorio tiene que ser público (o tener un plan pago de GitHub).
2. *Settings → Pages*: *Deploy from a branch*, rama `main`, carpeta `/ (root)`.
3. La web queda en `https://<usuario>.github.io/OneClubTech/`.

## Datos del local y categorías (dic. 2026)
- Local: Río de Janeiro 137, piso 3, oficina 1 (arriba de Alma de Pueblo), Villa Allende, Córdoba. WhatsApp +54 9 3513 17-7283. Se editan en el panel → Ajustes; si quedan vacíos, la web usa estos (`OC.BASE` en `js/store.js`).
- Categorías (lista única en `OC.cats`, `js/store.js`; en el panel, `CATS` en `js/admin.js`): iPhone, MacBook, iPad, Apple Watch, Accesorios, Fundas, Vidrios, DJI, Hogar y electro, Termos y mates, Vaporizadores. Una categoría sin productos a la venta no aparece en la tienda ni en el inicio.
- Páginas: `servicio.html` (servicio técnico) y `empresas.html#mayoristas`. El bloque "Dónde estamos" (mapa) se inserta con `<div data-location></div>`; los links con `data-wa="mensaje"` abren WhatsApp.
- Productos nuevos del catálogo base: al abrir el panel se suman una sola vez al borrador (marca `semilla` en `data/catalog.json`). Hay que revisar precios y tocar *Publicar*.

