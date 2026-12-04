/* Plan Canje: tabla de diferencias (se edita desde el panel → Ajustes → Plan Canje) */
OC.ready.then(() => {
  const { $, $$, esc } = OC;
  const DEFAULT = [{"modelo": "iPhone 17 Pro", "diff": 400, "a": "iPhone 18 Pro"}, {"modelo": "iPhone 17 Pro Max", "diff": 500, "a": "iPhone 18 Pro Max"}, {"modelo": "iPhone 16 Pro 128 GB", "diff": 850, "a": ""}, {"modelo": "iPhone 16 Pro 256 GB", "diff": 800, "a": ""}, {"modelo": "iPhone 15 Pro", "diff": 1000, "a": ""}, {"modelo": "iPhone 14 Pro", "diff": 1100, "a": ""}];
  const tabla = (OC.config.canje && OC.config.canje.length ? OC.config.canje : DEFAULT).filter((r) => r.modelo);
  const COLORS = ["#2d3a55", "#d6d7da", "#3a3d44", "#a5b79d", "#4a4f5a", "#6a5b7b"];
  const corto = (m) => m.replace(/^iPhone\s+/i, "");
  let sel = 0;
  $("#canjeFrom").innerHTML = tabla.map((r, i) => `<button class="seg__btn ${i === 0 ? "is-active" : ""}" data-canje="${i}">${esc(corto(r.modelo))}</button>`).join("") + `<button class="seg__btn" data-canje="other">Otro modelo</button>`;
  $("#canjeTable").innerHTML = tabla.map((r) => `<div class="ctable__row"><span>${esc(corto(r.modelo))}</span><b>+USD ${OC.fmtNum ? OC.fmtNum(r.diff) : Number(r.diff).toLocaleString("es-AR")}</b></div>`).join("");
  function render() {
    const r = sel === "other" ? null : tabla[sel];
    const to = r && r.a ? r.a : "iPhone 18";
    $("#canjeOld").innerHTML = Art.render("phone", COLORS[(sel === "other" ? 3 : sel) % COLORS.length], sel === "other" ? "base" : "pro");
    $("#canjeNew").innerHTML = Art.render("phone", "#6e2a32", "pro");
    const wa = OC.waLink(r ? `¡Hola One Club! Quiero hacer el Plan Canje: tengo un ${r.modelo} y quiero el ${to}.` : "¡Hola One Club! Quiero cotizar mi iPhone para el Plan Canje. Modelo: … Batería: …");
    $("#canjeResult").innerHTML = r
      ? `<div class="canje__box"><small>Tu ${esc(corto(r.modelo))}</small><strong>→ ${esc(to)} nuevo</strong><span class="canje__big">+USD ${Number(r.diff).toLocaleString("es-AR")}</span><small>Podés pagar en cuotas</small></div>
         <div class="canje__box"><small>En pesos</small><strong>&nbsp;</strong><span class="canje__big canje__big--sm">${OC.fmtARS(r.diff)}</span><small>${OC.bestPlan(r.diff) ? "o " + OC.bestPlan(r.diff) : "&nbsp;"}</small></div>
         <div class="canje__box canje__box--wide"><small>Nuevo en caja sellada · Garantía oficial Apple · Accesorios de regalo</small><div class="canje__btns"><a class="btn btn--primary btn--sm" target="_blank" rel="noopener" href="${wa}">Quiero mi canje</a><a class="btn btn--ghost btn--sm" target="_blank" rel="noopener" href="https://ig.me/m/oneclubtech">Por DM</a></div></div>`
      : `<div class="canje__box canje__box--wide"><div><strong>¿Tenés otro modelo?</strong><small>Mandanos fotos y el estado de batería. Te lo cotizamos en el día.</small></div><div class="canje__btns"><a class="btn btn--primary btn--sm" target="_blank" rel="noopener" href="${wa}">Cotizá por WhatsApp</a><a class="btn btn--ghost btn--sm" target="_blank" rel="noopener" href="https://ig.me/m/oneclubtech">Por DM</a></div></div>`;
  }
  $("#canjeFrom").addEventListener("click", (e) => {
    const b = e.target.closest("[data-canje]"); if (!b) return;
    sel = b.dataset.canje === "other" ? "other" : +b.dataset.canje;
    $$("#canjeFrom .seg__btn").forEach((x) => x.classList.toggle("is-active", x === b));
    const v = $(".canje__visual"); v.classList.add("is-swap"); setTimeout(() => v.classList.remove("is-swap"), 500);
    render();
  });
  render();
  OC.on("currency", render);
  OC.reveal();
});
