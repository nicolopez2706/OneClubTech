/* Ayuda: simulador de cuotas */
OC.ready.then(() => {
  const { $, $$, esc } = OC;
  const plans = OC.plans();
  let plan = 1;
  const sel = $("#calcProduct");
  sel.innerHTML = [...OC.products].filter((p) => p.price >= 100).sort((a, b) => a.rank - b.rank).flatMap((p) => {
    const opt = (p.options || []).find((o) => o.name !== "Color" && o.values.some((v) => v.delta));
    return opt ? opt.values.map((v) => `<option value="${p.price + (+v.delta || 0)}">${esc(p.name)} · ${esc(v.label)}</option>`) : [`<option value="${p.price}">${esc(p.name)}</option>`];
  }).join("");
  const pre = OC.byId(OC.params.get("id")); if (pre) sel.value = String(pre.price);
  $("#calcPlans").innerHTML = Object.keys(plans).map((q) => `<button class="seg__btn ${+q === plan ? "is-active" : ""}" data-plan="${q}">${q === "1" ? "1 pago" : q + " cuotas"}</button>`).join("");

  function render() {
    const base = +sel.value, k = +plans[plan] || 0, total = base * (1 + k);
    $("#calcMonthly").textContent = OC.fmt(total / plan);
    $("#calcTotal").textContent = OC.fmt(total);
    $("#calcNote").textContent = plan === 1 ? "Un solo pago. Consultá precio especial por transferencia o efectivo."
      : k === 0 ? `${plan} cuotas sin interés. En pesos: ${OC.fmtARS(total / plan)} por mes.` : `${plan} cuotas con ${Math.round(k * 100)}% de recargo. En pesos: ${OC.fmtARS(total / plan)} por mes.`;
    $("#calcRate").textContent = `Cotización usada hoy: $ ${Math.round(OC.rate).toLocaleString("es-AR")} por dólar.`;
  }
  sel.addEventListener("change", render);
  $("#calcPlans").addEventListener("click", (e) => { const b = e.target.closest("[data-plan]"); if (!b) return; plan = +b.dataset.plan; $$("#calcPlans .seg__btn").forEach((x) => x.classList.toggle("is-active", x === b)); render(); });
  render();
  OC.on("currency", render);
});
