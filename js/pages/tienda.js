/* Tienda: catálogo con filtros por categoría (?cat=), búsqueda y orden */
OC.ready.then(() => {
  const { $, $$ } = OC;
  const TITLES = { all: ["Tienda", "Tecnología y mucho más: Apple, DJI, hogar, termos y mates. Todo nuevo y con garantía."] };
  OC.cats.forEach((c) => (TITLES[c.key] = [c.label, c.sub]));
  // Chips de categoría (solo las que tienen productos a la venta)
  $("#filters").insertAdjacentHTML("afterbegin", `<button class="chip" data-filter="all">Todo</button>` +
    OC.cats.filter((c) => OC.products.some((p) => p.cat === c.key)).map((c) => `<button class="chip" data-filter="${c.key}">${OC.esc(c.label)}</button>`).join(""));
  let filter = TITLES[OC.params.get("cat")] ? OC.params.get("cat") : "all";
  let query = OC.params.get("q") || "", sort = "featured";
  $("#shopSearch").value = query;

  function render() {
    const q = OC.norm(query);
    const list = OC.products
      .filter((p) => (filter === "all" || p.cat === filter) && (!q || OC.norm(p.name + " " + (p.tag || "") + " " + (OC.catLabel[p.cat] || "")).includes(q)))
      .sort({ featured: (a, b) => a.rank - b.rank, "price-asc": (a, b) => a.price - b.price, "price-desc": (a, b) => b.price - a.price, name: (a, b) => a.name.localeCompare(b.name) }[sort]);
    $("#products").innerHTML = list.map(OC.card).join("");
    $("#productsEmpty").hidden = list.length > 0;
    $("#shopCount").textContent = `${list.length} ${list.length === 1 ? "producto" : "productos"}`;
    const [t, s] = TITLES[filter];
    $("#shopTitle").textContent = t; $("#shopSub").textContent = s; $("#crumbCat").textContent = t;
    document.title = `${t} · One Club`;
    $("#compare").hidden = filter !== "iphone";
    if (filter === "iphone") renderLineup();
  }
  const sizes = { '6,9"': 1, '6,5"': 0.95, '6,3"': 0.92, '6,1"': 0.88 };
  function renderLineup() {
    const phones = OC.products.filter((p) => p.cat === "iphone").sort((a, b) => b.price - a.price);
    $("#lineup-track").innerHTML = phones.map((p) => {
      const scr = (p.specs || []).find((s) => s[0] === "Pantalla");
      const k = scr ? sizes[scr[1]] || 0.9 : 0.9;
      return `<article class="lu">
        <a class="lu__art" href="${OC.url(p)}" style="--k:${k};--tint:${OC.esc(OC.tint(p))}">${OC.art(p)}</a>
        <h3 class="lu__name">${OC.esc(p.name)}</h3>
        <div class="lu__price">Desde ${OC.fmt(p.price)}</div>
        <div class="lu__actions"><a class="btn btn--primary btn--sm" href="${OC.url(p)}">Ver</a></div>
        <dl class="lu__specs">${(p.specs || []).map(([k2, v]) => `<div><dt>${OC.esc(k2)}</dt><dd>${OC.esc(v)}</dd></div>`).join("")}</dl>
      </article>`;
    }).join("");
  }
  const pill = $("#filterPill");
  function movePill() { const a = $(".chip.is-active"); if (a) { pill.style.left = a.offsetLeft + "px"; pill.style.width = a.offsetWidth + "px"; } }
  function setFilter(f, push) {
    filter = f;
    $$(".chip").forEach((c) => c.classList.toggle("is-active", c.dataset.filter === f));
    movePill(); render();
    const a = $(".chip.is-active"); if (a && push) a.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "smooth" });
    if (push) history.replaceState(null, "", f === "all" ? "tienda.html" : `tienda.html?cat=${f}`);
  }
  $$(".chip").forEach((c) => c.addEventListener("click", () => setFilter(c.dataset.filter, true)));
  addEventListener("resize", movePill);
  if (document.fonts) document.fonts.ready.then(movePill);
  let t;
  $("#shopSearch").addEventListener("input", (e) => { clearTimeout(t); t = setTimeout(() => { query = e.target.value.trim(); render(); }, 120); });
  $("#shopSort").addEventListener("change", (e) => { sort = e.target.value; render(); });
  OC.on("currency", render);
  setFilter(filter);
});
