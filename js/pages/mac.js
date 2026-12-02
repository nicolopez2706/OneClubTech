/* Configurador de MacBook: usa los productos de categoría "mac" y su opción "Configuración" */
OC.ready.then(() => {
  const { $, esc } = OC;
  const MACS = OC.products.filter((p) => p.cat === "mac").sort((a, b) => a.price - b.price);
  if (!MACS.length) return;
  const start = Math.max(0, MACS.findIndex((m) => m.id === OC.params.get("m")));
  let sel = { m: start, c: 0 };
  const configs = (m) => (m.options && m.options[0] ? m.options[0].values : [{ label: "Base", delta: 0 }]).map((v) => ({ ...v, price: m.price + (+v.delta || 0) }));

  function render(swap) {
    const m = MACS[sel.m], list = configs(m), c = list[sel.c];
    $("#macModels").innerHTML = MACS.map((x, i) => `<button class="seg__btn ${i === sel.m ? "is-active" : ""}" data-mm="${i}">${esc(x.name.replace("MacBook ", ""))}</button>`).join("");
    $("#macConfigs").innerHTML = list.map((x, i) => `<button class="config ${i === sel.c ? "is-active" : ""}" data-mc="${i}"><span class="config__label">${esc(x.label)}${x.badge ? `<span class="config__badge">${esc(x.badge)}</span>` : ""}</span><span class="config__price">${OC.fmt(x.price)}</span></button>`).join("");
    $("#macPrice").textContent = OC.fmt(c.price);
    $("#macInstallments").textContent = `${OC.fmtAlt(c.price)}${OC.bestPlan(c.price) ? " · o " + OC.bestPlan(c.price) : ""}`;
    $("#macBadge").textContent = m.name;
    const dev = $("#macDevice"), draw = () => (dev.innerHTML = Art.render("laptop", m.art[1], sel.m % 2 ? "b" : "a"));
    if (swap && !OC.reduceMotion) { dev.classList.remove("is-swap"); void dev.offsetWidth; dev.classList.add("is-swap"); setTimeout(draw, 280); } else draw();
  }
  $("#macModels").addEventListener("click", (e) => { const b = e.target.closest("[data-mm]"); if (!b || +b.dataset.mm === sel.m) return; sel = { m: +b.dataset.mm, c: 0 }; render(true); });
  $("#macConfigs").addEventListener("click", (e) => { const b = e.target.closest("[data-mc]"); if (!b) return; sel.c = +b.dataset.mc; render(false); });
  $("#macAdd").addEventListener("click", (e) => { const m = MACS[sel.m], c = configs(m)[sel.c]; OC.addToCart(m, [c.label], 1, e.currentTarget, c.price); });

  $("#vsAir").innerHTML = Art.render("laptop", "#cfd2d6");
  $("#vsPro").innerHTML = Art.render("laptop", "#3b3d42", "b");
  const from = (pre) => Math.min(...MACS.filter((m) => m.name.includes(pre)).map((m) => m.price));
  const prices = () => { $("#vsAirPrice").textContent = OC.fmt(from("Air")); $("#vsProPrice").textContent = OC.fmt(from("Pro")); };
  render(false); prices();
  OC.on("currency", () => { render(false); prices(); });
});
