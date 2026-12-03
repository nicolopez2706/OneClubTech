/* One Club · Opiniones, avisos de stock y mails automáticos (panel)
 * Opiniones: las dejan quienes compraron; acá se pueden ocultar o borrar.
 * Avisos: quiénes tocaron "Avisame" en un producto sin stock (el mail sale solo desde la base cuando vuelve).
 * Mails: remitente y clave de Resend, guardados en la base (solo los ven los admins). */
window.addEventListener("adm:ready", () => {
  "use strict";
  const { esc, toast, DB } = window.ADM;
  const $ = (s, el = document) => el.querySelector(s);
  const live = DB.mode === "supabase";
  const fdate = (d) => (d ? new Date(d).toLocaleDateString("es-AR", { day: "2-digit", month: "2-digit", year: "numeric" }) : "—");
  const fdt = (d) => (d ? new Date(d).toLocaleString("es-AR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "—");
  const pname = (id) => { const p = (window.ADM.data().products || []).find((x) => x.id === id); return p ? p.name : id; };
  const missing = (e) => /does not exist|schema cache|relation|could not find/i.test((e && e.message) || "");
  const sqlHint = "Falta correr la última versión de supabase/schema.sql en Supabase (SQL Editor → pegar entero → Run).";

  /* ---------- opiniones y avisos ---------- */
  let reviews = [], alerts = [];
  async function loadOpiniones() {
    let err = "";
    try { reviews = await DB.reviews.all(); } catch (e) { reviews = []; err = missing(e) ? sqlHint : e.message; }
    try { alerts = await DB.stockAlerts.list(); } catch (e) { alerts = []; err = err || (missing(e) ? sqlHint : e.message); }
    renderOpiniones(err);
  }
  function renderOpiniones(err) {
    const vis = reviews.filter((r) => r.visible);
    const avg = vis.length ? vis.reduce((s, r) => s + r.estrellas, 0) / vis.length : 0;
    const pending = alerts.filter((a) => !a.avisado);
    $("#oKpis").innerHTML = `
      <div class="kpi"><span class="kpi__k">Puntaje promedio</span><strong class="kpi__v">${vis.length ? avg.toLocaleString("es-AR", { maximumFractionDigits: 1, minimumFractionDigits: 1 }) + " ★" : "—"}</strong><span class="kpi__s">${vis.length} publicadas</span></div>
      <div class="kpi"><span class="kpi__k">Opiniones</span><strong class="kpi__v">${reviews.length}</strong><span class="kpi__s">${reviews.length - vis.length} ocultas</span></div>
      <div class="kpi"><span class="kpi__k">Esperando stock</span><strong class="kpi__v">${new Set(pending.map((a) => a.email)).size}</strong><span class="kpi__s">${alerts.length - pending.length} ya avisados</span></div>`;
    $("#rvCount").textContent = err || `${reviews.length} en total`;
    $("#rvRows").innerHTML = reviews.length ? reviews.map((r) => `
      <tr class="${r.visible ? "" : "adm-off"}"><td>${fdate(r.creado)}</td><td>${esc(pname(r.producto))}</td><td class="adm-stars">${"★".repeat(r.estrellas)}${"☆".repeat(5 - r.estrellas)}</td>
      <td>${esc(r.nombre)}${r.demo ? ' <small class="adm-pill">ejemplo</small>' : ""}</td><td>${esc(r.texto || "—")}</td>
      <td><div class="adm-row adm-row--nowrap"><button class="btn btn--text btn--sm" data-rv-vis="${r.id}">${r.visible ? "Ocultar" : "Mostrar"}</button><button class="btn btn--text btn--sm" data-rv-del="${r.id}">Borrar</button></div></td></tr>`).join("")
      : `<tr><td colspan="6" class="adm-muted">Todavía no hay opiniones. Aparecen cuando un cliente que compró entra a la ficha del producto con su cuenta.</td></tr>`;
    const groups = {};
    pending.forEach((a) => { const k = a.producto + "§" + a.variante; (groups[k] = groups[k] || { producto: a.producto, variante: a.variante, mails: [] }).mails.push(a.email); });
    const rows = Object.values(groups).sort((a, b) => b.mails.length - a.mails.length);
    $("#alCount").textContent = `${pending.length} pendientes`;
    $("#alRows").innerHTML = rows.length ? rows.map((g) => `
      <tr><td>${esc(pname(g.producto))}</td><td>${esc(g.variante ? g.variante.split("|").join(", ") : "Cualquiera")}</td><td><b>${g.mails.length}</b></td><td class="adm-mails">${g.mails.map(esc).join(", ")}</td></tr>`).join("")
      : `<tr><td colspan="4" class="adm-muted">Nadie está esperando stock por ahora.</td></tr>`;
  }
  document.addEventListener("click", async (e) => {
    const v = e.target.closest("[data-rv-vis]"), d = e.target.closest("[data-rv-del]");
    if (v) {
      const r = reviews.find((x) => String(x.id) === v.dataset.rvVis); if (!r) return;
      try { await DB.reviews.setVisible(r.id, !r.visible); r.visible = !r.visible; renderOpiniones(); toast(r.visible ? "Opinión visible" : "Opinión oculta"); } catch (err) { toast(err.message, "!"); }
    }
    if (d) {
      if (!d.dataset.sure) { d.dataset.sure = "1"; d.textContent = "¿Seguro?"; setTimeout(() => { if (d.isConnected) { delete d.dataset.sure; d.textContent = "Borrar"; } }, 3000); return; }
      try { await DB.reviews.remove(+d.dataset.rvDel || d.dataset.rvDel); reviews = reviews.filter((x) => String(x.id) !== d.dataset.rvDel); renderOpiniones(); toast("Opinión borrada"); } catch (err) { toast(err.message, "!"); }
    }
    const tab = e.target.closest('[data-tab="opiniones"], [data-tab="ajustes"]');
    if (tab) (tab.dataset.tab === "opiniones" ? loadOpiniones : loadMail)();
  });

  /* ---------- mails automáticos ---------- */
  const F = { remitente: "#mFrom", api_key: "#mKey", responder_a: "#mReply", sitio: "#mSite" };
  const C = { pedido_recibido: "#mOrder", pedido_enviado: "#mShip", stock_vuelve: "#mStock" };
  const status = (t) => ($("#mStatus").textContent = t);
  let loaded = false;
  async function loadMail() {
    try {
      const c = await DB.mail.getConfig();
      if (!loaded) {
        Object.entries(F).forEach(([k, s]) => ($(s).value = c[k] || ""));
        Object.entries(C).forEach(([k, s]) => ($(s).checked = c[k] !== false));
        if (!$("#mSite").value) $("#mSite").value = new URL(".", location.href).href;
        loaded = true;
      }
      status(!live ? "En la demo los mails no salen: quedan anotados abajo." : c.remitente && c.api_key ? "✓ Configurados" : "Todavía sin configurar: no se manda nada.");
    } catch (e) { status(missing(e) ? sqlHint : e.message); }
    renderLog();
  }
  async function renderLog() {
    let log = [];
    try { log = await DB.mail.log(); } catch { log = []; }
    const cls = { enviado: "ok", "sin configurar": "warn", error: "err" };
    $("#mLog").innerHTML = log.length ? log.slice(0, 30).map((m) => `<tr><td>${fdt(m.creado)}</td><td>${esc(m.para || "")}</td><td>${esc(m.asunto || "")}</td>
      <td class="adm-log--${cls[m.estado] || "warn"}" title="${esc(m.detalle || "")}">${esc(m.estado === "enviado" ? "Enviado" : m.estado === "sin configurar" ? "No salió: falta configurar" : "Error")}</td></tr>`).join("")
      : `<tr><td colspan="4" class="adm-muted">Todavía no se mandó ningún mail.</td></tr>`;
  }
  $("#mSave").addEventListener("click", async () => {
    const c = {};
    Object.entries(F).forEach(([k, s]) => (c[k] = $(s).value.trim()));
    Object.entries(C).forEach(([k, s]) => (c[k] = $(s).checked));
    if (c.sitio && !c.sitio.endsWith("/")) c.sitio += "/";
    if (c.remitente && !/@/.test(c.remitente)) { toast("El remitente tiene que tener un mail, ej: One Club <pedidos@tudominio.com.ar>", "!"); return; }
    if (c.api_key && !/^re_/.test(c.api_key)) { toast("La clave de Resend empieza con re_", "!"); return; }
    $("#mSave").disabled = true;
    try { await DB.mail.saveConfig(c); $("#mSite").value = c.sitio; toast("Mails guardados"); loaded = true; await loadMail(); }
    catch (e) { toast(missing(e) ? sqlHint : e.message, "!"); }
    $("#mSave").disabled = false;
  });
  $("#mTest").addEventListener("click", async () => {
    const para = (DB.user && DB.user.email) || $("#mReply").value.trim();
    if (!para) { toast("Escribí tu mail en \"Respuestas a\" para mandarte la prueba", "!"); return; }
    $("#mTest").disabled = true;
    try {
      const ok = await DB.mail.test(para);
      toast(ok ? (live ? `Prueba enviada a ${para}. Si no llega en un minuto, revisá spam y los datos de Resend.` : "En la demo no salen mails, pero quedó anotado abajo.") : "No salió: completá remitente y clave y tocá Guardar", ok ? "✓" : "!");
    } catch (e) { toast(missing(e) ? sqlHint : e.message, "!"); }
    $("#mTest").disabled = false; renderLog();
  });

  loadMail();
  loadOpiniones();
});
