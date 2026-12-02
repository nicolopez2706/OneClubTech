/* Plan Canje */
OC.ready.then(() => {
  const { $, $$ } = OC;
  let canje = "pro";
  const CANJE = {
    pro: { from: "Tu 17 Pro", to: "18 Pro", diff: 400, old: ["#2d3a55", "pro"], nw: ["#6e2a32", "pro"] },
    max: { from: "Tu 17 Pro Max", to: "18 Pro Max", diff: 500, old: ["#d6d7da", "pro"], nw: ["#3a3d44", "pro"] },
    other: { from: "Tu iPhone", to: "el modelo que quieras", diff: null, old: ["#a5b79d", "base"], nw: ["#6e2a32", "pro"] },
  };
  function render() {
    const c = CANJE[canje];
    $("#canjeOld").innerHTML = Art.render("phone", ...c.old);
    $("#canjeNew").innerHTML = Art.render("phone", ...c.nw);
    const wa = OC.waLink(`¡Hola One Club! Quiero cotizar mi ${c.from.replace("Tu ", "")} para el Plan Canje.`);
    $("#canjeResult").innerHTML = c.diff
      ? `<div class="canje__box"><small>${c.from}</small><strong>→ ${c.to}</strong><span class="canje__big">+USD ${c.diff}</span><small>Podés pagar en cuotas</small></div>
         <div class="canje__box"><small>En pesos</small><strong>&nbsp;</strong><span class="canje__big canje__big--sm">${OC.fmtARS(c.diff)}</span><small>${OC.bestPlan(c.diff) ? "o " + OC.bestPlan(c.diff) : "&nbsp;"}</small></div>
         <div class="canje__box canje__box--wide"><small>Nuevo en caja sellada · Garantía oficial · Accesorios de regalo</small><a class="btn btn--primary btn--sm" target="_blank" rel="noopener" href="${wa}">Quiero mi canje</a></div>`
      : `<div class="canje__box canje__box--wide"><div><strong>¿Tenés otro modelo?</strong><small>Mandanos fotos y el estado de batería. Te lo cotizamos en el día.</small></div><a class="btn btn--primary btn--sm" target="_blank" rel="noopener" href="${wa}">Cotizá tu equipo</a></div>`;
  }
  $("#canjeFrom").addEventListener("click", (e) => {
    const b = e.target.closest("[data-canje]"); if (!b) return;
    canje = b.dataset.canje;
    $$("#canjeFrom .seg__btn").forEach((x) => x.classList.toggle("is-active", x === b));
    const v = $(".canje__visual"); v.classList.add("is-swap"); setTimeout(() => v.classList.remove("is-swap"), 500);
    render();
  });
  render();
  OC.on("currency", render);
});
