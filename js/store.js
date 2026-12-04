/* One Club · núcleo compartido por todas las páginas:
 * datos (catálogo + dólar), moneda, carrito, checkout, búsqueda, header y footer. */
(function () {
  "use strict";
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const canHover = matchMedia("(hover: hover)").matches;
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  const store = {
    get(k, d) { try { const v = localStorage.getItem("oc_" + k); return v ? JSON.parse(v) : d; } catch { return d; } },
    set(k, v) { try { localStorage.setItem("oc_" + k, JSON.stringify(v)); } catch { /* sin storage */ } },
  };
  const ss = {
    get(k) { try { return sessionStorage.getItem("oc_" + k); } catch { return null; } },
    set(k, v) { try { v == null ? sessionStorage.removeItem("oc_" + k) : sessionStorage.setItem("oc_" + k, v); } catch { /* */ } },
  };
  const params = new URLSearchParams(location.search);

  /* ---------------- datos ---------------- */
  const OC = (window.OC = { $, $$, esc, store, params, reduceMotion, canHover });
  let catalog, dolar, rate = 1480, currency = store.get("currency", "USD");

  if (params.get("borrador") === "1") ss.set("preview", "1");
  if (params.get("borrador") === "0") ss.set("preview", null);
  OC.preview = ss.get("preview") === "1" && !!store.get("draft", null);

  async function getJSON(url) {
    const r = await fetch(url, { cache: "no-cache" });
    if (!r.ok) throw new Error(url + " " + r.status);
    return r.json();
  }

  function computeRate() {
    const d = catalog.config.dolar || {};
    let r = d.fuente === "manual" ? +d.manual : dolar && dolar[d.fuente] && +dolar[d.fuente][d.tipo || "venta"];
    if (!r) r = +d.manual || 1480;
    rate = r * (1 + (+d.ajustePct || 0) / 100);
    OC.rate = rate;
  }

  async function refreshDolarLive() {
    // Si el archivo del día no se actualizó (ej. la tarea automática no corrió), se intenta en vivo.
    const age = dolar && dolar.actualizado ? Date.now() - new Date(dolar.actualizado).getTime() : Infinity;
    if (age < 30 * 3600e3) return false;
    try {
      const r = await fetch("https://dolarapi.com/v1/dolares", { cache: "no-store" });
      const list = await r.json();
      const pick = (casa) => list.find((x) => x.casa === casa);
      const map = { blue: "blue", oficial: "oficial", bolsa: "bolsa", tarjeta: "tarjeta" };
      const nd = { actualizado: new Date().toISOString(), fuente: "dolarapi.com (en vivo)" };
      Object.entries(map).forEach(([k, casa]) => { const x = pick(casa); if (x) nd[k] = { compra: x.compra, venta: x.venta }; });
      if (nd.blue) { dolar = nd; return true; }
    } catch { /* sin conexión: queda el último valor guardado */ }
    return false;
  }

  OC.ready = (async () => {
    const DB = window.DB;
    if (DB) await DB.ready;
    try {
      if (OC.preview) catalog = store.get("draft");
      else if (DB && DB.mode === "supabase") catalog = (await DB.catalog.get().catch(() => null)) || (await getJSON("data/catalog.json"));
      else catalog = await getJSON("data/catalog.json");
    } catch (e) {
      console.error("No se pudo cargar el catálogo", e);
      catalog = { config: { dolar: { fuente: "manual", manual: 1480 }, plans: { 1: 0 } }, products: [], gifts: [] };
    }
    try { dolar = await getJSON("data/dolar.json"); } catch { dolar = null; }
    // Si el vendedor actualizó la cotización desde el panel, se usa la más nueva.
    if (DB && DB.dolar) {
      const saved = await DB.dolar.get().catch(() => null);
      if (saved && saved.actualizado && (!dolar || !dolar.actualizado || new Date(saved.actualizado) > new Date(dolar.actualizado))) dolar = saved;
    }
    computeRate();
    OC.config = catalog.config;
    OC.products = catalog.products.filter((p) => p.stock !== false || OC.preview);
    OC.allProducts = catalog.products;
    OC.gifts = catalog.gifts || [];
    OC.dolar = dolar;
    if (DB) {
      DB.setProducts(catalog.products, catalog.config); DB.onChange(renderAccount); renderAccount();
      // Disponible = stock real − pedidos todavía no entregados.
      OC.inv = await (DB.inventory.available ? DB.inventory.available() : DB.inventory.all()).catch(() => ({}));
      // Si un producto lleva control de stock y no le queda nada, se muestra como sin stock.
      catalog.products.forEach((p) => { const m = OC.inv[p.id]; if (m && Object.keys(m).length && !Object.values(m).some((n) => n > 0)) p.stock = false; });
      OC.products = catalog.products.filter((p) => p.stock !== false || OC.preview);
    }
    renderBusiness();
    refreshDolarLive().then((changed) => { if (changed) { computeRate(); OC.dolar = dolar; renderDolarInfo(); OC.emit("currency"); } });
    return OC;
  })();

  OC.byId = (id) => OC.allProducts.find((p) => p.id === id);
  OC.inv = {};
  // Unidades disponibles de una combinación (null = sin control de stock).
  OC.stockOf = (p, labels) => { const m = OC.inv[p.id]; if (!m || !Object.keys(m).length) return null; return m[(labels || []).join("|")] || 0; };
  const listeners = {};
  OC.on = (ev, fn) => (listeners[ev] = listeners[ev] || []).push(fn);
  OC.emit = (ev, d) => (listeners[ev] || []).forEach((fn) => fn(d));

  /* ---------------- precios ---------------- */
  const nf0 = (n) => n.toLocaleString("es-AR", { maximumFractionDigits: 0 });
  OC.fmtUSD = (n) => "USD " + n.toLocaleString("es-AR", { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 });
  OC.fmtARS = (n) => "$ " + nf0(Math.round(n * rate));
  OC.fmt = (n) => (currency === "ARS" ? OC.fmtARS(n) : OC.fmtUSD(n));
  OC.fmtAlt = (n) => (currency === "ARS" ? OC.fmtUSD(n) : OC.fmtARS(n));
  OC.currency = () => currency;
  OC.setCurrency = (c) => {
    currency = c; store.set("currency", c);
    $$(".currency__btn").forEach((b) => b.classList.toggle("is-active", b.dataset.currency === c));
    renderCart(); OC.emit("currency");
  };
  OC.hasRange = (p) => (p.options || []).some((o) => o.values.some((v) => v.delta > 0));
  OC.unitPrice = (p, sel) => p.price + (p.options || []).reduce((s, o, i) => s + (+o.values[sel[i] || 0].delta || 0), 0);
  OC.plans = () => catalog.config.plans || { 1: 0 };
  OC.bestPlan = (n) => {
    // la mayor cantidad de cuotas sin interés
    const free = Object.entries(OC.plans()).filter(([, k]) => +k === 0).map(([q]) => +q).sort((a, b) => b - a)[0] || 1;
    return free > 1 ? `${free} cuotas sin interés de ${OC.fmt(n / free)}` : "";
  };

  /* ---------------- arte ---------------- */
  OC.firstColor = (p) => { const o = (p.options || []).find((o) => o.name === "Color"); return o ? o.values[0].swatch : null; };
  OC.art = (p, color) => {
    if (p.image) return `<img src="${esc(p.image)}" alt="${esc(p.name)}" class="art art--photo" loading="lazy" />`;
    const [type, arg] = p.art || ["phone", "pro"];
    const c = color || OC.firstColor(p);
    if (type === "phone") return Art.render("phone", c || "#2b2f3a", arg);
    if (type === "case") return Art.render("case", c || arg || "#ff4a1c");
    if (type === "watch") return Art.render("watch", c || "#ff4a1c");
    if (type === "laptop") return Art.render("laptop", arg || "#c9ccd1");
    if (["tablet", "thermos", "mate", "tumbler"].includes(type)) return Art.render(type, c || arg, (p.art || [])[2]);
    return Art.render(type, arg);
  };
  OC.tint = (p) => OC.firstColor(p) || (p.cat === "mac" ? "#ff4a1c" : "#ff4a1c");
  /* Categorías de la tienda (una sola lista para menú, filtros, footer e inicio). */
  OC.cats = [
    { key: "iphone", label: "iPhone", sub: "Toda la línea, nueva en caja sellada. Con funda y vidrio templado de regalo.", href: "tienda.html?cat=iphone" },
    { key: "mac", label: "MacBook", sub: "Air y Pro con chip M5. Precios publicados en dólares.", href: "mac.html" },
    { key: "ipad", label: "iPad", sub: "Para estudiar, dibujar o trabajar. Nuevos en caja sellada y con garantía oficial." },
    { key: "watch", label: "Apple Watch", sub: "Salud, entrenamiento y notificaciones en tu muñeca." },
    { key: "accesorios", label: "Accesorios", sub: "Auriculares, carga, AirTag y más para tus equipos." },
    { key: "fundas", label: "Fundas", sub: "MagSafe, silicona, cuero y nuestra edición One Club." },
    { key: "vidrios", label: "Vidrios templados", sub: "Protección 9H para pantalla y cámara." },
    { key: "dji", label: "DJI", sub: "Drones, cámaras de bolsillo y de acción para filmar todo." },
    { key: "hogar", label: "Hogar y electro", sub: "Electrodomésticos y artículos para la casa." },
    { key: "termos", label: "Termos y mates", sub: "Termos, mates y vasos térmicos. También personalizados con tu logo." },
    { key: "vapes", label: "Vaporizadores", sub: "Vaporizadores y cigarrillos electrónicos. Venta exclusiva a mayores de 18 años." },
  ];
  OC.cats.forEach((c) => { c.href = c.href || `tienda.html?cat=${c.key}`; });
  OC.catLabel = Object.fromEntries(OC.cats.map((c) => [c.key, c.label]));
  /* Datos reales del local. Lo que se cargue en el panel (Ajustes) tiene prioridad. */
  OC.BASE = {
    whatsapp: "5493513177283", telefono: "+54 9 3513 17-7283",
    negocio: { direccion: "Río de Janeiro 137, piso 3, oficina 1", referencia: "Arriba de Alma de Pueblo", ciudad: "Villa Allende", cp: "5105",
      horarios: "Lunes a viernes de 9 a 18 h · Sábados y domingos cerrado", horariosSchema: "Mo-Fr 09:00-18:00",
      mapsUrl: "https://www.google.com/maps/search/?api=1&query=R%C3%ADo%20de%20Janeiro%20137%2C%20Villa%20Allende%2C%20C%C3%B3rdoba" },
  };
  OC.url = (p) => `producto.html?id=${encodeURIComponent(p.id)}`;

  /* tarjeta de producto compartida */
  OC.card = (p, i = 0) => {
    const col = (p.options || []).find((o) => o.name === "Color");
    return `<article class="card" style="animation-delay:${Math.min(i * 0.05, 0.5)}s;--tint:${esc(OC.tint(p))}">
      <a class="card__media" href="${OC.url(p)}" aria-label="Ver ${esc(p.name)}">
        ${OC.art(p)}
        ${p.tag ? `<span class="tag card__tag ${p.rank <= 3 ? "tag--hot" : ""}">${esc(p.tag)}</span>` : ""}
        ${p.stock === false ? `<span class="tag card__tag card__tag--out">Sin stock</span>` : ""}
      </a>
      <div class="card__body">
        <a class="card__name" href="${OC.url(p)}">${esc(p.name)}</a>
        ${col ? `<div class="swatches">${col.values.slice(0, 6).map((v) => `<span class="swatch" style="background:${esc(v.swatch)}" title="${esc(v.label)}"></span>`).join("")}</div>` : `<div class="card__meta">${esc(OC.catLabel[p.cat] || "")}</div>`}
        <div class="card__foot">
          <div class="price">${OC.hasRange(p) ? '<span class="price__from">Desde </span>' : ""}${OC.fmt(p.price)}${p.price >= 100 && OC.bestPlan(p.price) ? `<small>${esc(OC.bestPlan(p.price))}</small>` : ""}</div>
          <button class="add-btn" data-quick="${esc(p.id)}" aria-label="Agregar ${esc(p.name)} al carrito">+</button>
        </div>
      </div>
    </article>`;
  };

  /* favoritos + quick add (delegado para cualquier grilla) */
  OC.favs = new Set(store.get("favs", []));
  document.addEventListener("click", (e) => {
    const fav = e.target.closest("[data-fav]");
    if (fav) {
      const id = fav.dataset.fav;
      OC.favs.has(id) ? OC.favs.delete(id) : OC.favs.add(id);
      store.set("favs", [...OC.favs]);
      fav.classList.toggle("is-on"); fav.setAttribute("aria-pressed", OC.favs.has(id));
      toast(OC.favs.has(id) ? "Guardado en favoritos" : "Quitado de favoritos", "♥");
      return;
    }
    const q = e.target.closest("[data-quick]");
    if (q) {
      const p = OC.byId(q.dataset.quick);
      if (!p) return;
      if (p.options && p.options.length) location.href = OC.url(p);
      else OC.addToCart(p, [], 1, q);
    }
  });

  /* ---------------- layout: header, footer, overlays ---------------- */
  const page = document.body.dataset.page;
  const navItems = [
    ["servicio", "servicio.html", "Servicio técnico"],
    ["canje", "canje.html", "Plan Canje"],
    ["empresas", "empresas.html", "Empresas"],
    ["ayuda", "ayuda.html", "Ayuda"],
  ];
  const activeKey = page;
  // Barra de categorías: cada categoría a la vista, sin agrupar
  const activeCat = page === "tienda" ? params.get("cat") || "" : page === "mac" ? "mac" : page === "producto" ? "" : null;
  const ring = (cls, id) => `<svg class="${cls}" viewBox="0 0 100 100" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff2e12"/><stop offset="1" stop-color="#ff6a00"/></linearGradient></defs><circle cx="50" cy="50" r="27" fill="none" stroke="url(#${id})" stroke-width="15" stroke-dasharray="155.6 14" transform="rotate(-58 50 50)"/></svg>`;
  OC.ring = ring;

  const headerHTML = `
  ${OC.preview ? `<div class="preview-bar">Estás viendo el <strong>borrador</strong> del panel. Los clientes todavía no lo ven. <a href="?borrador=0">Salir de la vista previa</a></div>` : ""}
  <header class="header" id="header">
    <div class="container header__inner">
      <a href="index.html" class="brand" aria-label="One Club, inicio">${ring("brand__logo", "lgH")}<span class="brand__name">One Club</span></a>
      <nav class="nav" id="nav" aria-label="Principal">
        ${navItems.map(([k, href, label]) => `<a href="${href}" class="${k === activeKey ? "is-active" : ""}">${label}</a>`).join("")}
      </nav>
      <div class="header__actions">
        <div class="currency" role="group" aria-label="Moneda">
          <button class="currency__btn ${currency === "USD" ? "is-active" : ""}" data-currency="USD">USD</button>
          <button class="currency__btn ${currency === "ARS" ? "is-active" : ""}" data-currency="ARS">ARS</button>
        </div>
        <button class="icon-btn" id="searchOpen" aria-label="Buscar"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg></button>
        <a class="icon-btn account-btn" id="accountBtn" href="cuenta.html" aria-label="Mi cuenta"><svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7"/></svg><span class="account-btn__dot" hidden></span></a>
        <button class="icon-btn cart-btn" id="cartOpen" aria-label="Abrir carrito"><svg viewBox="0 0 24 24"><path d="M5 7h14l-1.2 11.2a2 2 0 0 1-2 1.8H8.2a2 2 0 0 1-2-1.8L5 7Z"/><path d="M9 7V6a3 3 0 0 1 6 0v1"/></svg><span class="cart-btn__count" id="cartCount">0</span></button>
        <button class="icon-btn menu-btn" id="menuBtn" aria-label="Menú" aria-expanded="false"><span></span><span></span></button>
      </div>
    </div>
  </header>
  <nav class="catbar" aria-label="Categorías"><div class="container catbar__inner">
    <a href="tienda.html" class="${activeCat === "" && page === "tienda" ? "is-active" : ""}">Todo</a>
    ${OC.cats.map((c) => `<a href="${c.href}" class="${c.key === activeCat ? "is-active" : ""}">${c.key === "vidrios" ? "Vidrios" : c.label}</a>`).join("")}
  </div></nav>`;

  const footerHTML = `
  <footer class="footer">
    <div class="container footer__pay">
      <span class="footer__pay-label">Medios de pago</span>
      <span class="paychip">Visa</span><span class="paychip">Mastercard</span><span class="paychip">American Express</span><span class="paychip">Mercado Pago</span><span class="paychip">Transferencia</span><span class="paychip">Efectivo ARS / USD</span>
    </div>
    <div class="container footer__grid">
      <div class="footer__brand">
        <a href="index.html" class="brand">${ring("brand__logo", "lgF")}<span class="brand__name">One Club</span></a>
        <p><b>Tecnología y mucho más.</b><br/>Apple, DJI, hogar, termos y mates. Servicio técnico especializado, regalos empresariales con tu logo y ventas mayoristas y minoristas.<br/>Envíos a todo el país desde Villa Allende, Córdoba.</p>
        <p class="footer__dolar" id="dolarInfo"></p>
      </div>
      <div><h4>Tienda</h4>${OC.cats.map((c) => `<a href="${c.href}">${c.label}</a>`).join("")}</div>
      <div><h4>One Club</h4><a href="servicio.html">Servicio técnico</a><a href="empresas.html">Regalos empresariales</a><a href="empresas.html#mayoristas">Ventas mayoristas</a><a href="canje.html">Plan Canje</a><a href="navidad.html">Guía de regalos</a><a href="ayuda.html#cuotas">Cuotas</a><a href="ayuda.html">Preguntas frecuentes</a><a href="cuenta.html">Mi cuenta</a><a href="privacidad.html">Privacidad</a></div>
      <div><h4>Contacto</h4><a id="footWa" href="#" target="_blank" rel="noopener">WhatsApp</a><a id="footTel" href="#"></a><a href="https://www.instagram.com/oneclubtech/" target="_blank" rel="noopener">Instagram @oneclubtech</a><span id="footAddr">Villa Allende, Córdoba</span><span id="footHours"></span><a href="admin.html" class="footer__admin">Acceso vendedor</a></div>
    </div>
    <div class="container footer__legal">
      <a class="footer__arrep" href="arrepentimiento.html">Botón de arrepentimiento</a>
      <a href="https://www.argentina.gob.ar/produccion/defensadelconsumidor/formulario" target="_blank" rel="noopener">Defensa de las y los Consumidores. Para reclamos ingresá acá</a>
      <a href="privacidad.html">Privacidad</a>
      <a href="ayuda.html#cambios">Cambios y devoluciones</a>
      <span id="footFiscal"></span>
    </div>
    <div class="container footer__bottom">
      <span>© ${new Date().getFullYear()} One Club. Todos los derechos reservados.</span>
      <span class="footer__note">iPhone, MacBook y demás nombres de productos son marcas de sus respectivos dueños. One Club es un revendedor independiente. Precios en USD sujetos a stock; en pesos según la cotización del día.</span>
    </div>
  </footer>

  <div class="search-overlay" id="searchOverlay" hidden>
    <div class="search-overlay__box">
      <label class="search search--big"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><input type="search" id="globalSearch" placeholder="¿Qué estás buscando?" autocomplete="off" /><kbd>Esc</kbd></label>
      <div class="search-overlay__results" id="globalResults"></div>
    </div>
  </div>

  <aside class="drawer" id="cartDrawer" aria-hidden="true" aria-label="Carrito">
    <div class="drawer__backdrop" data-close-cart></div>
    <div class="drawer__panel">
      <div class="drawer__head"><h3>Tu carrito</h3><button class="modal__close" data-close-cart aria-label="Cerrar carrito">✕</button></div>
      <div class="drawer__ship" id="shipBar"></div>
      <div class="drawer__items" id="cartItems"></div>
      <div class="drawer__foot">
        <div class="drawer__row"><span>Subtotal</span><strong id="cartSubtotal">USD 0</strong></div>
        <div class="drawer__row drawer__row--muted"><span id="cartAltLabel">En pesos</span><span id="cartArs">—</span></div>
        <button class="btn btn--primary btn--block" id="checkoutBtn">Finalizar compra</button>
        <button class="btn btn--text btn--block" data-close-cart>Seguir comprando</button>
      </div>
    </div>
  </aside>

  <div class="modal" id="checkoutModal" hidden role="dialog" aria-modal="true" aria-labelledby="coTitle">
    <div class="modal__backdrop" data-close></div>
    <div class="modal__panel modal__panel--narrow">
      <button class="modal__close" data-close aria-label="Cerrar">✕</button>
      <div class="checkout">
        <ol class="checkout__steps"><li class="is-active">Datos</li><li>Entrega y pago</li><li>Confirmación</li></ol>
        <form id="checkoutForm" novalidate>
          <div class="co-step is-active" data-step="1">
            <h3 id="coTitle">¿A quién se lo enviamos?</h3>
            <p class="co-login" id="coLogin"></p>
            <div class="form__grid">
              <label class="field field--full"><span>Nombre y apellido</span><input id="coNombre" name="nombre" required autocomplete="name" /></label>
              <label class="field"><span>Teléfono</span><input id="coTel" name="tel" required autocomplete="tel" inputmode="tel" /></label>
              <label class="field"><span>Email</span><input id="coEmail" name="email" type="email" required autocomplete="email" /></label>
              <label class="check field--full"><input type="checkbox" name="promos" id="coPromos" /><span>Quiero recibir promos y lanzamientos por mail o WhatsApp</span></label>
            </div>
            <button type="button" class="btn btn--primary btn--block" data-next>Continuar</button>
          </div>
          <div class="co-step" data-step="2">
            <h3>Entrega y pago</h3>
            <div class="radio-cards">
              <label class="radio-card"><input type="radio" name="entrega" value="Retiro en Villa Allende" checked /><span><strong>Retiro en Villa Allende</strong><small>Sin cargo · Río de Janeiro 137, piso 3</small></span></label>
              <label class="radio-card"><input type="radio" name="entrega" value="Envío a domicilio" /><span><strong>Envío a domicilio</strong><small>Asegurado, a todo el país</small></span></label>
            </div>
            <div class="form__grid co-address" hidden>
              <label class="field"><span>Provincia</span><select class="select select--full" id="coProv" name="provincia"><option>Córdoba</option><option>Buenos Aires</option><option>Ciudad de Buenos Aires</option><option>Santa Fe</option><option>Mendoza</option><option>Tucumán</option><option>Entre Ríos</option><option>Salta</option><option>Misiones</option><option>Chaco</option><option>Corrientes</option><option>Santiago del Estero</option><option>San Juan</option><option>Jujuy</option><option>Río Negro</option><option>Neuquén</option><option>Formosa</option><option>Chubut</option><option>San Luis</option><option>Catamarca</option><option>La Rioja</option><option>La Pampa</option><option>Santa Cruz</option><option>Tierra del Fuego</option></select></label>
              <label class="field"><span>Dirección y ciudad</span><input id="coDir" name="direccion" autocomplete="street-address" /></label>
            </div>
            <div class="co-totals" id="coTotals"></div>
            <div class="radio-cards radio-cards--3">
              <label class="radio-card"><input type="radio" name="pago" value="Transferencia" checked /><span><strong>Transferencia</strong><small>Pesos o USD</small></span></label>
              <label class="radio-card"><input type="radio" name="pago" value="Efectivo" /><span><strong>Efectivo</strong><small>ARS o USD</small></span></label>
              <label class="radio-card"><input type="radio" name="pago" value="Tarjeta en cuotas" /><span><strong>Tarjeta</strong><small>En cuotas</small></span></label>
            </div>
            <div class="co-actions"><button type="button" class="btn btn--ghost" data-prev>Volver</button><button type="submit" class="btn btn--primary btn--grow">Confirmar pedido</button></div>
          </div>
        </form>
        <div class="co-step co-done" data-step="3">
          <svg class="co-done__ring" viewBox="0 0 100 100"><defs><linearGradient id="cdg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff2e12"/><stop offset="1" stop-color="#ff6a00"/></linearGradient></defs><circle cx="50" cy="50" r="40" fill="none" stroke="url(#cdg)" stroke-width="8" stroke-dasharray="232 19.3" transform="rotate(-58 50 50)"/><path d="m34 51 11 11 22-24" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/></svg>
          <h3>¡Recibimos tu pedido!</h3>
          <p class="co-code">Código <strong id="coCode"></strong></p>
          <p id="coNext">Te escribimos en el día para confirmar el pago y coordinar la entrega.</p>
          <div class="co-receipt" id="coReceipt"></div>
          <p class="co-saved" id="coSaved" hidden></p>
          <div class="co-actions co-actions--col">
            <a class="btn btn--primary btn--block" id="coMine" href="cuenta.html">Ver mi pedido</a>
            <a class="btn btn--ghost btn--block" id="coWhatsapp" target="_blank" rel="noopener">¿Tenés dudas? Hablanos por WhatsApp</a>
          </div>
        </div>
      </div>
    </div>
  </div>

  <div class="toast-wrap" id="toasts" aria-live="polite"></div>
  <a class="fab" href="https://wa.me/5493513177283" target="_blank" rel="noopener" aria-label="Escribinos por WhatsApp"><svg viewBox="0 0 24 24"><path d="M12 3c5 0 9 3.6 9 8.2 0 4.6-4 8.2-9 8.2-1 0-2-.1-2.9-.4L4 20.5l1.2-3.8C3.8 15.3 3 13.4 3 11.2 3 6.6 7 3 12 3Z"/></svg><span>¿Consultas?</span></a>
    <div class="scroll-progress" id="scrollProgress" aria-hidden="true"></div>`;

  $("#oc-header").outerHTML = headerHTML;
  $("#oc-footer").outerHTML = footerHTML;

  /* header: scroll, menú, moneda */
  const header = $("#header"), progress = $("#scrollProgress");
  const onScroll = () => {
    const y = scrollY; header.classList.toggle("is-scrolled", y > 10);
    const h = document.documentElement.scrollHeight - innerHeight;
    progress.style.transform = `scaleX(${h > 0 ? y / h : 0})`;
  };
  addEventListener("scroll", onScroll, { passive: true }); onScroll();

  /* botón flotante: en el celu se corre al bajar y mientras escribís, para no tapar botones ni campos */
  const fab = $(".fab");
  if (fab) {
    const small = matchMedia("(max-width: 760px)");
    let lastY = scrollY, typing = false;
    const fabUpdate = () => {
      const y = scrollY, down = y > lastY + 4, up = y < lastY - 4;
      const atEnd = y + innerHeight >= document.documentElement.scrollHeight - 140;
      if (small.matches) {
        if (down && y > 120) fab.classList.add("fab--away");
        else if (up || y <= 120) fab.classList.remove("fab--away");
        fab.classList.toggle("fab--hide", typing || atEnd);
      } else fab.classList.remove("fab--away", "fab--hide");
      if (down || up) lastY = y;
    };
    addEventListener("scroll", fabUpdate, { passive: true });
    document.addEventListener("focusin", (e) => { if (e.target.matches("input:not([type=checkbox]):not([type=radio]), textarea, select")) { typing = true; fabUpdate(); } });
    document.addEventListener("focusout", () => { typing = false; setTimeout(fabUpdate, 50); });
  }
  const menuBtn = $("#menuBtn"), nav = $("#nav");
  menuBtn.addEventListener("click", () => menuBtn.setAttribute("aria-expanded", nav.classList.toggle("is-open")));
  $$(".currency__btn").forEach((b) => b.addEventListener("click", () => OC.setCurrency(b.dataset.currency)));

  function renderDolarInfo() {
    const el = $("#dolarInfo"); if (!el || !catalog) return;
    const d = catalog.config.dolar || {};
    const name = { blue: "Dólar blue", oficial: "Dólar oficial", bolsa: "Dólar MEP", tarjeta: "Dólar tarjeta", manual: "Cotización" }[d.fuente] || "Cotización";
    const when = dolar && dolar.actualizado && d.fuente !== "manual" ? ` · actualizado ${new Date(dolar.actualizado).toLocaleString("es-AR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}` : "";
    el.textContent = `${name}: $ ${nf0(Math.round(rate))}${when}`;
  }

  /* glow del cursor + botones magnéticos + reveal */
  const revealObs = new IntersectionObserver((entries) => entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("is-in"); revealObs.unobserve(e.target); } }), { threshold: 0.1 });
  OC.reveal = (root = document) => {
    const groups = new Map();
    $$(".reveal:not(.is-in)", root).forEach((el) => {
      const i = groups.get(el.parentElement) || 0; groups.set(el.parentElement, i + 1);
      el.style.setProperty("--d", Math.min(i * 0.08, 0.5) + "s"); revealObs.observe(el);
    });
  };
  OC.tilt = (root = document) => $$(".tilt", root).forEach((card) => {
    card.addEventListener("pointermove", (e) => {
      const r = card.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      card.style.setProperty("--mx", x * 100 + "%"); card.style.setProperty("--my", y * 100 + "%");
      if (!reduceMotion) card.style.transform = `perspective(900px) rotateY(${(x - 0.5) * 6}deg) rotateX(${(0.5 - y) * 6}deg)`;
    });
    card.addEventListener("pointerleave", () => (card.style.transform = ""));
  });

  /* ---------------- modales ---------------- */
  let lastFocus = null;
  OC.openModal = (m) => { lastFocus = document.activeElement; m.hidden = false; document.body.classList.add("is-locked"); setTimeout(() => { const f = $("input, button:not(.modal__close)", $(".modal__panel", m)); f && f.focus(); }, 50); };
  OC.closeModal = (m) => { m.hidden = true; if (!$$(".modal").some((x) => !x.hidden) && !drawer.classList.contains("is-open")) document.body.classList.remove("is-locked"); lastFocus && lastFocus.focus && lastFocus.focus(); };
  document.addEventListener("click", (e) => { const m = e.target.closest(".modal"); if (m && e.target.closest("[data-close]")) OC.closeModal(m); });

  /* ---------------- carrito ---------------- */
  let cart = store.get("cart", []);
  const drawer = $("#cartDrawer");
  const saveCart = () => store.set("cart", cart);
  const cartTotal = () => cart.reduce((s, i) => s + i.price * i.qty, 0);

  OC.addToCart = (p, opts, qty = 1, fromEl, price = p.price, color = null) => {
    const key = p.id + "|" + opts.join("|");
    const ex = cart.find((i) => i.key === key);
    const max = Math.min(10, OC.stockOf(p, opts) ?? 10);
    if ((ex ? ex.qty : 0) + qty > max) {
      if ((ex ? ex.qty : 0) >= max) { toast(max === 1 ? "Ya tenés en el carrito la última unidad" : max ? `Ya tenés en el carrito las ${max} unidades que quedan` : "Sin stock en esta opción", "!"); return; }
      qty = max - (ex ? ex.qty : 0);
    }
    if (ex) ex.qty = Math.min(10, ex.qty + qty);
    else cart.push({ key, id: p.id, name: p.name, opts, qty, price, color });
    saveCart(); renderCart(); flyToCart(fromEl);
    OC.track("add_to_cart", price * qty, [{ id: p.id, name: p.name, price, qty }]);
    const btn = $("#cartOpen"); btn.classList.remove("is-bump"); void btn.offsetWidth; btn.classList.add("is-bump");
    toast(`${p.name} agregado al carrito`, "✓", { label: "Ver carrito", fn: OC.openCart });
  };

  function flyToCart(el) {
    if (!el || reduceMotion) return;
    const a = el.getBoundingClientRect(), b = $("#cartOpen").getBoundingClientRect();
    const dot = document.createElement("div");
    dot.style.cssText = `position:fixed;z-index:500;left:${a.left + a.width / 2 - 9}px;top:${a.top + a.height / 2 - 9}px;width:18px;height:18px;border-radius:50%;background:linear-gradient(135deg,#ff2e12,#ff6a00);box-shadow:0 0 20px #ff4a1c;pointer-events:none`;
    document.body.appendChild(dot);
    const dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = b.top + b.height / 2 - (a.top + a.height / 2);
    dot.animate([{ transform: "translate(0,0) scale(1)" }, { transform: `translate(${dx * 0.5}px, ${dy - 120}px) scale(1.2)`, offset: 0.5 }, { transform: `translate(${dx}px, ${dy}px) scale(.3)`, opacity: 0.6 }],
      { duration: 800, easing: "cubic-bezier(.5,0,.5,1)" }).onfinish = () => dot.remove();
  }

  function renderCart() {
    if (!catalog) return;
    const count = cart.reduce((s, i) => s + i.qty, 0);
    const c = $("#cartCount"); c.textContent = count; c.classList.toggle("is-visible", count > 0);
    const total = cartTotal();
    $("#cartSubtotal").textContent = OC.fmt(total);
    $("#cartAltLabel").textContent = currency === "ARS" ? "En dólares" : "En pesos";
    $("#cartArs").textContent = OC.fmtAlt(total);
    $("#checkoutBtn").disabled = !cart.length;
    const free = +catalog.config.freeShippingUSD || 0, left = free - total;
    $("#shipBar").innerHTML = free ? (left > 0 ? `Te faltan <strong>${OC.fmt(left)}</strong> para el <strong>envío sin cargo</strong>` : `🎉 <strong>¡Tenés envío sin cargo!</strong> a todo el país`) +
      `<div class="ship-bar"><i style="width:${Math.min(100, (total / free) * 100)}%"></i></div>` : "Envíos a todo el país";
    const items = $("#cartItems");
    if (!cart.length) {
      items.innerHTML = `<div class="cart-empty">${Art.render("case", "#1e1e1e")}<p>Tu carrito está vacío.</p><a href="tienda.html" class="btn btn--ghost btn--sm">Ir a la tienda</a></div>`;
      return;
    }
    items.innerHTML = cart.map((i, idx) => {
      const p = OC.byId(i.id);
      return `<div class="ci">
        <a class="ci__art" href="${p ? OC.url(p) : "#"}">${p ? OC.art(p, i.color) : ""}</a>
        <div><div class="ci__name">${esc(i.name)}</div><div class="ci__opts">${esc(i.opts.join(" · ")) || "&nbsp;"}</div>
          <div class="qty qty--sm"><button data-cq="${idx}" data-d="-1" aria-label="Menos">−</button><span>${i.qty}</span><button data-cq="${idx}" data-d="1" aria-label="Más">+</button></div></div>
        <div class="ci__right"><span class="ci__price">${OC.fmt(i.price * i.qty)}</span><button class="ci__remove" data-rm="${idx}">Quitar</button></div>
      </div>`;
    }).join("");
  }
  $("#cartItems").addEventListener("click", (e) => {
    const q = e.target.closest("[data-cq]"), rm = e.target.closest("[data-rm]");
    if (q) { const it = cart[+q.dataset.cq]; it.qty += +q.dataset.d; if (it.qty < 1) cart.splice(+q.dataset.cq, 1); else { const pp = OC.byId(it.id); const mx = Math.min(10, (pp && OC.stockOf(pp, it.opts)) ?? 10); if (it.qty > mx) toast(mx === 1 ? "Queda 1 unidad de esta opción" : `Quedan ${mx} unidades de esta opción`, "!"); it.qty = Math.min(mx, it.qty); } }
    else if (rm) cart.splice(+rm.dataset.rm, 1);
    else return;
    saveCart(); renderCart();
  });
  OC.openCart = () => { drawer.classList.add("is-open"); drawer.setAttribute("aria-hidden", "false"); document.body.classList.add("is-locked"); };
  const closeCart = () => { drawer.classList.remove("is-open"); drawer.setAttribute("aria-hidden", "true"); if (!$$(".modal").some((x) => !x.hidden)) document.body.classList.remove("is-locked"); };
  $("#cartOpen").addEventListener("click", OC.openCart);
  drawer.addEventListener("click", (e) => { if (e.target.closest("[data-close-cart]")) closeCart(); });

  /* ---------------- datos del negocio (footer y Google) ---------------- */
  function renderBusiness() {
    const own = (catalog.config && catalog.config.negocio) || {};
    const n = { ...OC.BASE.negocio };
    Object.entries(own).forEach(([k, v]) => { if (v) n[k] = v; });
    if (own.direccion && !own.mapsUrl) n.mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(own.direccion + ", " + (n.ciudad || "Córdoba"))}`;
    OC.negocio = n;
    catalog.config.whatsapp = catalog.config.whatsapp || OC.BASE.whatsapp;
    const wa = catalog.config.whatsapp.replace(/\D/g, "");
    OC.telefono = wa === OC.BASE.whatsapp ? OC.BASE.telefono : "+" + wa;
    $("#footWa").href = OC.waLink("¡Hola One Club! Quería hacerles una consulta.");
    $("#footWa").textContent = `WhatsApp ${OC.telefono}`;
    $("#footTel").href = "tel:+" + wa; $("#footTel").textContent = "Llamanos";
    const fab = $(".fab"); if (fab) fab.href = OC.waLink("¡Hola One Club! Quería hacerles una consulta.");
    $("#footAddr").innerHTML = `<a href="${esc(n.mapsUrl)}" target="_blank" rel="noopener">${esc(n.direccion)}${n.referencia ? ` (${esc(n.referencia.charAt(0).toLowerCase() + n.referencia.slice(1))})` : ""}, ${esc(n.ciudad)}, Córdoba</a>`;
    if (n.horarios) $("#footHours").textContent = n.horarios;
    $$("[data-location]").forEach((el) => (el.innerHTML = OC.locationHTML()));
    // Cualquier link con data-wa="mensaje" abre WhatsApp con ese mensaje
    $$("[data-wa]").forEach((a) => (a.href = OC.waLink(a.dataset.wa || "¡Hola One Club!")));
    const fiscal = [n.razonSocial, n.cuit && "CUIT " + n.cuit].filter(Boolean).join(" · ");
    $("#footFiscal").innerHTML = (fiscal ? esc(fiscal) : "") + (n.dataFiscalUrl ? ` <a href="${esc(n.dataFiscalUrl)}" target="_blank" rel="noopener" class="footer__qr">Data fiscal</a>` : "");
    // Datos estructurados para Google (tienda local)
    const ld = { "@context": "https://schema.org", "@type": "Store", name: "One Club", url: new URL("index.html", location.href).href.replace(/index\.html$/, ""),
      logo: new URL("assets/logo.svg", location.href).href, sameAs: [`https://www.instagram.com/${catalog.config.instagram || "oneclubtech"}/`],
      description: "Tecnología y mucho más: iPhone, MacBook, iPad, Apple Watch, DJI, hogar, termos y mates. Servicio técnico, regalos empresariales y ventas mayoristas. Envíos a todo el país.",
      address: { "@type": "PostalAddress", streetAddress: n.direccion, addressLocality: n.ciudad, postalCode: n.cp || undefined, addressRegion: "Córdoba", addressCountry: "AR" },
      hasMap: n.mapsUrl, areaServed: "AR", telephone: "+" + wa, openingHours: n.horariosSchema || undefined };
    OC.jsonLd("store", ld);
  }
  /* Bloque "Dónde estamos" (inicio, ayuda y servicio técnico): <div data-location></div> */
  OC.locationHTML = () => {
    const n = OC.negocio || OC.BASE.negocio;
    const q = encodeURIComponent(`${n.direccion}, ${n.ciudad}, Córdoba, Argentina`);
    return `<div class="loc">
      <div class="loc__info">
        <span class="kicker">Dónde estamos</span>
        <h2 class="section__title">Te esperamos en <span class="grad">${esc(n.ciudad)}.</span></h2>
        <p class="loc__addr"><b>${esc(n.direccion)}</b>${n.referencia ? `<br/>${esc(n.referencia)}` : ""}<br/>${esc(n.ciudad)}, Córdoba</p>
        <p class="loc__hours">${n.horarios ? esc(n.horarios) : "Coordinamos día y horario por WhatsApp."}</p>
        <div class="loc__actions">
          <a class="btn btn--primary" href="${esc(OC.waLink("¡Hola One Club! Quiero pasar por el local."))}" target="_blank" rel="noopener">Escribinos por WhatsApp</a>
          <a class="btn btn--ghost" href="${esc(n.mapsUrl)}" target="_blank" rel="noopener">Cómo llegar</a>
        </div>
        <p class="loc__tel">O llamanos al <a href="tel:+${esc((OC.config.whatsapp || OC.BASE.whatsapp).replace(/\D/g, ""))}">${esc(OC.telefono || OC.BASE.telefono)}</a></p>
      </div>
      <div class="loc__map"><iframe title="Mapa: ${esc(n.direccion)}, ${esc(n.ciudad)}" src="https://maps.google.com/maps?q=${q}&z=16&output=embed" loading="lazy" referrerpolicy="no-referrer-when-downgrade"></iframe></div>
    </div>`;
  };
  OC.jsonLd = (id, obj) => {
    let s = document.getElementById("ld-" + id);
    if (!s) { s = document.createElement("script"); s.type = "application/ld+json"; s.id = "ld-" + id; document.head.appendChild(s); }
    s.textContent = JSON.stringify(obj);
  };

  /* ---------------- medición (Google Analytics / Píxel de Meta) ---------------- */
  const cfgA = window.OC_CONFIG || {};
  OC.track = () => {};
  if (cfgA.googleAnalyticsId || cfgA.metaPixelId) {
    if (cfgA.googleAnalyticsId) {
      const g = document.createElement("script"); g.async = true; g.src = "https://www.googletagmanager.com/gtag/js?id=" + encodeURIComponent(cfgA.googleAnalyticsId); document.head.appendChild(g);
      window.dataLayer = window.dataLayer || []; window.gtag = function () { window.dataLayer.push(arguments); };
      gtag("js", new Date()); gtag("config", cfgA.googleAnalyticsId);
    }
    if (cfgA.metaPixelId) {
      /* eslint-disable */
      !function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version="2.0";n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,"script","https://connect.facebook.net/en_US/fbevents.js");
      /* eslint-enable */
      fbq("init", cfgA.metaPixelId); fbq("track", "PageView");
    }
    // Eventos estándar: add_to_cart, begin_checkout, purchase
    OC.track = (ev, value, items) => {
      try {
        if (window.gtag) gtag("event", ev, { currency: "USD", value, items: (items || []).map((i) => ({ item_id: i.id, item_name: i.name, price: i.price, quantity: i.qty })) });
        if (window.fbq) fbq("track", { add_to_cart: "AddToCart", begin_checkout: "InitiateCheckout", purchase: "Purchase" }[ev] || ev, { currency: "USD", value });
      } catch { /* sin medición */ }
    };
  }

  /* ---------------- cuenta ---------------- */
  function renderAccount() {
    const b = $("#accountBtn"); if (!b || !window.DB) return;
    const u = window.DB.user;
    b.setAttribute("aria-label", u ? `Mi cuenta (${u.nombre || u.email})` : "Ingresar o crear cuenta");
    b.title = u ? `Hola, ${u.nombre || u.email}` : "Ingresar";
    $(".account-btn__dot", b).hidden = !u;
  }

  /* ---------------- checkout ---------------- */
  const co = $("#checkoutModal"), coForm = $("#checkoutForm");
  const coStep = (n) => {
    $$(".co-step", co).forEach((s) => s.classList.toggle("is-active", +s.dataset.step === n));
    $$(".checkout__steps li", co).forEach((li, i) => { li.classList.toggle("is-active", i === n - 1); li.classList.toggle("is-done", i < n - 1); });
  };
  OC.checkout = () => {
    if (!cart.length) return;
    closeCart(); coStep(1);
    OC.track("begin_checkout", cartTotal(), cart);
    const u = window.DB && window.DB.user;
    if (u) {
      const full = `${u.nombre || ""} ${u.apellido || ""}`.trim();
      if (full && !$("#coNombre").value) $("#coNombre").value = full;
      if (u.telefono && !$("#coTel").value) $("#coTel").value = u.telefono;
      if (u.email && !$("#coEmail").value) $("#coEmail").value = u.email;
      $("#coPromos").checked = !!u.acepta_promos;
      $("#coLogin").innerHTML = `Comprando como <strong>${esc(full || u.email)}</strong>. El pedido queda en <a class="link" href="cuenta.html">tu cuenta</a>.`;
    } else {
      $("#coLogin").innerHTML = `¿Ya compraste antes? <a class="link" href="cuenta.html?volver=checkout">Ingresá a tu cuenta</a> y seguí tus pedidos. También podés comprar sin cuenta.`;
    }
    OC.openModal(co);
  };
  if (params.get("checkout") === "1") OC.ready.then(() => { history.replaceState(null, "", location.pathname); setTimeout(OC.checkout, 300); });
  $("#checkoutBtn").addEventListener("click", OC.checkout);
  OC.validate = (fields) => {
    let ok = true;
    fields.forEach((inp) => {
      const bad = !inp.value.trim() || (inp.type === "email" && !/^\S+@\S+\.\S+$/.test(inp.value));
      const box = inp.closest(".field") || inp; box.classList.toggle("is-error", bad); if (bad) ok = false;
    });
    return ok;
  };
  document.addEventListener("input", (e) => { const fl = e.target.closest(".field.is-error"); if (fl) fl.classList.remove("is-error"); });
  $("[data-next]", co).addEventListener("click", () => { if (OC.validate($$('[data-step="1"] [required]', co))) { coStep(2); renderCoTotals(); } });
  $("[data-prev]", co).addEventListener("click", () => coStep(1));
  OC.provincias = ["Córdoba", "Buenos Aires", "Ciudad de Buenos Aires", "Santa Fe", "Mendoza", "Tucumán", "Entre Ríos", "Salta", "Misiones", "Chaco", "Corrientes", "Santiago del Estero", "San Juan", "Jujuy", "Río Negro", "Neuquén", "Formosa", "Chubut", "San Luis", "Catamarca", "La Rioja", "La Pampa", "Santa Cruz", "Tierra del Fuego"];
  function renderCoTotals() {
    const d = Object.fromEntries(new FormData(coForm)), sub = cartTotal();
    const envio = window.DB ? window.DB.shippingCost(sub, d.entrega, d.provincia) : 0;
    const hasTable = catalog.config.envios && (catalog.config.envios.resto || Object.keys(catalog.config.envios.provincias || {}).length);
    const envTxt = d.entrega !== "Envío a domicilio" ? "Sin cargo" : envio ? OC.fmt(envio) : hasTable || catalog.config.freeShippingUSD ? "Sin cargo" : "A coordinar";
    $("#coTotals").innerHTML = `<div><span>Productos</span><b>${OC.fmt(sub)}</b></div><div><span>Envío</span><b>${envTxt}</b></div><div class="co-totals__t"><span>Total</span><b>${OC.fmt(sub + envio)}</b></div>`;
  }
  coForm.addEventListener("change", (e) => { if (e.target.name === "entrega") $(".co-address", co).hidden = e.target.value !== "Envío a domicilio"; renderCoTotals(); });
  OC.on("currency", () => { if (!co.hidden) renderCoTotals(); });
  coForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(coForm));
    if (d.entrega === "Envío a domicilio" && !OC.validate([$("#coDir")])) return;
    const submit = $('[type="submit"]', coForm), label = submit.textContent;
    submit.disabled = true; submit.textContent = "Guardando pedido…";
    let envio = 0, total = cartTotal(), code = "OC-" + Date.now().toString(36).slice(-5).toUpperCase(), lines = cart, saved = false;
    try {
      if (window.DB) {
        const r = await window.DB.orders.create({ items: cart, contacto: { nombre: d.nombre, email: d.email, telefono: d.tel, acepta_promos: !!d.promos }, entrega: d.entrega, direccion: d.direccion, provincia: d.entrega === "Envío a domicilio" ? d.provincia : null, pago: d.pago, dolar: Math.round(rate) });
        code = r.code; total = +r.total; envio = +r.envio || 0; saved = true;
        lines = r.items.map((it) => ({ ...it, opts: (cart.find((c) => c.id === it.id) || {}).opts || it.opts }));
      }
    } catch (err) {
      submit.disabled = false; submit.textContent = label;
      toast(err.message || "No pudimos guardar el pedido. Probá de nuevo.", "!");
      return;
    }
    submit.disabled = false; submit.textContent = label;
    // El pedido ya quedó en el panel del vendedor. WhatsApp es opcional y va con un mensaje corto.
    const logged = !!(window.DB && window.DB.user);
    $("#coCode").textContent = code;
    $("#coNext").textContent = `Ya le llegó a One Club. Te escribimos en el día para confirmar el pago y coordinar ${d.entrega === "Envío a domicilio" ? "el envío" : "el retiro"}.`;
    $("#coReceipt").innerHTML = `<ul>${lines.map((i) => `<li><span>${i.qty}× ${esc(i.name)}${i.opts && i.opts.length ? ` <small>${esc(i.opts.join(", "))}</small>` : ""}</span><b>${OC.fmtUSD(i.price * i.qty)}</b></li>`).join("")}
      ${envio ? `<li><span>Envío</span><b>${OC.fmtUSD(envio)}</b></li>` : ""}
      <li class="co-receipt__total"><span>Total</span><b>${OC.fmtUSD(total)}</b></li></ul>
      <p>${esc(d.entrega)}${d.entrega === "Envío a domicilio" ? " · " + esc([d.direccion, d.provincia].filter(Boolean).join(", ")) : ""} · ${esc(d.pago)} · ≈ ${OC.fmtARS(total)}</p>`;
    const sv = $("#coSaved");
    sv.hidden = !saved || logged;
    sv.innerHTML = `<a class="link" href="cuenta.html?registro=1">Creá una cuenta</a> con el mismo mail para seguir tu pedido y comprar más rápido la próxima.`;
    $("#coMine").hidden = !logged;
    $("#coMine").classList.toggle("btn--primary", logged);
    $("#coWhatsapp").classList.toggle("btn--primary", !logged); $("#coWhatsapp").classList.toggle("btn--ghost", logged);
    $("#coWhatsapp").href = OC.waLink(`¡Hola One Club! Soy ${d.nombre.trim().split(" ")[0]}, hice el pedido ${code} en la web.`);
    OC.track("purchase", total, lines);
    coStep(3); cart = []; saveCart(); renderCart(); confetti();
  });
  OC.waLink = (text) => `https://wa.me/${(catalog.config.whatsapp || OC.BASE.whatsapp).replace(/\D/g, "")}?text=${encodeURIComponent(text)}`;
  OC.igLink = () => `https://ig.me/m/${catalog.config.instagram || "oneclubtech"}`;

  /* ---------------- búsqueda ---------------- */
  const so = $("#searchOverlay"), gs = $("#globalSearch"), gr = $("#globalResults");
  OC.norm = (s) => String(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  const openSearch = () => { so.hidden = false; document.body.classList.add("is-locked"); gs.value = ""; renderGlobal(); setTimeout(() => gs.focus(), 30); };
  const closeSearch = () => { so.hidden = true; document.body.classList.remove("is-locked"); };
  function renderGlobal() {
    if (!catalog) return;
    const q = OC.norm(gs.value.trim());
    const list = OC.products.filter((p) => !q || OC.norm(p.name + " " + p.cat + " " + (OC.catLabel[p.cat] || "")).includes(q)).sort((a, b) => a.rank - b.rank).slice(0, 8);
    gr.innerHTML = list.length ? list.map((p) => `<a class="sr" href="${OC.url(p)}"><span class="sr__art">${OC.art(p)}</span><span class="sr__name">${esc(p.name)}</span><span class="sr__price">${OC.fmt(p.price)}</span></a>`).join("")
      : `<p class="sr-empty">Sin resultados. <a class="link" href="${OC.igLink()}" target="_blank" rel="noopener">Preguntanos</a> y lo conseguimos.</p>`;
  }
  $("#searchOpen").addEventListener("click", openSearch);
  gs.addEventListener("input", renderGlobal);
  so.addEventListener("click", (e) => { if (e.target === so) closeSearch(); });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") { if (!so.hidden) closeSearch(); else if (!co.hidden) OC.closeModal(co); else if (drawer.classList.contains("is-open")) closeCart(); }
    if ((e.key === "k" && (e.metaKey || e.ctrlKey)) || (e.key === "/" && !/input|textarea|select/i.test(document.activeElement.tagName))) { e.preventDefault(); openSearch(); }
  });

  /* ---------------- toasts / confetti ---------------- */
  function toast(text, icon = "✓", action) {
    const t = document.createElement("div"); t.className = "toast";
    t.innerHTML = `<span class="toast__icon">${icon}</span><span></span>${action ? `<button>${action.label}</button>` : ""}`;
    t.children[1].textContent = text;
    const dismiss = () => { t.classList.add("is-out"); setTimeout(() => t.remove(), 400); };
    if (action) t.querySelector("button").onclick = () => { action.fn(); dismiss(); };
    $("#toasts").appendChild(t); setTimeout(dismiss, 3200);
    while ($("#toasts").children.length > 3) $("#toasts").firstChild.remove();
  }
  OC.toast = toast;
  function confetti() {
    if (reduceMotion) return;
    const colors = ["#ff2e12", "#ff4a1c", "#ff6a00", "#ffffff", "#ffb070"];
    for (let i = 0; i < 70; i++) {
      const p = document.createElement("i");
      p.style.cssText = `position:fixed;z-index:600;left:50%;top:40%;width:${6 + Math.random() * 6}px;height:${8 + Math.random() * 8}px;background:${colors[i % 5]};border-radius:2px;pointer-events:none`;
      document.body.appendChild(p);
      const a = Math.random() * Math.PI * 2, v = 160 + Math.random() * 320;
      p.animate([{ transform: "translate(-50%,-50%) rotate(0)", opacity: 1 }, { transform: `translate(${Math.cos(a) * v}px, ${Math.sin(a) * v + 300}px) rotate(${Math.random() * 720}deg)`, opacity: 0 }],
        { duration: 1400 + Math.random() * 800, easing: "cubic-bezier(.2,.8,.3,1)" }).onfinish = () => p.remove();
    }
  }
  OC.confetti = confetti;

  /* ---------------- arranque ---------------- */
  OC.ready.then(() => {
    renderCart(); renderDolarInfo(); OC.reveal(); OC.tilt();
    document.documentElement.classList.add("is-loaded");
  });
})();
