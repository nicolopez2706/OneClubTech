/* One Club · lógica de la tienda */
(function () {
  "use strict";
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const CFG = window.CONFIG;
  const PRODUCTS = window.PRODUCTS;
  const byId = (id) => PRODUCTS.find((p) => p.id === id);
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------------- storage (seguro) ---------------- */
  const store = {
    get(k, d) { try { const v = localStorage.getItem("oc_" + k); return v ? JSON.parse(v) : d; } catch { return d; } },
    set(k, v) { try { localStorage.setItem("oc_" + k, JSON.stringify(v)); } catch { /* sin storage */ } },
  };

  /* ---------------- moneda ---------------- */
  let currency = store.get("currency", "USD");
  const fmtUSD = (n) => "USD " + n.toLocaleString("es-AR", { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 });
  const fmtARS = (n) => "$ " + Math.round(n * CFG.arsRate).toLocaleString("es-AR");
  const fmt = (n) => (currency === "ARS" ? fmtARS(n) : fmtUSD(n));
  const fmtAlt = (n) => (currency === "ARS" ? fmtUSD(n) : fmtARS(n));

  function setCurrency(c) {
    currency = c;
    store.set("currency", c);
    $$(".currency__btn").forEach((b) => b.classList.toggle("is-active", b.dataset.currency === c));
    renderProducts(); renderMac(false); renderCanje(); renderGifts(); renderCalc(); renderCart();
    if (modalState) updateModalPrice();
  }
  $$(".currency__btn").forEach((b) => b.addEventListener("click", () => setCurrency(b.dataset.currency)));

  /* ---------------- arte ---------------- */
  function firstColor(p) {
    const o = (p.options || []).find((o) => o.name === "Color");
    return o ? o.values[0].swatch : null;
  }
  function art(p, color) {
    const [type, arg] = p.art;
    const c = color || firstColor(p);
    if (type === "phone") return Art.render("phone", c || "#2b2f3a", arg);
    if (type === "case") return Art.render("case", c || arg || "#ff4a1c");
    if (type === "watch") return Art.render("watch", c || "#ff4a1c");
    if (type === "laptop") return Art.render("laptop", arg);
    return Art.render(type, arg);
  }

  /* ---------------- preloader / header ---------------- */
  window.addEventListener("load", () => setTimeout(() => document.documentElement.classList.add("is-loaded"), 450));
  setTimeout(() => document.documentElement.classList.add("is-loaded"), 2500);
  $("#year").textContent = new Date().getFullYear();

  const header = $("#header"), progress = $("#scrollProgress");
  function onScroll() {
    const y = window.scrollY;
    header.classList.toggle("is-scrolled", y > 10);
    const h = document.documentElement.scrollHeight - innerHeight;
    progress.style.transform = `scaleX(${h > 0 ? y / h : 0})`;
  }
  addEventListener("scroll", onScroll, { passive: true }); onScroll();

  // menú mobile
  const menuBtn = $("#menuBtn"), nav = $("#nav");
  menuBtn.addEventListener("click", () => {
    const open = nav.classList.toggle("is-open");
    menuBtn.setAttribute("aria-expanded", open);
  });
  $$("#nav a").forEach((a) => a.addEventListener("click", () => { nav.classList.remove("is-open"); menuBtn.setAttribute("aria-expanded", "false"); }));

  // sección activa en el nav
  const navLinks = $$("#nav a");
  const spy = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (e.isIntersecting) navLinks.forEach((a) => a.classList.toggle("is-active", a.getAttribute("href") === "#" + e.target.id));
    });
  }, { rootMargin: "-45% 0px -50% 0px" });
  navLinks.forEach((a) => { const s = $(a.getAttribute("href")); if (s) spy.observe(s); });

  /* ---------------- reveal + contadores ---------------- */
  const revealObs = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      e.target.classList.add("is-in");
      revealObs.unobserve(e.target);
    });
  }, { threshold: 0.12 });
  function observeReveals(root = document) {
    // escalonado por grupo
    const groups = new Map();
    $$(".reveal:not(.is-in)", root).forEach((el) => {
      const key = el.parentElement;
      const i = groups.get(key) || 0;
      groups.set(key, i + 1);
      el.style.setProperty("--d", Math.min(i * 0.08, 0.5) + "s");
      revealObs.observe(el);
    });
  }
  observeReveals();
  $$(".section--canje, .canje__visual").forEach((el) => revealObs.observe(el));

  const countObs = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      const el = e.target, to = parseFloat(el.dataset.count), suf = el.dataset.suffix || "";
      const dec = String(to).includes(".") ? 1 : 0, t0 = performance.now(), dur = 1600;
      const tick = (t) => {
        const k = Math.min(1, (t - t0) / dur), v = to * (1 - Math.pow(1 - k, 4));
        el.textContent = v.toLocaleString("es-AR", { minimumFractionDigits: dec, maximumFractionDigits: dec }) + suf;
        if (k < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
      countObs.unobserve(el);
    });
  }, { threshold: 0.6 });
  $$("[data-count]").forEach((el) => countObs.observe(el));

  /* ---------------- hero ---------------- */
  const heroDevice = $("#heroDevice");
  heroDevice.innerHTML = Art.render("phoneFront");
  const heroVisual = $("#heroVisual");
  if (!reduceMotion && matchMedia("(hover: hover)").matches) {
    heroVisual.addEventListener("pointermove", (e) => {
      const r = heroVisual.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      heroDevice.style.transform = `rotateY(${x * 22}deg) rotateX(${-y * 18}deg)`;
    });
    heroVisual.addEventListener("pointerleave", () => (heroDevice.style.transform = ""));
  }

  // glow del cursor
  const glow = $("#cursorGlow");
  if (matchMedia("(hover: hover)").matches && !reduceMotion) {
    let gx = 0, gy = 0, tx = 0, ty = 0;
    addEventListener("pointermove", (e) => { tx = e.clientX; ty = e.clientY; }, { passive: true });
    (function loop() { gx += (tx - gx) * 0.12; gy += (ty - gy) * 0.12; glow.style.transform = `translate(${gx}px, ${gy}px)`; requestAnimationFrame(loop); })();
  }

  // botones magnéticos
  if (matchMedia("(hover: hover)").matches && !reduceMotion) {
    document.addEventListener("pointermove", (e) => {
      const b = e.target.closest(".magnetic");
      $$(".magnetic.is-mag").forEach((m) => { if (m !== b) { m.style.transform = ""; m.classList.remove("is-mag"); } });
      if (!b) return;
      const r = b.getBoundingClientRect();
      b.classList.add("is-mag");
      b.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * 0.18}px, ${(e.clientY - r.top - r.height / 2) * 0.25}px)`;
    });
  }

  // tilt + spotlight en bento
  $$(".tilt").forEach((card) => {
    card.addEventListener("pointermove", (e) => {
      const r = card.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      card.style.setProperty("--mx", x * 100 + "%"); card.style.setProperty("--my", y * 100 + "%");
      if (!reduceMotion) card.style.transform = `perspective(900px) rotateY(${(x - 0.5) * 6}deg) rotateX(${(0.5 - y) * 6}deg)`;
    });
    card.addEventListener("pointerleave", () => (card.style.transform = ""));
  });

  // arte del bento
  $$("[data-art]").forEach((el) => {
    const t = el.dataset.art;
    if (t === "phone-hero") el.innerHTML = Art.render("phone", "#6e2a32", "pro") + Art.render("phone", "#d6d7da", "pro");
    else if (t === "laptop-hero") el.innerHTML = Art.render("laptop", "#3b3d42");
    else if (t === "case") el.innerHTML = Art.render("case", "#ff4a1c");
    else el.innerHTML = Art.render(t);
  });

  /* ---------------- tienda ---------------- */
  let filter = "all", query = "", sort = "featured";
  const favs = new Set(store.get("favs", []));
  const productsEl = $("#products"), emptyEl = $("#productsEmpty");
  const catLabel = { iphone: "iPhone", mac: "MacBook", fundas: "Funda", vidrios: "Vidrio templado", accesorios: "Accesorio" };
  const norm = (s) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

  function filtered() {
    let list = PRODUCTS.filter((p) => (filter === "all" || p.cat === filter) && (!query || norm(p.name + " " + p.cat + " " + (p.tag || "")).includes(norm(query))));
    const s = { featured: (a, b) => a.rank - b.rank, "price-asc": (a, b) => a.price - b.price, "price-desc": (a, b) => b.price - a.price, name: (a, b) => a.name.localeCompare(b.name) }[sort];
    return list.sort(s);
  }
  const hasRange = (p) => (p.options || []).some((o) => o.values.some((v) => v.delta > 0));

  function renderProducts() {
    const list = filtered();
    emptyEl.hidden = list.length > 0;
    productsEl.innerHTML = list.map((p, i) => {
      const col = (p.options || []).find((o) => o.name === "Color");
      return `<article class="card" style="animation-delay:${Math.min(i * 0.05, 0.5)}s" data-id="${p.id}">
        <div class="card__media" data-open="${p.id}" role="button" tabindex="0" aria-label="Ver ${p.name}">
          ${art(p)}
          ${p.tag ? `<span class="tag card__tag ${p.rank <= 3 ? "tag--hot" : ""}">${p.tag}</span>` : ""}
        </div>
        <button class="card__fav ${favs.has(p.id) ? "is-on" : ""}" data-fav="${p.id}" aria-label="Guardar en favoritos" aria-pressed="${favs.has(p.id)}">
          <svg viewBox="0 0 24 24"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z"/></svg>
        </button>
        <div class="card__body">
          <h3 class="card__name" data-open="${p.id}">${p.name}</h3>
          <div class="card__meta">${catLabel[p.cat]}${col ? ` · ${col.values.length} colores` : ""}</div>
          ${col ? `<div class="swatches">${col.values.slice(0, 5).map((v) => `<span class="swatch" style="background:${v.swatch}" title="${v.label}"></span>`).join("")}</div>` : ""}
          <div class="card__foot">
            <div class="price">${hasRange(p) ? '<span class="price__from">Desde </span>' : ""}${fmt(p.price)}<small>${fmtAlt(p.price)}</small></div>
            <button class="add-btn" data-quick="${p.id}" aria-label="Agregar ${p.name} al carrito">+</button>
          </div>
        </div>
      </article>`;
    }).join("");
  }

  const pill = $("#filterPill");
  function movePill() {
    const a = $(".chip.is-active");
    if (!a) return;
    pill.style.left = a.offsetLeft + "px";
    pill.style.width = a.offsetWidth + "px";
  }
  function setFilter(f) {
    filter = f;
    $$(".chip").forEach((c) => c.classList.toggle("is-active", c.dataset.filter === f));
    movePill(); renderProducts();
  }
  $$(".chip").forEach((c) => c.addEventListener("click", () => setFilter(c.dataset.filter)));
  addEventListener("resize", movePill);
  document.fonts && document.fonts.ready.then(movePill);
  // links con data-filter (bento, footer)
  $$("a[data-filter]").forEach((a) => a.addEventListener("click", () => setFilter(a.dataset.filter)));

  let searchT;
  $("#shopSearch").addEventListener("input", (e) => { clearTimeout(searchT); searchT = setTimeout(() => { query = e.target.value.trim(); renderProducts(); }, 120); });
  $("#shopSort").addEventListener("change", (e) => { sort = e.target.value; renderProducts(); });

  productsEl.addEventListener("click", (e) => {
    const fav = e.target.closest("[data-fav]");
    if (fav) {
      const id = fav.dataset.fav;
      favs.has(id) ? favs.delete(id) : favs.add(id);
      store.set("favs", [...favs]);
      fav.classList.toggle("is-on"); fav.setAttribute("aria-pressed", favs.has(id));
      toast(favs.has(id) ? "Guardado en favoritos" : "Quitado de favoritos", "♥");
      return;
    }
    const quick = e.target.closest("[data-quick]");
    if (quick) {
      const p = byId(quick.dataset.quick);
      if (p.options && p.options.length) openProduct(p.id);
      else addToCart(p, [], 1, quick);
      return;
    }
    const open = e.target.closest("[data-open]");
    if (open) openProduct(open.dataset.open);
  });
  productsEl.addEventListener("keydown", (e) => {
    const open = e.target.closest("[data-open]");
    if (open && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); openProduct(open.dataset.open); }
  });

  /* ---------------- modal de producto ---------------- */
  let modalState = null, lastFocus = null;
  const pm = $("#productModal");

  function openModal(m) {
    lastFocus = document.activeElement;
    m.hidden = false; document.body.classList.add("is-locked");
    setTimeout(() => { const f = $("button, input, [tabindex]", $(".modal__panel", m)); f && f.focus(); }, 50);
  }
  function closeModal(m) {
    m.hidden = true;
    if (!$$(".modal").some((x) => !x.hidden) && !$("#cartDrawer").classList.contains("is-open")) document.body.classList.remove("is-locked");
    lastFocus && lastFocus.focus && lastFocus.focus();
  }
  $$(".modal").forEach((m) => m.addEventListener("click", (e) => { if (e.target.closest("[data-close]")) closeModal(m); }));

  function openProduct(id) {
    const p = byId(id);
    modalState = { p, sel: (p.options || []).map(() => 0), qty: 1 };
    $("#pmTag").textContent = p.tag || catLabel[p.cat];
    $("#pmTitle").textContent = p.name;
    $("#pmDesc").textContent = p.desc;
    const perks = p.cat === "iphone"
      ? ["Nuevo en caja sellada", "Garantía oficial", "Funda y vidrio templado de regalo", "Aceptamos tu usado en Plan Canje"]
      : p.cat === "mac" ? ["Nuevo en caja sellada", "Garantía oficial", "Envío asegurado a todo el país"]
      : ["Producto original", "Envío a todo el país", "Cambios dentro de los 7 días"];
    $("#pmPerks").innerHTML = perks.map((t) => `<li>✓ ${t}</li>`).join("");
    renderModalOpts(); updateModalPrice();
    openModal(pm);
  }
  function renderModalOpts() {
    const { p, sel } = modalState;
    $("#pmOpts").innerHTML = (p.options || []).map((o, oi) => {
      if (o.name === "Color") {
        return `<div><span class="mac__label">Color</span><div class="seg">${o.values.map((v, vi) =>
          `<button class="color-dot ${sel[oi] === vi ? "is-active" : ""}" style="background:${v.swatch}" data-o="${oi}" data-v="${vi}" aria-label="${v.label}" title="${v.label}"></button>`).join("")}
          <span class="color-name">${o.values[sel[oi]].label}</span></div></div>`;
      }
      return `<div><span class="mac__label">${o.name}</span><div class="seg">${o.values.map((v, vi) =>
        `<button class="seg__btn ${sel[oi] === vi ? "is-active" : ""}" data-o="${oi}" data-v="${vi}">${v.label}</button>`).join("")}</div></div>`;
    }).join("");
    const ci = (p.options || []).findIndex((o) => o.name === "Color");
    $("#pmArt").innerHTML = art(p, ci >= 0 ? p.options[ci].values[sel[ci]].swatch : null);
  }
  const unitPrice = (p, sel) => p.price + (p.options || []).reduce((s, o, i) => s + (o.values[sel[i]].delta || 0), 0);
  function updateModalPrice() {
    const { p, sel, qty } = modalState;
    const u = unitPrice(p, sel);
    $("#pmPrice").textContent = fmt(u * qty);
    $("#pmInst").textContent = `o 3 cuotas de ${fmt((u * qty) / 3)} · ${fmtAlt(u * qty)}`;
    $("#pmQty").textContent = qty;
  }
  $("#pmOpts").addEventListener("click", (e) => {
    const b = e.target.closest("[data-o]");
    if (!b) return;
    modalState.sel[+b.dataset.o] = +b.dataset.v;
    renderModalOpts(); updateModalPrice();
  });
  pm.addEventListener("click", (e) => {
    const q = e.target.closest("[data-qty]");
    if (!q) return;
    modalState.qty = Math.max(1, Math.min(10, modalState.qty + +q.dataset.qty));
    updateModalPrice();
  });
  $("#pmAdd").addEventListener("click", (e) => {
    const { p, sel, qty } = modalState;
    const labels = (p.options || []).map((o, i) => o.values[sel[i]].label);
    addToCart(p, labels, qty, e.currentTarget, unitPrice(p, sel), colorOf(p, sel));
    closeModal(pm);
  });
  const colorOf = (p, sel) => { const i = (p.options || []).findIndex((o) => o.name === "Color"); return i >= 0 ? p.options[i].values[sel[i]].swatch : null; };

  /* ---------------- carrito ---------------- */
  let cart = store.get("cart", []);
  const drawer = $("#cartDrawer");
  const saveCart = () => store.set("cart", cart);

  function addToCart(p, opts, qty = 1, fromEl, price = p.price, color = null) {
    const key = p.id + "|" + opts.join("|");
    const ex = cart.find((i) => i.key === key);
    if (ex) ex.qty = Math.min(10, ex.qty + qty);
    else cart.push({ key, id: p.id, name: p.name, opts, qty, price, color });
    saveCart(); renderCart();
    flyToCart(fromEl);
    const btn = $("#cartOpen"); btn.classList.remove("is-bump"); void btn.offsetWidth; btn.classList.add("is-bump");
    toast(`${p.name} agregado al carrito`, "✓", { label: "Ver carrito", fn: openCart });
  }

  function flyToCart(el) {
    if (!el || reduceMotion) return;
    const a = el.getBoundingClientRect(), b = $("#cartOpen").getBoundingClientRect();
    const dot = document.createElement("div");
    dot.style.cssText = `position:fixed;z-index:500;left:${a.left + a.width / 2 - 9}px;top:${a.top + a.height / 2 - 9}px;width:18px;height:18px;border-radius:50%;background:linear-gradient(135deg,#ff2e12,#ff6a00);box-shadow:0 0 20px #ff4a1c;pointer-events:none`;
    document.body.appendChild(dot);
    const dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = b.top + b.height / 2 - (a.top + a.height / 2);
    dot.animate([
      { transform: "translate(0,0) scale(1)" },
      { transform: `translate(${dx * 0.5}px, ${dy - 120}px) scale(1.2)`, offset: 0.5 },
      { transform: `translate(${dx}px, ${dy}px) scale(.3)`, opacity: 0.6 },
    ], { duration: 800, easing: "cubic-bezier(.5,0,.5,1)" }).onfinish = () => dot.remove();
  }

  function cartTotal() { return cart.reduce((s, i) => s + i.price * i.qty, 0); }
  function renderCart() {
    const count = cart.reduce((s, i) => s + i.qty, 0);
    const c = $("#cartCount"); c.textContent = count; c.classList.toggle("is-visible", count > 0);
    const total = cartTotal();
    $("#cartSubtotal").textContent = fmt(total);
    $("#cartArs").textContent = fmtAlt(total);
    $("#checkoutBtn").disabled = !cart.length;
    $("#checkoutBtn").style.opacity = cart.length ? 1 : 0.5;
    const left = CFG.freeShippingUSD - total;
    $("#shipBar").innerHTML = (left > 0
      ? `Te faltan <strong>${fmt(left)}</strong> para el <strong>envío sin cargo</strong>`
      : `🎉 <strong>¡Tenés envío sin cargo!</strong> a todo el país`) +
      `<div class="ship-bar"><i style="width:${Math.min(100, (total / CFG.freeShippingUSD) * 100)}%"></i></div>`;
    const items = $("#cartItems");
    if (!cart.length) {
      items.innerHTML = `<div class="cart-empty">${Art.render("case", "#1e1e1e")}<p>Tu carrito está vacío.</p><a href="#tienda" class="btn btn--ghost btn--sm" data-close-cart>Ir a la tienda</a></div>`;
      return;
    }
    items.innerHTML = cart.map((i, idx) => {
      const p = byId(i.id);
      return `<div class="ci">
        <div class="ci__art">${p ? art(p, i.color) : ""}</div>
        <div><div class="ci__name">${i.name}</div><div class="ci__opts">${i.opts.join(" · ") || "&nbsp;"}</div>
          <div class="qty qty--sm" style="margin-top:8px;width:max-content"><button data-cq="${idx}" data-d="-1" aria-label="Menos">−</button><span>${i.qty}</span><button data-cq="${idx}" data-d="1" aria-label="Más">+</button></div></div>
        <div class="ci__right"><span class="ci__price">${fmt(i.price * i.qty)}</span><button class="ci__remove" data-rm="${idx}">Quitar</button></div>
      </div>`;
    }).join("");
  }
  $("#cartItems").addEventListener("click", (e) => {
    const q = e.target.closest("[data-cq]"), rm = e.target.closest("[data-rm]");
    if (q) { const it = cart[+q.dataset.cq]; it.qty += +q.dataset.d; if (it.qty < 1) cart.splice(+q.dataset.cq, 1); else it.qty = Math.min(10, it.qty); }
    else if (rm) cart.splice(+rm.dataset.rm, 1);
    else return;
    saveCart(); renderCart();
  });

  function openCart() { drawer.classList.add("is-open"); drawer.setAttribute("aria-hidden", "false"); document.body.classList.add("is-locked"); }
  function closeCart() { drawer.classList.remove("is-open"); drawer.setAttribute("aria-hidden", "true"); if (!$$(".modal").some((x) => !x.hidden)) document.body.classList.remove("is-locked"); }
  $("#cartOpen").addEventListener("click", openCart);
  drawer.addEventListener("click", (e) => { if (e.target.closest("[data-close-cart]")) closeCart(); });

  /* ---------------- checkout ---------------- */
  const co = $("#checkoutModal"), coForm = $("#checkoutForm");
  function coStep(n) {
    $$(".co-step", co).forEach((s) => s.classList.toggle("is-active", +s.dataset.step === n));
    $$(".checkout__steps li", co).forEach((li, i) => { li.classList.toggle("is-active", i === n - 1); li.classList.toggle("is-done", i < n - 1); });
  }
  $("#checkoutBtn").addEventListener("click", () => { if (!cart.length) return; closeCart(); coStep(1); openModal(co); });
  function validate(fields) {
    let ok = true;
    fields.forEach((inp) => {
      const bad = !inp.value.trim() || (inp.type === "email" && !/^\S+@\S+\.\S+$/.test(inp.value));
      inp.closest(".field").classList.toggle("is-error", bad);
      if (bad) ok = false;
    });
    return ok;
  }
  $("[data-next]", co).addEventListener("click", () => { if (validate($$('[data-step="1"] [required]', co))) coStep(2); });
  $("[data-prev]", co).addEventListener("click", () => coStep(1));
  coForm.addEventListener("change", (e) => {
    if (e.target.name === "entrega") $(".co-address", co).hidden = e.target.value !== "Envío a domicilio";
  });
  coForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(coForm));
    if (d.entrega === "Envío a domicilio" && !validate([$('[name="direccion"]', co)])) return;
    const lines = cart.map((i) => `• ${i.qty}× ${i.name}${i.opts.length ? " (" + i.opts.join(", ") + ")" : ""} — ${fmtUSD(i.price * i.qty)}`);
    const total = cartTotal();
    const msg = [
      "¡Hola One Club! Quiero hacer este pedido:", "", ...lines, "",
      `Total: ${fmtUSD(total)} (≈ ${fmtARS(total)})`,
      `Nombre: ${d.nombre}`, `Tel: ${d.tel}`, `Email: ${d.email}`,
      `Entrega: ${d.entrega}${d.direccion ? " — " + d.direccion : ""}`, `Pago: ${d.pago}`,
    ].join("\n");
    $("#coSummary").textContent = msg;
    $("#coWhatsapp").href = `https://wa.me/${CFG.whatsapp}?text=${encodeURIComponent(msg)}`;
    $("#coInstagram").onclick = async () => {
      try { await navigator.clipboard.writeText(msg); toast("Pedido copiado. Pegalo en el chat.", "✓"); } catch { /* sin portapapeles */ }
      window.open(`https://ig.me/m/${CFG.instagram}`, "_blank", "noopener");
    };
    coStep(3);
    cart = []; saveCart(); renderCart();
    confetti();
  });

  /* ---------------- búsqueda global ---------------- */
  const so = $("#searchOverlay"), gs = $("#globalSearch"), gr = $("#globalResults");
  function openSearch() { so.hidden = false; document.body.classList.add("is-locked"); gs.value = ""; renderGlobal(); setTimeout(() => gs.focus(), 30); }
  function closeSearch() { so.hidden = true; document.body.classList.remove("is-locked"); }
  function renderGlobal() {
    const q = norm(gs.value.trim());
    const list = PRODUCTS.filter((p) => !q || norm(p.name + " " + p.cat).includes(q)).sort((a, b) => a.rank - b.rank).slice(0, 8);
    gr.innerHTML = list.length ? list.map((p) => `<button class="sr" data-sr="${p.id}"><span class="sr__art">${art(p)}</span><span class="sr__name">${p.name}</span><span class="sr__price">${fmt(p.price)}</span></button>`).join("")
      : `<p style="color:var(--muted);text-align:center;padding:20px">Sin resultados. <a class="link" href="https://ig.me/m/${CFG.instagram}" target="_blank" rel="noopener">Preguntanos</a> y lo conseguimos.</p>`;
  }
  $("#searchOpen").addEventListener("click", openSearch);
  gs.addEventListener("input", renderGlobal);
  so.addEventListener("click", (e) => {
    const r = e.target.closest("[data-sr]");
    if (r) { closeSearch(); openProduct(r.dataset.sr); return; }
    if (e.target === so) closeSearch();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (!so.hidden) closeSearch();
      else if (!co.hidden) closeModal(co);
      else if (!pm.hidden) closeModal(pm);
      else if (drawer.classList.contains("is-open")) closeCart();
    }
    if ((e.key === "k" && (e.metaKey || e.ctrlKey)) || (e.key === "/" && !/input|textarea/i.test(document.activeElement.tagName))) { e.preventDefault(); openSearch(); }
  });

  /* ---------------- configurador MacBook ---------------- */
  const MACS = window.MACS;
  let macSel = { m: 0, c: 0 };
  function renderMac(swap = true) {
    const m = MACS[macSel.m], c = m.configs[macSel.c];
    $("#macModels").innerHTML = MACS.map((x, i) => `<button class="seg__btn ${i === macSel.m ? "is-active" : ""}" data-mm="${i}">${x.name.replace("MacBook ", "")}</button>`).join("");
    $("#macConfigs").innerHTML = m.configs.map((x, i) => `<button class="config ${i === macSel.c ? "is-active" : ""}" data-mc="${i}">
      <span class="config__label">${x.label}${x.badge ? `<span class="config__badge">${x.badge}</span>` : ""}</span><span class="config__price">${fmt(x.price)}</span></button>`).join("");
    $("#macPrice").textContent = fmt(c.price);
    $("#macInstallments").textContent = `${fmtAlt(c.price)} · o 3 cuotas de ${fmt(c.price / 3)}`;
    $("#macBadge").textContent = m.name;
    const dev = $("#macDevice");
    if (swap) { dev.classList.remove("is-swap"); void dev.offsetWidth; dev.classList.add("is-swap"); setTimeout(() => (dev.innerHTML = Art.render("laptop", m.color, macSel.m % 2 ? "b" : "a")), 280); }
    else dev.innerHTML = Art.render("laptop", m.color, macSel.m % 2 ? "b" : "a");
  }
  $("#macModels").addEventListener("click", (e) => { const b = e.target.closest("[data-mm]"); if (!b || +b.dataset.mm === macSel.m) return; macSel = { m: +b.dataset.mm, c: 0 }; renderMac(); });
  $("#macConfigs").addEventListener("click", (e) => { const b = e.target.closest("[data-mc]"); if (!b) return; macSel.c = +b.dataset.mc; renderMac(false); });
  $("#macAdd").addEventListener("click", (e) => {
    const m = MACS[macSel.m], c = m.configs[macSel.c];
    addToCart(byId(m.id), [c.label], 1, e.currentTarget, c.price);
  });

  /* ---------------- Plan Canje ---------------- */
  let canje = "pro";
  const CANJE = {
    pro: { from: "Tu 17 Pro", to: "18 Pro", diff: 400, old: ["#2d3a55", "pro"], nw: ["#6e2a32", "pro"] },
    max: { from: "Tu 17 Pro Max", to: "18 Pro Max", diff: 500, old: ["#d6d7da", "pro"], nw: ["#3a3d44", "pro"] },
    other: { from: "Tu iPhone", to: "el modelo que quieras", diff: null, old: ["#a5b79d", "base"], nw: ["#6e2a32", "pro"] },
  };
  function renderCanje() {
    const c = CANJE[canje];
    $("#canjeOld").innerHTML = Art.render("phone", ...c.old);
    $("#canjeNew").innerHTML = Art.render("phone", ...c.nw);
    const msg = encodeURIComponent(`¡Hola! Quiero cotizar mi ${c.from.replace("Tu ", "")} para el Plan Canje.`);
    $("#canjeResult").innerHTML = c.diff
      ? `<div class="canje__box"><small>${c.from}</small><strong>→ ${c.to}</strong><span class="canje__big">+USD ${c.diff}</span><small>Podés pagar en cuotas</small></div>
         <div class="canje__box"><small>En pesos (ref.)</small><strong>&nbsp;</strong><span class="canje__big" style="font-size:clamp(26px,3.4vw,36px)">${fmtARS(c.diff)}</span><small>o 3 cuotas de ${fmt(c.diff / 3)}</small></div>
         <div class="canje__box canje__box--wide"><small>Nuevo en caja sellada · Garantía oficial · Accesorios de regalo</small><a class="btn btn--primary btn--sm" target="_blank" rel="noopener" href="https://wa.me/${CFG.whatsapp}?text=${msg}">Quiero mi canje</a></div>`
      : `<div class="canje__box canje__box--wide"><div><strong>¿Tenés otro modelo?</strong><small>Mandanos fotos y el estado de batería. Te lo cotizamos por mensaje en el día.</small></div><a class="btn btn--primary btn--sm" target="_blank" rel="noopener" href="https://ig.me/m/${CFG.instagram}">Cotizá por DM</a></div>`;
  }
  $("#canjeFrom").addEventListener("click", (e) => {
    const b = e.target.closest("[data-canje]");
    if (!b) return;
    canje = b.dataset.canje;
    $$("#canjeFrom .seg__btn").forEach((x) => x.classList.toggle("is-active", x === b));
    const v = $(".canje__visual"); v.classList.add("is-swap"); setTimeout(() => v.classList.remove("is-swap"), 500);
    renderCanje();
  });

  /* ---------------- Navidad ---------------- */
  function renderGifts() {
    $("#giftGuide").innerHTML = window.GIFTS.map((g) => {
      const p = byId(g.pid);
      return `<article class="gift reveal is-in"><span class="gift__ribbon"></span><span class="gift__k">${g.title}</span>
        <div class="gift__art">${art(p)}</div><h4>${p.name}</h4><p>${g.note}</p>
        <div class="gift__foot"><span class="price">${hasRange(p) ? '<span class="price__from">Desde </span>' : ""}${fmt(p.price)}</span><button class="add-btn" data-gift="${p.id}" aria-label="Agregar ${p.name}">+</button></div></article>`;
    }).join("");
  }
  $("#giftGuide").addEventListener("click", (e) => {
    const b = e.target.closest("[data-gift]");
    if (!b) return;
    const p = byId(b.dataset.gift);
    if (p.options && p.options.length) openProduct(p.id); else addToCart(p, [], 1, b);
  });

  function tickCountdown() {
    const now = new Date();
    let target = new Date(now.getFullYear(), 11, 24, 0, 0, 0);
    if (now > new Date(now.getFullYear(), 11, 25, 23, 59)) target = new Date(now.getFullYear() + 1, 11, 24);
    const diff = Math.max(0, target - now);
    const v = { d: Math.floor(diff / 864e5), h: Math.floor(diff / 36e5) % 24, m: Math.floor(diff / 6e4) % 60, s: Math.floor(diff / 1e3) % 60 };
    Object.entries(v).forEach(([k, n]) => { const el = $(`[data-cd="${k}"]`); const t = String(n).padStart(2, "0"); if (el.textContent !== t) el.textContent = t; });
  }
  tickCountdown(); setInterval(tickCountdown, 1000);

  // nieve
  (function snow() {
    const cv = $("#snow"); if (!cv || reduceMotion) return;
    const ctx = cv.getContext("2d"); let W, H, flakes = [], running = false;
    const dpr = Math.min(2, devicePixelRatio || 1);
    function size() { W = cv.offsetWidth; H = cv.offsetHeight; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      flakes = Array.from({ length: Math.round(W / 14) }, () => ({ x: Math.random() * W, y: Math.random() * H, r: Math.random() * 1.8 + 0.4, s: Math.random() * 0.6 + 0.25, w: Math.random() * Math.PI * 2, o: Math.random() * 0.5 + 0.2, hot: Math.random() < 0.15 })); }
    function frame() {
      if (!running) return;
      ctx.clearRect(0, 0, W, H);
      flakes.forEach((f) => { f.y += f.s; f.w += 0.01; f.x += Math.sin(f.w) * 0.3; if (f.y > H) { f.y = -4; f.x = Math.random() * W; }
        ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 7); ctx.fillStyle = f.hot ? `rgba(255,106,0,${f.o})` : `rgba(255,255,255,${f.o})`; ctx.fill(); });
      requestAnimationFrame(frame);
    }
    size(); addEventListener("resize", size);
    new IntersectionObserver(([e]) => { running = e.isIntersecting; if (running) frame(); }).observe(cv);
  })();

  /* ---------------- cuotas ---------------- */
  let plan = 1;
  const calcSel = $("#calcProduct");
  calcSel.innerHTML = [...PRODUCTS].filter((p) => p.price >= 100).sort((a, b) => a.rank - b.rank)
    .flatMap((p) => p.cat === "mac" ? window.MACS.find((m) => m.id === p.id).configs.map((c) => `<option value="${c.price}">${p.name} · ${c.label}</option>`) : [`<option value="${p.price}">${p.name}${hasRange(p) ? " · base" : ""}</option>`]).join("");
  function renderCalc() {
    const base = +calcSel.value, k = CFG.plans[plan], total = base * (1 + k);
    $("#calcMonthly").textContent = fmt(total / plan);
    $("#calcTotal").textContent = fmt(total);
    $("#calcNote").textContent = plan === 1 ? "Pago en un solo pago. Consultá precio especial por transferencia o efectivo." :
      k === 0 ? `${plan} cuotas sin interés (referencial). En pesos: ${fmtARS(total / plan)} por mes.` : `${plan} cuotas con recargo de ${Math.round(k * 100)}% (referencial). En pesos: ${fmtARS(total / plan)} por mes.`;
  }
  calcSel.addEventListener("change", renderCalc);
  $("#calcPlans").addEventListener("click", (e) => { const b = e.target.closest("[data-plan]"); if (!b) return; plan = +b.dataset.plan; $$("#calcPlans .seg__btn").forEach((x) => x.classList.toggle("is-active", x === b)); renderCalc(); });

  /* ---------------- empresas ---------------- */
  $("#bizForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const f = e.currentTarget;
    if (!validate($$("[required]", f))) return;
    $("#bizOk").hidden = false;
    toast("¡Consulta enviada! Te respondemos pronto.", "✓");
    f.reset(); $$(".field", f).forEach((x) => x.classList.remove("is-error"));
  });
  document.addEventListener("input", (e) => { const fl = e.target.closest(".field.is-error"); if (fl) fl.classList.remove("is-error"); });

  /* ---------------- toasts / confetti ---------------- */
  function toast(text, icon = "✓", action) {
    const t = document.createElement("div");
    t.className = "toast";
    t.innerHTML = `<span class="toast__icon">${icon}</span><span></span>${action ? `<button>${action.label}</button>` : ""}`;
    t.children[1].textContent = text;
    if (action) t.querySelector("button").onclick = () => { action.fn(); dismiss(); };
    $("#toasts").appendChild(t);
    const dismiss = () => { t.classList.add("is-out"); setTimeout(() => t.remove(), 400); };
    setTimeout(dismiss, 3200);
    while ($("#toasts").children.length > 3) $("#toasts").firstChild.remove();
  }
  function confetti() {
    if (reduceMotion) return;
    const colors = ["#ff2e12", "#ff4a1c", "#ff6a00", "#ffffff", "#ffb070"];
    for (let i = 0; i < 70; i++) {
      const p = document.createElement("i");
      p.style.cssText = `position:fixed;z-index:600;left:50%;top:40%;width:${6 + Math.random() * 6}px;height:${8 + Math.random() * 8}px;background:${colors[i % colors.length]};border-radius:2px;pointer-events:none`;
      document.body.appendChild(p);
      const a = Math.random() * Math.PI * 2, v = 160 + Math.random() * 320;
      p.animate([{ transform: "translate(-50%,-50%) rotate(0)", opacity: 1 }, { transform: `translate(${Math.cos(a) * v}px, ${Math.sin(a) * v + 300}px) rotate(${Math.random() * 720}deg)`, opacity: 0 }],
        { duration: 1400 + Math.random() * 800, easing: "cubic-bezier(.2,.8,.3,1)" }).onfinish = () => p.remove();
    }
  }

  /* ---------------- init ---------------- */
  renderProducts(); movePill(); renderMac(false); renderCanje(); renderGifts(); renderCalc(); renderCart();
  if (currency !== "USD") setCurrency(currency);
})();
