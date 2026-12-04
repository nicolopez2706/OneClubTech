/* Ficha de producto: producto.html?id=ip18p */
OC.ready.then(() => {
  const { $, $$, esc } = OC;
  const p = OC.byId(OC.params.get("id"));
  if (!p) {
    // Link viejo o producto borrado: no mostramos otro producto como si fuera ese.
    document.title = "Producto no encontrado · One Club";
    const m = document.createElement("meta"); m.name = "robots"; m.content = "noindex"; document.head.appendChild(m);
    $("#pdp").innerHTML = `<div class="container" style="padding:80px 0;text-align:center"><h1 class="pdp__title">Producto no encontrado</h1><p class="pdp__desc" style="margin:12px auto 28px">Puede que ya no esté a la venta o que el link esté mal.</p><a class="btn btn--primary" href="tienda.html">Ver la tienda</a></div>`;
    return;
  }
  const state = { sel: (p.options || []).map(() => 0), qty: 1 };
  // Arranca en la primera combinación con stock.
  if (OC.stockOf(p, (p.options || []).map((o) => o.values[0].label)) === 0) {
    const combos = (p.options || []).reduce((acc, o) => acc.flatMap((c) => o.values.map((_, vi) => [...c, vi])), [[]]);
    const ok = combos.find((c) => OC.stockOf(p, c.map((vi, i) => p.options[i].values[vi].label)) > 0);
    if (ok) state.sel = ok;
  }
  const colorIdx = () => (p.options || []).findIndex((o) => o.name === "Color");
  const color = () => { const i = colorIdx(); return i >= 0 ? p.options[i].values[state.sel[i]].swatch : null; };

  document.title = `${p.name} · One Club`;
  // Metadatos y datos estructurados para que Google muestre precio y stock
  const metaDesc = document.querySelector('meta[name="description"]');
  const descTxt = `${p.name} nuevo en caja sellada, con garantía. ${OC.fmtUSD(p.price)}. ${p.desc || ""}`.trim().slice(0, 160);
  if (metaDesc) metaDesc.content = descTxt;
  const ogt = document.querySelector('meta[property="og:title"]'); if (ogt) ogt.content = document.title;
  const ogd = document.querySelector('meta[property="og:description"]'); if (ogd) ogd.content = descTxt;
  const canon = document.createElement("link"); canon.rel = "canonical"; canon.href = new URL(OC.url(p), location.href).href; document.head.appendChild(canon);
  const ld = {
    "@context": "https://schema.org", "@type": "Product", name: p.name, sku: p.id, description: p.desc || p.name,
    category: OC.catLabel[p.cat], brand: { "@type": "Brand", name: p.cat === "iphone" || p.cat === "mac" ? "Apple" : "One Club" },
    image: p.image ? new URL(p.image, location.href).href : undefined,
    offers: { "@type": "Offer", priceCurrency: "USD", price: p.price, url: canon.href, itemCondition: "https://schema.org/NewCondition",
      availability: p.stock === false ? "https://schema.org/OutOfStock" : "https://schema.org/InStock", seller: { "@type": "Organization", name: "One Club" } },
  };
  OC.jsonLd("product", ld);
  $("#pdCrumb").textContent = p.name;
  $("#pdCatLink").textContent = OC.catLabel[p.cat] || "Tienda";
  $("#pdCatLink").href = `tienda.html?cat=${p.cat}`;
  if (p.tag) { $("#pdTag").hidden = false; $("#pdTag").textContent = p.tag; }
  $("#pdTitle").textContent = p.name;
  $("#pdDesc").textContent = p.desc || "";
  if (p.stock === false) { $("#pdAdd").disabled = true; $("#pdAdd").textContent = "Sin stock por ahora"; $("#pdBuyNow").disabled = true; }

  const perks = p.cat === "iphone"
    ? ["Nuevo en caja sellada", "Garantía oficial", "Funda y vidrio templado de regalo", "Aceptamos tu usado en Plan Canje", "Envío asegurado a todo el país"]
    : p.cat === "mac" ? ["Nueva en caja sellada", "Garantía oficial", "Envío asegurado a todo el país", "Factura A o B"]
    : ["Producto original", "Envío a todo el país", "Cambios dentro de los 7 días"];
  $("#pdPerks").innerHTML = perks.map((t) => `<li><span>✓</span>${esc(t)}</li>`).join("");

  if (p.specs && p.specs.length) {
    $("#pdSpecsWrap").hidden = false;
    $("#pdSpecs").innerHTML = p.specs.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("");
  }
  $("#pdCanje").hidden = p.cat !== "iphone";

  // Una opción se ve tachada si, con lo demás elegido, no queda stock.
  const outIf = (oi, vi) => { const sel = state.sel.slice(); sel[oi] = vi; return OC.stockOf(p, (p.options || []).map((o, i) => o.values[sel[i]].label)) === 0; };
  function renderOpts() {
    $("#pdOpts").innerHTML = (p.options || []).map((o, oi) => {
      if (o.name === "Color") {
        return `<div><span class="mac__label">Color · <b class="opt-current">${esc(o.values[state.sel[oi]].label)}</b></span><div class="seg">${o.values.map((v, vi) =>
          `<button class="color-dot ${state.sel[oi] === vi ? "is-active" : ""} ${outIf(oi, vi) ? "is-out" : ""}" style="background:${esc(v.swatch)}" data-o="${oi}" data-v="${vi}" aria-label="${esc(v.label)}" title="${esc(v.label)}"></button>`).join("")}</div></div>`;
      }
      return `<div><span class="mac__label">${esc(o.name)}</span><div class="seg">${o.values.map((v, vi) =>
        `<button class="seg__btn ${state.sel[oi] === vi ? "is-active" : ""} ${outIf(oi, vi) ? "is-out" : ""}" data-o="${oi}" data-v="${vi}">${esc(v.label)}${v.delta ? `<small>+${OC.fmt(v.delta)}</small>` : ""}</button>`).join("")}</div></div>`;
    }).join("");
  }
  function renderArt(anim) {
    const c = color();
    $("#pdStage").style.setProperty("--tint", c || "#ff4a1c");
    const html = p.art[0] === "phone" ? `<div class="vitrine__pair">${Art.render("phoneFront", c)}${OC.art(p, c)}</div>` : OC.art(p, c);
    $("#pdArt").innerHTML = html;
    if (anim) { const a = $("#pdArt"); a.classList.remove("is-pop"); void a.offsetWidth; a.classList.add("is-pop"); }
    const ci = colorIdx();
    $("#pdThumbs").innerHTML = ci >= 0 ? p.options[ci].values.map((v, vi) => `<button class="thumb ${vi === state.sel[ci] ? "is-active" : ""}" data-o="${ci}" data-v="${vi}" aria-label="${esc(v.label)}">${OC.art(p, v.swatch)}</button>`).join("") : "";
  }
  function renderPrice() {
    const u = OC.unitPrice(p, state.sel), t = u * state.qty;
    $("#pdPrice").textContent = OC.fmt(t);
    $("#pdAlt").textContent = OC.fmtAlt(t);
    $("#pdCuotas").textContent = OC.bestPlan(t) ? "o " + OC.bestPlan(t) : "";
    const labels = (p.options || []).map((o, i) => o.values[state.sel[i]].label);
    const left = OC.stockOf(p, labels);
    if (left !== null && state.qty > Math.max(1, left)) { state.qty = Math.max(1, left); return renderPrice(); }
    $("#pdQty").textContent = state.qty;
    let sm = $("#pdStockMsg");
    if (!sm) { sm = document.createElement("p"); sm.id = "pdStockMsg"; sm.className = "pd-stock"; $("#pdOpts").after(sm); }
    sm.className = "pd-stock" + (left === 0 ? " pd-stock--out" : left !== null && left <= 3 ? " pd-stock--low" : "");
    sm.textContent = left === null ? "" : left === 0 ? "Sin stock en esta opción. Probá con otra o consultanos." : left <= 3 ? (left === 1 ? "¡Última unidad!" : `¡Últimas ${left} unidades!`) : "En stock";
    const out = p.stock === false || left === 0;
    $("#pdNotify").hidden = !out;
    if (out && !$("#pdNotifyMail").value && window.DB && DB.user) $("#pdNotifyMail").value = DB.user.email || "";
    if (p.stock !== false) { $("#pdAdd").disabled = left === 0; $("#pdBuyNow").disabled = left === 0; $("#pdAdd").textContent = left === 0 ? "Sin stock en esta opción" : "Agregar al carrito"; }
    $("#pdAsk").href = OC.waLink(`¡Hola One Club! Quiero consultar por ${p.name}${labels.length ? " (" + labels.join(", ") + ")" : ""}.`);
  }
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-o]");
    if (b && b.closest(".pdp")) { state.sel[+b.dataset.o] = +b.dataset.v; renderOpts(); renderArt(true); renderPrice(); return; }
    const q = e.target.closest("[data-qty]");
    if (q && q.closest(".pdp")) { state.qty = Math.max(1, Math.min(10, state.qty + +q.dataset.qty)); renderPrice(); }
  });
  const add = (el) => OC.addToCart(p, (p.options || []).map((o, i) => o.values[state.sel[i]].label), state.qty, el, OC.unitPrice(p, state.sel), color());
  $("#pdAdd").addEventListener("click", (e) => add(e.currentTarget));
  $("#pdBuyNow").addEventListener("click", (e) => { add(e.currentTarget); setTimeout(OC.checkout, 300); });

  const stage = $("#pdStage");
  if (OC.canHover && !OC.reduceMotion) {
    stage.addEventListener("pointermove", (e) => { const r = stage.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5; $("#pdArt").style.transform = `rotateY(${x * 16}deg) rotateX(${-y * 12}deg)`; });
    stage.addEventListener("pointerleave", () => ($("#pdArt").style.transform = ""));
  }

  function related() {
    const pool = p.cat === "iphone" ? OC.products.filter((x) => ["fundas", "vidrios", "accesorios"].includes(x.cat)) : p.cat === "ipad" || p.cat === "mac" ? OC.products.filter((x) => x.cat === p.cat && x.id !== p.id).concat(OC.products.filter((x) => x.cat === "accesorios")) : OC.products.filter((x) => x.cat === p.cat && x.id !== p.id);
    const list = (pool.length >= 4 ? pool : OC.products.filter((x) => x.id !== p.id)).sort((a, b) => a.rank - b.rank).slice(0, 4);
    $("#pdRelated").innerHTML = list.map(OC.card).join("");
  }
  renderOpts(); renderArt(); renderPrice(); related();
  OC.on("currency", () => { renderOpts(); renderPrice(); related(); });

  /* ---------- "Avisame cuando vuelva" ---------- */
  $("#pdNotify").addEventListener("submit", async (e) => {
    e.preventDefault();
    const inp = $("#pdNotifyMail"), btn = $("button", e.currentTarget);
    if (!OC.validate([inp])) return;
    const labels = (p.options || []).map((o, i) => o.values[state.sel[i]].label);
    btn.disabled = true;
    try {
      if (!window.DB) throw new Error("No pudimos anotarte. Probá de nuevo.");
      await DB.stockAlerts.create(inp.value, p.id, p.stock === false ? "" : DB.vkey(labels));
      $("#pdNotify").innerHTML = `<p class="pd-notify__ok">✓ Listo. Te escribimos a <b>${esc(inp.value.trim())}</b> cuando vuelva ${esc(p.name)}${p.stock === false || !labels.length ? "" : " (" + esc(labels.join(", ")) + ")"}.</p>`;
      OC.track && OC.track("stock_alert", { item_id: p.id });
    } catch (err) { OC.toast((window.DB ? DB.nice(err) : err).message, "!"); btn.disabled = false; }
  });

  /* ---------- opiniones ---------- */
  const stars = (n) => `<span class="stars" aria-label="${n} de 5 estrellas">${[1, 2, 3, 4, 5].map((i) => `<i class="${i <= Math.round(n) ? "is-on" : ""}">★</i>`).join("")}</span>`;
  const fdate = (d) => new Date(d).toLocaleDateString("es-AR", { day: "numeric", month: "long", year: "numeric" });
  async function loadReviews() {
    if (!window.DB || !DB.reviews) return;
    let list = [];
    try { await DB.ready; list = await DB.reviews.list(p.id); } catch (e) { console.warn(e); list = []; }
    const n = list.length, avg = n ? list.reduce((s, r) => s + r.estrellas, 0) / n : 0;
    const avgTxt = avg.toLocaleString("es-AR", { maximumFractionDigits: 1, minimumFractionDigits: 1 });
    $("#pdRating").hidden = !n;
    if (n) $("#pdRating").innerHTML = `${stars(avg)} <b>${avgTxt}</b> <span>· ${n} ${n === 1 ? "opinión" : "opiniones"}</span>`;
    const dist = [5, 4, 3, 2, 1].map((k) => [k, list.filter((r) => r.estrellas === k).length]);
    $("#rvSummary").innerHTML = n
      ? `<strong class="reviews__avg">${avgTxt}</strong>${stars(avg)}<p>${n} ${n === 1 ? "opinión" : "opiniones"} de compradores</p>
         <ul class="reviews__dist">${dist.map(([k, c]) => `<li><span>${k}★</span><i><b style="width:${(c / n) * 100}%"></b></i><span>${c}</span></li>`).join("")}</ul>`
      : `<p class="reviews__empty">Todavía no hay opiniones de este producto.</p>`;
    $("#rvList").innerHTML = list.slice(0, 30).map((r) => `
      <article class="review"><header>${stars(r.estrellas)}<b>${esc(r.nombre)}</b><span class="review__ok">✓ Compra verificada</span><time>${esc(fdate(r.creado))}</time></header>
      ${r.texto ? `<p>${esc(r.texto)}</p>` : ""}</article>`).join("");
    if (n) {
      ld.aggregateRating = { "@type": "AggregateRating", ratingValue: +avg.toFixed(1), reviewCount: n, bestRating: 5, worstRating: 1 };
      ld.review = list.slice(0, 5).map((r) => ({ "@type": "Review", author: { "@type": "Person", name: r.nombre }, datePublished: String(r.creado).slice(0, 10), reviewBody: r.texto || undefined, reviewRating: { "@type": "Rating", ratingValue: r.estrellas, bestRating: 5 } }));
      OC.jsonLd("product", ld);
    }
    renderForm();
  }
  async function renderForm() {
    const box = $("#rvForm");
    if (!DB.user) { box.innerHTML = `<p class="reviews__hint">¿Lo compraste en One Club? <a class="link" href="cuenta.html?volver=producto:${encodeURIComponent(p.id)}">Ingresá con tu cuenta</a> para contar qué te pareció.</p>`; return; }
    let mine = [];
    try { mine = await DB.orders.mine(); } catch { mine = []; }
    const bought = mine.some((o) => ["confirmado", "enviado", "entregado"].includes(o.estado) && (o.items || []).some((it) => it.id === p.id));
    if (!bought) { box.innerHTML = `<p class="reviews__hint">Cuando compres este producto vas a poder dejar tu opinión acá.</p>`; return; }
    box.innerHTML = `<form class="review-form" id="rvF" novalidate>
      <b>Contanos qué te pareció</b>
      <div class="review-form__stars" role="radiogroup" aria-label="Puntaje">${[5, 4, 3, 2, 1].map((i) => `<label><input type="radio" name="estrellas" value="${i}" ${i === 5 ? "checked" : ""} /><span aria-hidden="true">★</span><em class="sr-only">${i} estrellas</em></label>`).join("")}</div>
      <textarea name="texto" rows="3" maxlength="1000" placeholder="¿Cómo llegó? ¿Qué tal la atención? ¿Lo recomendás?" aria-label="Tu opinión"></textarea>
      <button class="btn btn--primary" type="submit">Publicar opinión</button>
      <small>Se publica con tu nombre y la inicial de tu apellido. Si ya opinaste, se reemplaza.</small></form>`;
    $("#rvF").addEventListener("submit", async (e) => {
      e.preventDefault(); const f = e.currentTarget, btn = $("button", f);
      btn.disabled = true;
      try {
        await DB.reviews.create(p.id, +f.estrellas.value, f.texto.value.trim());
        OC.toast("¡Gracias por tu opinión!"); await loadReviews();
        box.innerHTML = `<p class="reviews__hint">✓ Gracias, tu opinión ya está publicada.</p>`;
      } catch (err) { OC.toast(DB.nice(err).message, "!"); btn.disabled = false; }
    });
  }
  loadReviews();
  if (window.DB && DB.onChange) DB.onChange(() => renderForm());
});
