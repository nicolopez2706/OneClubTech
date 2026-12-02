/* Tienda: catálogo con filtros por categoría (?cat=), búsqueda y orden */
OC.ready.then(() => {
  const { $, $$ } = OC;
  const TITLES = {
    all: ["Tienda", "Todo nuevo, en caja sellada y con garantía oficial."],
    iphone: ["iPhone", "Toda la línea, nueva en caja sellada. Con funda y vidrio templado de regalo."],
    mac: ["MacBook", "Air y Pro con chip M5. Precios publicados en dólares."],
    fundas: ["Fundas", "MagSafe, silicona, cuero y nuestra edición One Club."],
    vidrios: ["Vidrios templados", "Protección 9H para pantalla y cámara."],
    accesorios: ["Accesorios", "Carga, audio, relojes y más para tu iPhone."],
  };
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
  }
  const pill = $("#filterPill");
  function movePill() { const a = $(".chip.is-active"); if (a) { pill.style.left = a.offsetLeft + "px"; pill.style.width = a.offsetWidth + "px"; } }
  function setFilter(f, push) {
    filter = f;
    $$(".chip").forEach((c) => c.classList.toggle("is-active", c.dataset.filter === f));
    movePill(); render();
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
