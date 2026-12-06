/* One Club · Clientes (CRM simple)
 * Junta las cuentas registradas con todos los pedidos (de la web y cargados a mano) y arma la ficha de cada cliente:
 * qué compró, cuándo, cuánto gastó y si acepta promos. Sirve para filtrar y escribirles por WhatsApp o mail. */
window.addEventListener("adm:ready", () => {
  "use strict";
  const { esc, toast, CATS, ls, DB } = window.ADM;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const money = (n) => "USD " + Math.round(n).toLocaleString("es-AR");
  const digits = (t) => String(t || "").replace(/\D/g, "");
  const norm = (t) => String(t || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  const DAY = 864e5;
  const ageMonths = (d) => (Date.now() - new Date(d + "T12:00:00").getTime()) / (30.44 * DAY);
  const fdate = (d) => (d ? d.split("-").reverse().join("/") : "—");
  const ago = (d) => { if (!d) return ""; const m = Math.floor(ageMonths(d)); return m < 1 ? "este mes" : m === 1 ? "hace 1 mes" : m < 24 ? `hace ${m} meses` : `hace ${Math.floor(m / 12)} años`; };
  const DEFAULT_MSG = "¡Hola {nombre}! Te escribimos de One Club 👋 ¿Cómo te está andando tu {producto}? Este mes tenemos Plan Canje: lo entregás como parte de pago y te llevás el iPhone 18 pagando la diferencia en cuotas. ¿Querés que te pasemos una cotización?";

  let profiles = [], customers = [], shown = 40, preset = "todos";
  const f = { q: "", bought: "", ago: "", promo: false };

  /* ---------- acceso al panel (administradores) ---------- */
  let admins = [];
  async function renderAdmins() {
    try { admins = await DB.admin.list(); } catch (e) { $("#admList").innerHTML = `<li class="adm-muted">${esc(e.message)}</li>`; return; }
    $("#admList").innerHTML = admins.map((a) => `<li><div><b>${esc(a.nombre || a.email)}</b>${a.nombre ? `<small>${esc(a.email)}</small>` : ""}${a.yo ? '<span class="adm-pill adm-pill--ok">vos</span>' : ""}</div>
      ${a.yo ? "" : `<button class="btn btn--text btn--sm" data-unadmin="${esc(a.user_id)}">Sacar acceso</button>`}</li>`).join("");
  }
  $("#admAdd").addEventListener("submit", async (e) => {
    e.preventDefault(); const btn = $("#admAdd button"); btn.disabled = true;
    try { const m = await DB.admin.add($("#admEmail").value); $("#admEmail").value = ""; toast(`${m} ya puede entrar al panel`); await renderAdmins(); }
    catch (err) { toast(err.message, "!"); }
    btn.disabled = false;
  });
  $("#admList").addEventListener("click", async (e) => {
    const b = e.target.closest("[data-unadmin]"); if (!b) return;
    if (b.dataset.confirm !== "1") { b.dataset.confirm = "1"; b.textContent = "¿Seguro?"; setTimeout(() => { b.dataset.confirm = ""; b.textContent = "Sacar acceso"; }, 3000); return; }
    try { await DB.admin.remove(b.dataset.unadmin); toast("Acceso quitado"); await renderAdmins(); } catch (err) { toast(err.message, "!"); }
  });
  renderAdmins();

  /* ---------- armar clientes ---------- */
  function build() {
    const sales = (window.ADM.sales ? window.ADM.sales() : []).filter((s) => s.estado !== "cancelado" && s.estado !== "borrado").slice().sort((a, b) => a.fecha.localeCompare(b.fecha));
    const byKey = new Map(), byEmail = new Map(), byTel = new Map();
    const add = (c) => { byKey.set(c.key, c); if (c.email) byEmail.set(c.email, c); if (digits(c.tel).length >= 8) byTel.set(digits(c.tel).slice(-8), c); return c; };
    profiles.forEach((p) => add({ key: p.id, nombre: `${p.nombre || ""} ${p.apellido || ""}`.trim(), email: (p.email || "").toLowerCase(), tel: p.telefono || "", dni: p.dni || "", ciudad: p.ciudad || "", cuenta: true, promos: !!p.acepta_promos, alta: (p.created_at || "").slice(0, 10), orders: [], demo: !!p.demo }));
    sales.forEach((s) => {
      const email = (s.email || "").toLowerCase(), tel8 = digits(s.tel).slice(-8);
      let c = (s.userId && byKey.get(s.userId)) || (email && byEmail.get(email)) || (tel8.length >= 8 && byTel.get(tel8));
      if (!c) {
        const key = s.userId || (email && "e:" + email) || (tel8 && "t:" + tel8) || "n:" + norm(s.cliente || s.id);
        c = byKey.get(key) || add({ key, nombre: s.cliente || "", email, tel: s.tel || "", dni: s.dni || "", ciudad: "", cuenta: false, promos: false, alta: s.fecha, orders: [], demo: !!s.demo });
      }
      c.orders.push(s);
      if (!c.nombre && s.cliente) c.nombre = s.cliente;
      if (!c.email && email) { c.email = email; byEmail.set(email, c); }
      if (!c.tel && s.tel) c.tel = s.tel;
      if (!c.dni && s.dni) c.dni = s.dni;
      if (s.promos) c.promos = true;
    });
    customers = [...byKey.values()].map((c) => {
      const items = c.orders.flatMap((o) => o.items.map((it) => ({ ...it, fecha: o.fecha })));
      const iphones = items.filter((it) => it.cat === "iphone");
      const last = c.orders[c.orders.length - 1];
      return {
        ...c, compras: c.orders.length, total: c.orders.reduce((a, o) => a + o.total, 0),
        primera: c.orders[0] ? c.orders[0].fecha : "", ultima: last ? last.fecha : "",
        items, lastIphone: iphones[iphones.length - 1] || null, lastItem: items[items.length - 1] || null,
      };
    }).filter((c) => c.nombre || c.email || c.tel);
    fillBought();
  }

  function fillBought() {
    const names = [...new Set(customers.flatMap((c) => c.items.map((it) => it.name)))].sort((a, b) => a.localeCompare(b));
    const sel = $("#cBought"), cur = f.bought;
    sel.innerHTML = `<option value="">Cualquier producto</option><optgroup label="Categoría">${Object.entries(CATS).map(([k, v]) => `<option value="cat:${k}">${esc(v)}</option>`).join("")}</optgroup><optgroup label="Producto">${names.map((n) => `<option value="p:${esc(n)}">${esc(n)}</option>`).join("")}</optgroup>`;
    sel.value = cur;
  }

  /* ---------- filtros ---------- */
  const PRESETS = {
    todos: () => true,
    canje: (c) => c.lastIphone && ageMonths(c.lastIphone.fecha) >= 12,
    frecuentes: (c) => c.compras >= 3,
    dormidos: (c) => c.compras > 0 && ageMonths(c.ultima) >= 6,
    nuevos: (c) => (c.primera && ageMonths(c.primera) <= 1) || (c.compras === 0 && c.alta && ageMonths(c.alta) <= 1),
    sincompra: (c) => c.cuenta && c.compras === 0,
  };
  function filtered() {
    const q = norm(f.q).trim();
    return customers.filter((c) => {
      if (!PRESETS[preset](c)) return false;
      if (f.promo && !c.promos) return false;
      if (q && !norm([c.nombre, c.email, c.tel, c.dni, c.ciudad].join(" ")).includes(q) && !digits(c.tel).includes(digits(q) || "@@")) return false;
      if (f.bought) {
        const [t, v] = [f.bought.slice(0, f.bought.indexOf(":")), f.bought.slice(f.bought.indexOf(":") + 1)];
        if (!c.items.some((it) => (t === "cat" ? it.cat === v : it.name === v))) return false;
      }
      if (f.ago === "-1" && !(c.ultima && ageMonths(c.ultima) <= 1)) return false;
      if (f.ago && f.ago !== "-1" && !(c.ultima && ageMonths(c.ultima) >= +f.ago)) return false;
      return true;
    }).sort((a, b) => (b.ultima || b.alta || "").localeCompare(a.ultima || a.alta || ""));
  }

  /* ---------- WhatsApp ---------- */
  const msgTpl = () => $("#cMsg").value || DEFAULT_MSG;
  const productOf = (c) => (c.lastIphone || c.lastItem || {}).name || "compra";
  const firstName = (c) => (c.nombre || "").split(" ")[0] || "";
  const fill = (c) => msgTpl().replace(/\{nombre\}/g, firstName(c)).replace(/\{producto\}/g, productOf(c));
  function waNumber(tel) {
    let d = digits(tel);
    if (!d) return "";
    if (d.startsWith("54")) return d;
    if (d.startsWith("0")) d = d.slice(1);
    d = d.replace(/^(\d{2,4})15(\d{6,8})$/, "$1$2"); // saca el 15 de los celulares
    return "549" + d;
  }
  const waLink = (c) => `https://wa.me/${waNumber(c.tel)}?text=${encodeURIComponent(fill(c))}`;

  /* ---------- render ---------- */
  function render() {
    const list = filtered();
    const promos = list.filter((c) => c.promos).length;
    $("#cKpis").innerHTML = [
      ["Clientes", list.length.toLocaleString("es-AR"), `${customers.length} en total`],
      ["Aceptan promos", promos.toLocaleString("es-AR"), list.length ? `${Math.round((promos / list.length) * 100)}% de estos clientes` : ""],
      ["Compraron en total", money(list.reduce((a, c) => a + c.total, 0)), `${list.reduce((a, c) => a + c.compras, 0)} pedidos`],
    ].map(([k, v, sub]) => `<div class="kpi"><span class="kpi__k">${k}</span><strong class="kpi__v">${v}</strong><span class="kpi__s">${sub}</span></div>`).join("");
    $("#cRows").innerHTML = list.slice(0, shown).map((c) => {
      const i = customers.indexOf(c);
      return `<tr>
        <td><button class="adm-link" data-cust="${i}">${esc(c.nombre || "Sin nombre")}</button><small>${c.cuenta ? '<span class="adm-pill adm-pill--ok">cuenta web</span> ' : ""}${c.demo ? '<span class="adm-pill">ejemplo</span> ' : ""}${esc(c.ciudad || "")}${c.dni ? " · DNI " + esc(c.dni) : ""}</small></td>
        <td class="crm-contact">${c.email ? `<span>${esc(c.email)}</span>` : ""}${c.tel ? `<span>${esc(c.tel)}</span>` : ""}${c.promos ? '<span class="crm-ok" title="Acepta promos">✉ acepta promos</span>' : ""}</td>
        <td>${c.compras}</td>
        <td><b>${money(c.total)}</b></td>
        <td>${c.ultima ? `${fdate(c.ultima)}<small>${esc(ago(c.ultima))} · ${esc((c.lastItem || {}).name || "")}</small>` : `<small>Sin compras · se registró ${fdate(c.alta)}</small>`}</td>
        <td class="adm-actions">${c.tel ? `<a class="btn btn--ghost btn--sm" href="${esc(waLink(c))}" target="_blank" rel="noopener">WhatsApp</a>` : ""}${c.email ? `<a class="btn btn--text btn--sm" href="mailto:${esc(c.email)}?subject=${encodeURIComponent("One Club")}&body=${encodeURIComponent(fill(c))}">Mail</a>` : ""}</td>
      </tr>`;
    }).join("") || `<tr><td colspan="6" class="adm-empty">No hay clientes con estos filtros.</td></tr>`;
    $("#cMore").hidden = list.length <= shown;
    return list;
  }

  function openCustomer(c) {
    const box = $("#custBody");
    box.innerHTML = `<button class="modal__close" data-close aria-label="Cerrar">✕</button>
      <h2 id="custName">${esc(c.nombre || "Cliente")}</h2>
      <p class="adm-muted">${[c.email, c.tel, c.dni && "DNI " + c.dni, c.ciudad].filter(Boolean).map(esc).join(" · ")}</p>
      <p>${c.cuenta ? '<span class="adm-pill adm-pill--ok">Tiene cuenta web</span> ' : '<span class="adm-pill">Compró sin cuenta</span> '}${c.promos ? '<span class="adm-pill adm-pill--ok">Acepta promos</span>' : '<span class="adm-pill">No aceptó promos</span>'}</p>
      <div class="kpis kpis--3 adm-mt"><div class="kpi"><span class="kpi__k">Compras</span><strong class="kpi__v">${c.compras}</strong></div><div class="kpi"><span class="kpi__k">Total</span><strong class="kpi__v">${money(c.total)}</strong></div><div class="kpi"><span class="kpi__k">Cliente desde</span><strong class="kpi__v crm-small">${fdate(c.primera || c.alta)}</strong></div></div>
      <h3 class="adm-mt">Historial</h3>
      <div class="crm-hist">${c.orders.slice().reverse().map((o) => `<div><span>${fdate(o.fecha)}<small>${esc(o.id)} · ${esc(o.canal || "")}</small></span><span>${o.items.map((it) => `${it.qty}× ${esc(it.name)}${it.opts && it.opts.length ? ` <small>(${esc(it.opts.join(", "))})</small>` : ""}`).join("<br/>")}</span><b>${money(o.total)}</b></div>`).join("") || '<p class="adm-muted">Todavía no compró.</p>'}</div>
      ${c.tel ? `<a class="btn btn--primary btn--block adm-mt" href="${esc(waLink(c))}" target="_blank" rel="noopener">Escribirle por WhatsApp</a>` : ""}`;
    const m = $("#custModal"); m.hidden = false; document.body.classList.add("is-locked");
  }
  $("#custModal").addEventListener("click", (e) => { if (e.target.closest("[data-close]")) { $("#custModal").hidden = true; document.body.classList.remove("is-locked"); } });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !$("#custModal").hidden) { $("#custModal").hidden = true; document.body.classList.remove("is-locked"); } });

  /* ---------- eventos ---------- */
  $("#cPresets").addEventListener("click", (e) => {
    const b = e.target.closest("[data-preset]"); if (!b) return;
    preset = b.dataset.preset; shown = 40;
    $$("#cPresets .seg__btn").forEach((x) => x.classList.toggle("is-active", x === b));
    if (preset === "canje" && !ls.get("crm_msg", "")) $("#cMsg").value = DEFAULT_MSG;
    render();
  });
  $("#cSearch").addEventListener("input", (e) => { f.q = e.target.value; shown = 40; render(); });
  $("#cBought").addEventListener("change", (e) => { f.bought = e.target.value; render(); });
  $("#cAgo").addEventListener("change", (e) => { f.ago = e.target.value; render(); });
  $("#cPromo").addEventListener("change", (e) => { f.promo = e.target.checked; render(); });
  $("#cMore").addEventListener("click", () => { shown += 40; render(); });
  $("#cRows").addEventListener("click", (e) => { const b = e.target.closest("[data-cust]"); if (b) openCustomer(customers[+b.dataset.cust]); });
  $("#cMsg").value = ls.get("crm_msg", "") || DEFAULT_MSG;
  $("#cMsg").addEventListener("input", (e) => { ls.set("crm_msg", e.target.value); render(); });

  $("#cCopy").addEventListener("click", async () => {
    const list = filtered().filter((c) => c.promos && c.email);
    if (!list.length) { toast("Ninguno de estos clientes aceptó promos por mail", "!"); return; }
    const txt = list.map((c) => c.email).join(", ");
    try { await navigator.clipboard.writeText(txt); toast(`${list.length} mails copiados (solo los que aceptan promos)`); }
    catch { prompt("Copiá los mails:", txt); }
  });

  $("#cXlsx").addEventListener("click", async () => {
    const btn = $("#cXlsx"); btn.disabled = true;
    try {
      if (!window.XLSX) await new Promise((res, rej) => { const s = document.createElement("script"); s.src = "js/vendor/xlsx.full.min.js"; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
      const list = filtered();
      const ws = XLSX.utils.aoa_to_sheet([["Nombre", "Email", "Teléfono", "WhatsApp", "DNI", "Ciudad", "Cuenta web", "Acepta promos", "Compras", "Total (USD)", "Primera compra", "Última compra", "Último iPhone", "Productos comprados"],
        ...list.map((c) => [c.nombre, c.email, c.tel, c.tel ? waNumber(c.tel) : "", c.dni, c.ciudad, c.cuenta ? "Sí" : "No", c.promos ? "Sí" : "No", c.compras, Math.round(c.total), c.primera, c.ultima, c.lastIphone ? `${c.lastIphone.name} (${c.lastIphone.fecha})` : "", [...new Set(c.items.map((it) => it.name))].join(", ")])]);
      ws["!cols"] = [24, 30, 16, 16, 12, 16, 10, 12, 9, 11, 13, 13, 30, 60].map((wch) => ({ wch }));
      const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, "Clientes");
      XLSX.writeFile(wb, `clientes-oneclub-${new Date().toISOString().slice(0, 10)}.xlsx`);
      toast(`Excel con ${list.length} clientes descargado`);
    } catch { toast("No se pudo generar el Excel", "!"); }
    btn.disabled = false;
  });

  async function refresh() {
    try { profiles = await DB.customers.list(); } catch (e) { profiles = []; toast("No se pudieron leer los clientes: " + e.message, "!"); }
    build(); render();
  }
  window.addEventListener("adm:sales", refresh);
  if (window.ADM.sales) refresh();
});
