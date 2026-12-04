/* Inicio: vidriera, modelos, comparador y destacados */
OC.ready.then(() => {
  const { $, $$, esc } = OC;

  /* ---------- vidriera ---------- */
  const SLIDES = [
    { id: "ip18p", eyebrow: "Nuevo · En stock en Villa Allende", tag: "Potencia Pro en un tamaño cómodo. Ahora en Borgoña.", alt: ["Plan Canje", "canje.html"], color: 0 },
    { id: "ip18pm", eyebrow: "El más vendido", tag: "La pantalla más grande y la batería que más dura.", alt: ["Plan Canje", "canje.html"], color: 0 },
    { id: "air13", eyebrow: "Este año, Papá Noel trae MacBook", tag: "Liviana, silenciosa y con batería para todo el día.", alt: ["Armá la tuya", "mac.html"] },
    { id: "app3", eyebrow: "Ideal para regalar", tag: "Silencio total o sonido envolvente. Vos elegís.", alt: ["Ver accesorios", "tienda.html?cat=accesorios"] },
  ].filter((s) => OC.byId(s.id));
  let cur = 0, colorIdx = 0, timer = null;
  const DURATION = 7000;

  function visual(p, color) {
    if (p.art[0] === "phone") {
      return `<div class="vitrine__pair">${Art.render("phoneFront", color)}${OC.art(p, color)}</div>`;
    }
    return `<div class="vitrine__single vitrine__single--${esc(p.art[0])}">${OC.art(p, color)}</div>`;
  }

  function paint(animate = true) {
    const s = SLIDES[cur], p = OC.byId(s.id);
    const col = (p.options || []).find((o) => o.name === "Color");
    const color = col ? col.values[colorIdx].swatch : null;
    $("#vEyebrow").textContent = s.eyebrow;
    $("#vName").textContent = p.name;
    $("#vTag").textContent = s.tag;
    $("#vPrice").textContent = (OC.hasRange(p) ? "Desde " : "") + OC.fmt(p.price);
    $("#vCuotas").textContent = OC.bestPlan(p.price) || OC.fmtAlt(p.price);
    $("#vBuy").href = OC.url(p);
    $("#vAlt").textContent = s.alt[0]; $("#vAlt").href = s.alt[1];
    $("#vColors").innerHTML = col
      ? col.values.map((v, i) => `<button class="color-dot ${i === colorIdx ? "is-active" : ""}" style="background:${esc(v.swatch)}" data-vc="${i}" aria-label="${esc(v.label)}" title="${esc(v.label)}"></button>`).join("") + `<span class="color-name">${esc(col.values[colorIdx].label)}</span>`
      : "";
    $("#vOrb").style.background = `radial-gradient(circle, ${color && p.art[0] === "phone" ? color : "#ff3a14"}, transparent 65%)`;
    const art = $("#vArt");
    if (animate && !OC.reduceMotion) {
      art.classList.remove("is-in"); art.classList.add("is-out");
      setTimeout(() => { art.innerHTML = visual(p, color); art.classList.remove("is-out"); void art.offsetWidth; art.classList.add("is-in"); }, 260);
      $$(".vitrine__copy > *:not(.eyebrow)").forEach((el, i) => { el.animate([{ opacity: 0, transform: "translateY(14px)" }, { opacity: 1, transform: "none" }], { duration: 600, delay: i * 50, easing: "cubic-bezier(.22,1,.36,1)", fill: "backwards" }); });
    } else art.innerHTML = visual(p, color);
    $$(".vtab").forEach((t, i) => { t.classList.toggle("is-active", i === cur); t.setAttribute("aria-selected", i === cur); });
  }

  $("#vTabs").innerHTML = SLIDES.map((s, i) => {
    const p = OC.byId(s.id);
    return `<button class="vtab" role="tab" data-slide="${i}"><span class="vtab__name">${esc(p.name)}</span><span class="vtab__price">${(OC.hasRange(p) ? "Desde " : "") + OC.fmt(p.price)}</span><i class="vtab__bar"><b></b></i></button>`;
  }).join("");

  function go(i, user) {
    cur = (i + SLIDES.length) % SLIDES.length; colorIdx = SLIDES[cur].color || 0; paint();
    restart(user);
  }
  function restart(stop) {
    clearTimeout(timer);
    $$(".vtab__bar b").forEach((b) => { b.style.animation = "none"; void b.offsetWidth; b.style.animation = ""; });
    if (stop || OC.reduceMotion) { $("#vTabs").classList.add("is-paused"); return; }
    timer = setTimeout(() => go(cur + 1), DURATION);
  }
  $("#vTabs").addEventListener("click", (e) => { const b = e.target.closest("[data-slide]"); if (b) go(+b.dataset.slide, true); });
  $("#vColors").addEventListener("click", (e) => {
    const b = e.target.closest("[data-vc]"); if (!b) return;
    colorIdx = +b.dataset.vc; paint(false);
    const art = $("#vArt"); art.classList.remove("is-pop"); void art.offsetWidth; art.classList.add("is-pop");
    restart(true);
  });
  // tilt 3D del producto
  const stage = $("#vStage");
  if (OC.canHover && !OC.reduceMotion) {
    stage.addEventListener("pointermove", (e) => {
      const r = stage.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      $("#vArt").style.transform = `rotateY(${x * 18}deg) rotateX(${-y * 14}deg)`;
    });
    stage.addEventListener("pointerleave", () => ($("#vArt").style.transform = ""));
  }
  paint(false); restart();

  /* ---------- categorías ---------- */
  const ART = {
    iphone: () => Art.render("phone", "#6e2a32", "pro"), mac: () => Art.render("laptop", "#c9ccd1"), ipad: () => Art.render("tablet", "#7d8db0"),
    watch: () => Art.render("watch", "#ff4a1c"), accesorios: () => Art.render("earbuds"), fundas: () => Art.render("case", "#ff4a1c"), vidrios: () => Art.render("glass"),
    dji: () => Art.render("drone"), hogar: () => Art.render("airfryer"), termos: () => Art.render("thermos", "#ff4a1c"), vapes: () => Art.render("vaporizer"),
  };
  const SUB = { iphone: () => "Desde " + OC.fmt(Math.min(...OC.products.filter((p) => p.cat === "iphone").map((p) => p.price))), mac: "Chip M5", ipad: "Air, Pro y mini", watch: "Series, SE y Ultra",
    accesorios: "Audio y carga", fundas: "MagSafe y más", vidrios: "Protección 9H", dji: "Drones y cámaras", hogar: "Electro y casa", termos: "También con tu logo", vapes: "Vapes · solo +18" };
  const CATS = OC.cats.filter((c) => OC.products.some((p) => p.cat === c.key)).map((c) => ({ href: c.href, art: (ART[c.key] || ART.accesorios)(), name: c.label, sub: typeof SUB[c.key] === "function" ? SUB[c.key]() : SUB[c.key] || "" }));
  $("#cats").innerHTML = CATS.map((c) => `<a class="cat" href="${c.href}"><span class="cat__art">${c.art}</span><span class="cat__name">${esc(c.name)}</span><span class="cat__sub">${esc(c.sub)}</span></a>`).join("");

  /* ---------- banners, destacados, accesorios ---------- */
  $("#bannerCanje").innerHTML = `<div class="banner__pair">${Art.render("phone", "#2d3a55", "pro")}${Art.render("phone", "#6e2a32", "pro")}</div>`;
  $("#bannerXmas").innerHTML = Art.render("laptop", "#cfd2d6");
  function renderGrids() {
    $("#bestSellers").innerHTML = [...OC.products].sort((a, b) => a.rank - b.rank).slice(0, 4).map(OC.card).join("");
  }
  renderGrids();
  OC.on("currency", () => { paint(false); renderGrids(); $$(".vtab").forEach((t, i) => { const p = OC.byId(SLIDES[i].id); t.querySelector(".vtab__price").textContent = (OC.hasRange(p) ? "Desde " : "") + OC.fmt(p.price); }); });
  OC.reveal();
});
