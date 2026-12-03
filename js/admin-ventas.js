/* One Club · ventas y reportes del panel
 * Los pedidos vienen de la base de datos (o del navegador en modo demo, ver js/backend.js).
 * Los de la web entran solos; los de WhatsApp, Instagram o en persona se cargan a mano o pegando el mensaje. */
window.addEventListener("adm:ready", async () => {
  "use strict";
  const { ls, esc, toast, CATS } = window.ADM;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const products = () => window.ADM.data().products;
  const MES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
  const MES_L = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
  const money = (n) => "USD " + Math.round(n).toLocaleString("es-AR");
  const ym = (d) => d.slice(0, 7);
  const ymLabel = (k, long) => { const [y, m] = k.split("-"); return `${(long ? MES_L : MES)[+m - 1]} ${long ? y : y.slice(2)}`; };
  const addMonths = (k, n) => { const [y, m] = k.split("-").map(Number); const d = new Date(y, m - 1 + n, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; };
  const today = () => new Date().toISOString().slice(0, 10);
  const thisMonth = () => today().slice(0, 7);
  // Fechas locales AAAA-MM-DD y agrupación por día, semana (lunes a domingo) o mes.
  const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const parse = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d || 1); };
  const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };
  const daysBetween = (a, b) => Math.round((parse(b) - parse(a)) / 864e5);
  const weekStart = (s) => { const d = parse(s); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return iso(d); };
  const DIAS = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];
  const keyOf = (fecha, g = f.group) => (g === "day" ? fecha : g === "week" ? weekStart(fecha) : ym(fecha));
  const lbl = (k, long, g = f.group) => {
    if (g === "month") return ymLabel(k, long);
    const d = parse(k), dm = `${d.getDate()} ${MES[d.getMonth()]}`;
    if (g === "day") return long ? `${DIAS[d.getDay()]} ${d.getDate()} de ${MES_L[d.getMonth()]} ${d.getFullYear()}` : dm;
    const e = parse(addDays(k, 6));
    return long ? `semana del ${dm} al ${e.getDate()} ${MES[e.getMonth()]}` : dm;
  };
  const unitName = () => ({ day: "día", week: "semana", month: "mes" }[f.group]);
  function bucketsBetween(a, b) {
    const out = []; let k = keyOf(a);
    const end = keyOf(b);
    while (k <= end && out.length < 400) {
      out.push(k);
      k = f.group === "day" ? addDays(k, 1) : f.group === "week" ? addDays(k, 7) : addMonths(k, 1);
    }
    return out;
  }

  /* ---------- datos ---------- */
  const DB = window.ADM.DB;
  DB.setProducts(products());
  let sales = [];
  const ESTADOS = ["pendiente", "confirmado", "enviado", "entregado", "cancelado"];
  async function reload(quiet) {
    try { sales = await DB.orders.list(); } catch (e) { if (!quiet) toast("No se pudieron leer las ventas: " + e.message, "!"); return false; }
    window.ADM.sales = () => sales;
    window.dispatchEvent(new Event("adm:sales"));
    renderPending();
    return true;
  }

  /* ---------- pedidos nuevos: lista para confirmar, contador y aviso con sonido ---------- */
  const waNum = (tel) => { let d = String(tel || "").replace(/\D/g, ""); if (!d) return ""; if (d.startsWith("54")) return d; if (d.startsWith("0")) d = d.slice(1); d = d.replace(/^(\d{2,4})15(\d{6,8})$/, "$1$2"); return "549" + d; };
  const hhmm = (s) => (s.creado ? new Date(s.creado).toLocaleString("es-AR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : s.fecha.split("-").reverse().join("/"));
  const pendingList = () => sales.filter((s) => s.estado === "pendiente" && !s.demo).sort((a, b) => String(b.creado || b.fecha).localeCompare(String(a.creado || a.fecha)));
  function renderPending() {
    const list = pendingList(), n = list.length;
    $("#vBadge").hidden = !n; $("#vBadge").textContent = n;
    $("#vPend").hidden = !n; $("#vPendN").textContent = n;
    document.title = (n ? `(${n}) ` : "") + "Panel del vendedor · One Club";
    $("#vPendList").innerHTML = list.slice(0, 20).map((s) => {
      const first = (s.cliente || "").trim().split(" ")[0];
      const wa = s.tel ? `https://wa.me/${waNum(s.tel)}?text=${encodeURIComponent(`¡Hola ${first}! Te escribimos de One Club por tu pedido ${s.id}. `)}` : "";
      return `<article class="adm-pend__item">
        <div><b>${esc(s.id)}</b> <span class="adm-muted">${esc(hhmm(s))}</span><br>${esc(s.cliente || "—")}${s.tel ? ` · ${esc(s.tel)}` : ""}${s.email ? ` · ${esc(s.email)}` : ""}${s.notas ? `<small class="adm-note">📝 ${esc(s.notas)}</small>` : ""}</div>
        <div class="adm-pend__items">${s.items.map((it) => `${it.qty}× ${esc(it.name)}${(it.opts || []).length ? ` <span class="adm-muted">(${esc(it.opts.join(", "))})</span>` : ""}`).join("<br>")}</div>
        <div><b>${money(s.total)}</b><br><span class="adm-muted">${esc(s.entrega)}${s.direccion ? " · " + esc(s.direccion) : ""}${s.provincia ? ", " + esc(s.provincia) : ""} · ${esc(s.pago)}</span></div>
        <div class="adm-row adm-row--nowrap">${wa ? `<a class="btn btn--ghost btn--sm" href="${esc(wa)}" target="_blank" rel="noopener">WhatsApp</a>` : ""}<button class="btn btn--primary btn--sm" data-pend="${esc(s.id)}" data-to="confirmado">Confirmar</button><button class="btn btn--text btn--sm" data-pend="${esc(s.id)}" data-to="cancelado">Cancelar</button></div>
      </article>`;
    }).join("");
  }
  $("#vPendList").addEventListener("click", async (e) => {
    const b = e.target.closest("[data-pend]"); if (!b) return;
    if (b.dataset.to === "cancelado") { askCancel(b.dataset.pend); return; }
    b.disabled = true;
    try { await DB.orders.update(b.dataset.pend, { estado: b.dataset.to }); const s = sales.find((x) => x.id === b.dataset.pend); if (s) s.estado = b.dataset.to; renderPending(); render(); window.dispatchEvent(new Event("adm:sales")); toast(b.dataset.to === "confirmado" ? `Pedido ${b.dataset.pend} confirmado` : `Pedido ${b.dataset.pend} cancelado`); }
    catch (err) { toast(err.message, "!"); b.disabled = false; }
  });
  let audio = null;
  const ding = () => {
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      [[880, 0], [1320, 0.16]].forEach(([fq, t]) => { const o = audio.createOscillator(), g = audio.createGain(); o.frequency.value = fq; o.type = "sine"; g.gain.setValueAtTime(0.0001, audio.currentTime + t); g.gain.exponentialRampToValueAtTime(0.25, audio.currentTime + t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + t + 0.35); o.connect(g).connect(audio.destination); o.start(audio.currentTime + t); o.stop(audio.currentTime + t + 0.4); });
    } catch { /* sin sonido */ }
  };
  document.addEventListener("pointerdown", () => { try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); audio.resume(); } catch { /* */ } }, { once: true });
  let known = null;
  async function checkNew() {
    if (!(await reload(true))) return;
    const ids = pendingList().map((s) => s.id);
    if (known) {
      const fresh = pendingList().filter((s) => !known.has(s.id));
      if (fresh.length) {
        ding();
        toast(fresh.length === 1 ? `Pedido nuevo ${fresh[0].id} de ${fresh[0].cliente || "un cliente"} · ${money(fresh[0].total)}` : `${fresh.length} pedidos nuevos`, "🛍");
        render();
      }
    }
    known = new Set([...(known || []), ...ids]);
  }
  await checkNew();
  setInterval(() => { if (!document.hidden || DB.mode === "supabase") checkNew(); }, 30000);
  window.addEventListener("storage", (e) => { if (e.key === "oc_sales3") checkNew(); });
  if (DB.mode === "supabase") $("#vHint").textContent = "Los pedidos de la web entran solos. Los de WhatsApp, Instagram o en persona cargalos con los botones de arriba.";

  /* ---------- filtros ---------- */
  const f = { from: addMonths(thisMonth(), -11) + "-01", to: today(), cat: "", prod: "", pay: "", group: "month" };
  function setGroup(g) { f.group = g; $$("#vGroup .seg__btn").forEach((b) => b.classList.toggle("is-active", b.dataset.group === g)); }
  // Al cambiar el período se elige sola la agrupación más cómoda (se puede cambiar a mano).
  const autoGroup = () => { const n = daysBetween(f.from, f.to); setGroup(n <= 31 ? "day" : n <= 120 ? "week" : "month"); };
  function setPreset(p) {
    const t = today(), now = thisMonth();
    if (p === "today") { f.from = t; f.to = t; }
    if (p === "7d") { f.from = addDays(t, -6); f.to = t; }
    if (p === "30d") { f.from = addDays(t, -29); f.to = t; }
    if (p === "3") { f.from = addMonths(now, -2) + "-01"; f.to = t; }
    if (p === "12") { f.from = addMonths(now, -11) + "-01"; f.to = t; }
    if (p === "year") { f.from = now.slice(0, 4) + "-01-01"; f.to = t; }
    if (p === "all") { const ks = sales.filter((s) => s.estado !== "borrado").map((s) => s.fecha).sort(); f.from = ks[0] || t; f.to = t; }
    $("#vFrom").value = f.from; $("#vTo").value = f.to;
    $$("#vPresets .seg__btn").forEach((b) => b.classList.toggle("is-active", b.dataset.preset === p));
    autoGroup(); render();
  }
  $("#vGroup").addEventListener("click", (e) => { const b = e.target.closest("[data-group]"); if (!b) return; if (b.dataset.group === "day" && daysBetween(f.from, f.to) > 400) { toast("Para ver por día elegí un período de hasta un año", "!"); return; } setGroup(b.dataset.group); render(); });
  $("#vPresets").addEventListener("click", (e) => { const b = e.target.closest("[data-preset]"); if (b) setPreset(b.dataset.preset); });
  const onRange = () => { if (f.from > f.to) [f.from, f.to] = [f.to, f.from]; $("#vFrom").value = f.from; $("#vTo").value = f.to; $$("#vPresets .seg__btn").forEach((b) => b.classList.remove("is-active")); autoGroup(); render(); };
  $("#vFrom").addEventListener("change", (e) => { f.from = e.target.value || f.from; onRange(); });
  $("#vTo").addEventListener("change", (e) => { f.to = e.target.value || f.to; onRange(); });
  $("#vCat").addEventListener("change", (e) => { f.cat = e.target.value; f.prod = ""; fillProd(); render(); });
  $("#vProd").addEventListener("change", (e) => { f.prod = e.target.value; render(); });
  $("#vPay").addEventListener("change", (e) => { f.pay = e.target.value; render(); });
  function fillProd() {
    const list = products().filter((p) => !f.cat || p.cat === f.cat).sort((a, b) => a.name.localeCompare(b.name));
    $("#vProd").innerHTML = `<option value="">Todos</option>` + list.map((p) => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join("");
    $("#vProd").value = f.prod;
  }

  // Devuelve las líneas (producto vendido) que cumplen el filtro, con su venta.
  function lines(from = f.from, to = f.to) {
    const out = [];
    sales.forEach((s) => {
      if (s.fecha < from || s.fecha > to || s.estado === "cancelado" || s.estado === "borrado" || (f.pay && s.pago !== f.pay)) return;
      const k = keyOf(s.fecha);
      s.items.forEach((it) => { if ((!f.cat || it.cat === f.cat) && (!f.prod || it.id === f.prod)) out.push({ s, it, k, amount: it.price * it.qty }); });
    });
    return out;
  }
  function monthsBetween(a, b) { const out = []; let k = a; while (k <= b && out.length < 120) { out.push(k); k = addMonths(k, 1); } return out; }

  /* ---------- render ---------- */
  let shown = 25;
  function summarize(ls_) {
    const orders = new Set(ls_.map((l) => l.s.id));
    const rev = ls_.reduce((a, l) => a + l.amount, 0), units = ls_.reduce((a, l) => a + l.it.qty, 0);
    return { rev, units, orders: orders.size, ticket: orders.size ? rev / orders.size : 0 };
  }
  function delta(cur, prev) {
    if (!prev) return `<span class="kpi__d">sin datos del período anterior</span>`;
    const d = ((cur - prev) / prev) * 100, up = d >= 0;
    return `<span class="kpi__d ${up ? "is-up" : "is-down"}">${up ? "▲" : "▼"} ${Math.abs(d).toFixed(0)}% vs. período anterior</span>`;
  }

  function render() {
    const L = lines();
    const months = bucketsBetween(f.from, f.to);
    const span = daysBetween(f.from, f.to) + 1;
    const prevL = lines(addDays(f.from, -span), addDays(f.from, -1));
    const S = summarize(L), P = summarize(prevL);
    $("#vDemo").hidden = !sales.some((s) => s.demo);
    $("#vSub").textContent = `${periodName()}${f.cat ? " · " + CATS[f.cat] : ""}${f.prod ? " · " + (products().find((p) => p.id === f.prod) || {}).name : ""}${f.pay ? " · " + f.pay : ""}`;

    $("#vKpis").innerHTML = [
      ["Facturación", money(S.rev), `≈ ${window.ADM.ars(S.rev)}`, delta(S.rev, P.rev)],
      ["Pedidos", S.orders.toLocaleString("es-AR"), "", delta(S.orders, P.orders)],
      ["Unidades vendidas", S.units.toLocaleString("es-AR"), "", delta(S.units, P.units)],
      ["Ticket promedio", money(S.ticket), "por pedido", delta(S.ticket, P.ticket)],
    ].map(([k, v, sub, d]) => `<div class="kpi"><span class="kpi__k">${k}</span><strong class="kpi__v">${v}</strong>${sub ? `<span class="kpi__s">${sub}</span>` : ""}${d}</div>`).join("");

    // mes a mes
    const byM = Object.fromEntries(months.map((m) => [m, { rev: 0, orders: new Set(), units: 0 }]));
    L.forEach((l) => { const b = byM[l.k]; if (b) { b.rev += l.amount; b.orders.add(l.s.id); b.units += l.it.qty; } });
    const max = Math.max(1, ...months.map((m) => byM[m].rev));
    const best = months.reduce((a, m) => (byM[m].rev > (byM[a] ? byM[a].rev : -1) ? m : a), months[0]);
    $("#vChartTitle").textContent = L.length ? `Facturación por ${unitName()} · mejor ${unitName()}: ${lbl(best, true)} (${money(byM[best].rev)})` : `Facturación por ${unitName()}`;
    const ticks = niceTicks(max);
    $("#vChart").innerHTML = `<div class="mchart__grid">${ticks.map((t) => `<div style="bottom:${(t / ticks[ticks.length - 1]) * 100}%"><span>${t >= 1000 ? Math.round(t / 1000) + " mil" : t}</span></div>`).join("")}</div>
      <div class="mchart__bars" style="--n:${months.length}">${months.map((m) => {
        const b = byM[m], h = (b.rev / ticks[ticks.length - 1]) * 100;
        const now = m === keyOf(today()), every = Math.ceil(months.length / 16);
        return `<div class="mchart__col ${m === best ? "is-best" : ""} ${now ? "is-now" : ""}" tabindex="0" data-tip="${esc(lbl(m, true))}|${money(b.rev)}|${b.orders.size} pedidos · ${b.units} unidades${now ? ` · ${unitName()} en curso` : ""}">
          <i style="height:${h}%"></i><span>${(months.indexOf(m) % every === 0) ? lbl(m) : ""}</span></div>`;
      }).join("")}</div><div class="mchart__tip" id="vTip" hidden></div>`;

    // top productos
    const byP = {};
    L.forEach((l) => { const o = (byP[l.it.id] = byP[l.it.id] || { name: l.it.name, rev: 0, units: 0 }); o.rev += l.amount; o.units += l.it.qty; });
    const top = Object.values(byP).sort((a, b) => b.rev - a.rev).slice(0, 8);
    const tmax = Math.max(1, ...top.map((t) => t.rev));
    $("#vTop").innerHTML = top.length ? top.map((t, i) => `<div class="hbar"><span class="hbar__name">${i + 1}. ${esc(t.name)}</span><span class="hbar__track"><i style="width:${(t.rev / tmax) * 100}%"></i></span><span class="hbar__val">${money(t.rev)}<small>${t.units} u.</small></span></div>`).join("") : `<p class="adm-muted">Sin ventas en este período.</p>`;

    const share = (key) => {
      const g = {};
      L.forEach((l) => { const k = key(l); g[k] = (g[k] || 0) + l.amount; });
      const tot = Object.values(g).reduce((a, b) => a + b, 0) || 1;
      return Object.entries(g).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<div class="hbar"><span class="hbar__name">${esc(k)}</span><span class="hbar__track"><i style="width:${(v / tot) * 100}%"></i></span><span class="hbar__val">${Math.round((v / tot) * 100)}%<small>${money(v)}</small></span></div>`).join("") || `<p class="adm-muted">Sin datos.</p>`;
    };
    $("#vCats").innerHTML = share((l) => CATS[l.it.cat] || l.it.cat);
    $("#vPays").innerHTML = share((l) => l.s.pago);

    // detalle
    const orders = [...new Map(L.map((l) => [l.s.id, l.s])).values()].sort((a, b) => b.fecha.localeCompare(a.fecha));
    const nc = cancIn().length;
    $("#vCount").textContent = `${orders.length} pedidos${nc ? ` · ${nc} cancelado${nc === 1 ? "" : "s"}` : ""}`;
    $("#vRows").innerHTML = orders.slice(0, shown).map((s) => `<tr>
      <td>${esc(s.fecha.split("-").reverse().join("/"))}</td><td>${esc(s.id)}${s.demo ? ' <small class="adm-pill">ejemplo</small>' : ""}</td><td>${esc(s.cliente || "—")}${s.notas ? `<small class="adm-note" title="${esc(s.notas)}">📝 ${esc(s.notas)}</small>` : ""}</td>
      <td>${s.items.map((it) => `${it.qty}× ${esc(it.name)}`).join("<br/>")}</td><td>${esc(s.pago)}</td><td><b>${money(s.total)}</b></td>
      <td><select class="adm-input adm-state adm-state--${esc(s.estado || "entregado")}" data-state="${esc(s.id)}" aria-label="Estado">${ESTADOS.map((e) => `<option value="${e}" ${e === (s.estado || "entregado") ? "selected" : ""}>${e[0].toUpperCase() + e.slice(1)}</option>`).join("")}</select></td>
      <td><button class="btn btn--text btn--sm adm-del" data-del="${esc(s.id)}" title="Mandar a la papelera (si había descontado stock, lo devuelve)">Borrar</button></td></tr>`).join("") || `<tr><td colspan="8" class="adm-empty">No hay ventas con estos filtros.</td></tr>`;
    $("#vMore").hidden = orders.length <= shown;
    return { L, S, months, byM, top, orders };
  }
  function niceTicks(max) {
    const rough = max / 4, mag = Math.pow(10, Math.floor(Math.log10(rough)));
    const n = rough / mag, step = (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * mag;
    const top = Math.ceil(max / step);
    return Array.from({ length: top + 1 }, (_, i) => i * step);
  }
  $("#vMore").addEventListener("click", () => { shown += 25; render(); });
  $("#vRows").addEventListener("click", (e) => {
    const b = e.target.closest("[data-del]"); if (!b) return;
    askCancel(b.dataset.del, "borrar");
  });
  $("#vRows").addEventListener("change", async (e) => {
    const sel = e.target.closest("[data-state]"); if (!sel) return;
    if (sel.value === "cancelado") { const prev = (sales.find((x) => x.id === sel.dataset.state) || {}).estado; sel.value = prev; askCancel(sel.dataset.state); return; }
    try { await DB.orders.update(sel.dataset.state, { estado: sel.value }); const s = sales.find((x) => x.id === sel.dataset.state); if (s) s.estado = sel.value; render(); window.dispatchEvent(new Event("adm:sales")); toast("Estado actualizado"); }
    catch (err) { toast(err.message, "!"); }
  });
  $("#vClearDemo").addEventListener("click", async () => { await DB.orders.clearDemo(); await reload(); render(); toast("Ejemplos borrados. Ahora ves solo tus ventas."); });

  /* ---------- cancelar con motivo, y lista de cancelados para reactivar ---------- */
  let cxId = null, cxMode = "cancelar", cancShown = 15;
  function askCancel(id, mode = "cancelar") {
    const s = sales.find((x) => x.id === id); if (!s) return;
    cxId = id; cxMode = mode;
    const del = mode === "borrar";
    $("#cancelTitle").textContent = del ? `Borrar venta ${id}` : `Cancelar pedido ${id}`;
    $("#cancelInfo").textContent = `${s.cliente || "Cliente"} · ${money(s.total)}. ${["confirmado", "enviado", "entregado"].includes(s.estado) ? "Las unidades vuelven al stock." : s.estado === "pendiente" ? "Se libera la reserva de unidades." : ""} ${del ? "Va a la Papelera: deja de contar en reportes y exportaciones, y la podés recuperar de ahí." : "Sigue apareciendo en los reportes como cancelado y lo podés reactivar desde \"Pedidos cancelados\"."}`;
    $("#cxOk").textContent = del ? "Mandar a la papelera" : "Cancelar pedido";
    $("#cxMotivo").value = "";
    open($("#cancelModal")); setTimeout(() => $("#cxMotivo").focus(), 50);
  }
  $("#cxOk").addEventListener("click", async () => {
    const id = cxId, btn = $("#cxOk"); if (!id) return;
    btn.disabled = true;
    try {
      const motivo = $("#cxMotivo").value.trim();
      if (cxMode === "borrar") await DB.orders.remove(id, motivo);
      else await DB.orders.update(id, { estado: "cancelado", motivo });
      await reload(true); close($("#cancelModal")); render(); toast(cxMode === "borrar" ? `Venta ${id} enviada a la papelera` : `Pedido ${id} cancelado`);
    } catch (err) { toast(err.message, "!"); }
    btn.disabled = false;
  });
  const cancelled = () => sales.filter((s) => s.estado === "cancelado" && !s.demo).sort((a, b) => String(b.creado || b.fecha).localeCompare(String(a.creado || a.fecha)));
  const EST_LABEL = { pendiente: "Pendiente", confirmado: "Confirmado", enviado: "Enviado", entregado: "Entregado" };
  function renderCancelled() {
    const list = cancelled();
    $("#vCancCard").hidden = !list.length;
    $("#vCancCount").textContent = `${list.length} en total`;
    $("#vCancRows").innerHTML = list.slice(0, cancShown).map((s) => `<tr>
      <td>${esc(s.fecha.split("-").reverse().join("/"))}</td><td>${esc(s.id)}</td><td>${esc(s.cliente || "—")}${s.notas ? `<small class="adm-note" title="${esc(s.notas)}">📝 ${esc(s.notas)}</small>` : ""}</td>
      <td>${s.items.map((it) => `${it.qty}× ${esc(it.name)}${(it.opts || []).length ? ` <span class="adm-muted">(${esc(it.opts.join(", "))})</span>` : ""}`).join("<br/>")}</td>
      <td>${money(s.total)}</td><td>${s.motivo ? esc(s.motivo) : '<span class="adm-muted">—</span>'}</td>
      <td><button class="btn btn--ghost btn--sm" data-react="${esc(s.id)}">Reactivar${s.estadoPrevio && EST_LABEL[s.estadoPrevio] ? ` como ${EST_LABEL[s.estadoPrevio].toLowerCase()}` : ""}</button></td></tr>`).join("");
    $("#vCancMore").hidden = list.length <= cancShown;
  }
  $("#vCancMore").addEventListener("click", () => { cancShown += 25; renderCancelled(); });
  async function restore(b, s, to, done) {
    // Antes de reactivar, revisar que alcance el stock (lo reservado o descontado por otros pedidos ya no está disponible).
    if (b.dataset.force !== "1" && to !== "cancelado") {
      let avail = {};
      try { avail = await DB.inventory.available(); } catch { avail = {}; }
      const short = s.items.filter((it) => { const m = avail[it.id]; if (!m || !Object.keys(m).length) return false; return (m[(it.opts || []).join("|")] || 0) < (+it.qty || 1); });
      if (short.length) {
        b.dataset.force = "1"; b.textContent = "No alcanza el stock · Reactivar igual"; b.classList.add("adm-warn");
        toast(`No hay unidades suficientes de ${short.map((it) => it.name + ((it.opts || []).length ? " (" + it.opts.join(", ") + ")" : "")).join(", ")}. Cargá stock o tocá de nuevo para reactivarlo igual.`, "!");
        return;
      }
    }
    b.disabled = true;
    try { await DB.orders.update(s.id, { estado: to }); await reload(true); render(); toast(done); }
    catch (err) { toast(err.message, "!"); b.disabled = false; }
  }
  $("#vCancRows").addEventListener("click", (e) => {
    const b = e.target.closest("[data-react]"); if (!b) return;
    const s = sales.find((x) => x.id === b.dataset.react); if (!s) return;
    const to = EST_LABEL[s.estadoPrevio] ? s.estadoPrevio : "pendiente";
    restore(b, s, to, `Pedido ${s.id} reactivado como ${EST_LABEL[to].toLowerCase()}`);
  });
  /* papelera */
  const trashed = () => sales.filter((s) => s.estado === "borrado" && !s.demo).sort((a, b) => String(b.creado || b.fecha).localeCompare(String(a.creado || a.fecha)));
  function renderTrash() {
    const list = trashed();
    $("#vTrash").hidden = !list.length;
    $("#vTrashCount").textContent = `${list.length} venta${list.length === 1 ? "" : "s"} borrada${list.length === 1 ? "" : "s"}`;
    $("#vTrashRows").innerHTML = list.slice(0, 100).map((s) => `<tr>
      <td>${esc(s.fecha.split("-").reverse().join("/"))}</td><td>${esc(s.id)}</td><td>${esc(s.cliente || "—")}${s.notas ? `<small class="adm-note" title="${esc(s.notas)}">📝 ${esc(s.notas)}</small>` : ""}</td>
      <td>${s.items.map((it) => `${it.qty}× ${esc(it.name)}${(it.opts || []).length ? ` <span class="adm-muted">(${esc(it.opts.join(", "))})</span>` : ""}`).join("<br/>")}</td>
      <td>${money(s.total)}</td><td>${s.motivoBorrado ? esc(s.motivoBorrado) : '<span class="adm-muted">—</span>'}</td>
      <td><button class="btn btn--ghost btn--sm" data-untrash="${esc(s.id)}">Recuperar${s.estadoPrevio && (EST_LABEL[s.estadoPrevio] || s.estadoPrevio === "cancelado") ? ` como ${s.estadoPrevio === "cancelado" ? "cancelado" : EST_LABEL[s.estadoPrevio].toLowerCase()}` : ""}</button></td></tr>`).join("");
  }
  $("#vTrashRows").addEventListener("click", (e) => {
    const b = e.target.closest("[data-untrash]"); if (!b) return;
    const s = sales.find((x) => x.id === b.dataset.untrash); if (!s) return;
    const to = EST_LABEL[s.estadoPrevio] || s.estadoPrevio === "cancelado" ? s.estadoPrevio : "confirmado";
    restore(b, s, to, `Venta ${s.id} recuperada`);
  });
  window.addEventListener("adm:sales", renderTrash);
  renderTrash();
  window.addEventListener("adm:sales", renderCancelled);
  renderCancelled();

  // tooltip del gráfico
  const chart = $("#vChart");
  const showTip = (col) => {
    const tip = $("#vTip"); if (!col) { tip.hidden = true; return; }
    const [a, b, c] = col.dataset.tip.split("|");
    tip.innerHTML = `<b>${esc(a)}</b><strong>${esc(b)}</strong><span>${esc(c)}</span>`; tip.hidden = false;
    const r = col.getBoundingClientRect(), cr = chart.getBoundingClientRect();
    tip.style.left = Math.min(cr.width - 180, Math.max(0, r.left - cr.left + r.width / 2 - 90)) + "px";
  };
  chart.addEventListener("pointerover", (e) => showTip(e.target.closest(".mchart__col")));
  chart.addEventListener("pointerleave", () => showTip(null));
  chart.addEventListener("focusin", (e) => showTip(e.target.closest(".mchart__col")));
  chart.addEventListener("focusout", () => showTip(null));

  /* ---------- modales ---------- */
  const open = (m) => { m.hidden = false; document.body.classList.add("is-locked"); };
  const close = (m) => { m.hidden = true; document.body.classList.remove("is-locked"); };
  $$("#saleModal, #pasteModal, #cancelModal").forEach((m) => m.addEventListener("click", (e) => { if (e.target.closest("[data-close]")) close(m); }));
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") $$("#saleModal, #pasteModal, #cancelModal").forEach((m) => !m.hidden && close(m)); });

  let draft = null;
  function openSale(pre) {
    draft = pre || { fecha: today(), id: "", cliente: "", tel: "", email: "", canal: "whatsapp", items: [{ id: products()[0].id, opts: baseOpts(products()[0]), qty: 1, price: unitPrice(products()[0], baseOpts(products()[0])) }], pago: "Transferencia", entrega: "Retiro en Córdoba", estado: "entregado" };
    $("#sDate").value = draft.fecha; $("#sCode").value = draft.id || ""; $("#sClient").value = draft.cliente || ""; $("#sTel").value = draft.tel || ""; $("#sEmail").value = draft.email || ""; $("#sCanal").value = draft.canal || "whatsapp"; $("#sPromos").checked = !!draft.promos;
    $("#sPay").value = draft.pago; $("#sShip").value = draft.entrega; $("#sEstado").value = draft.estado || "entregado"; $("#sNotas").value = draft.notas || "";
    renderItems(); open($("#saleModal"));
  }
  const prodOptions = (sel) => products().slice().sort((a, b) => a.name.localeCompare(b.name)).map((p) => `<option value="${esc(p.id)}" ${p.id === sel ? "selected" : ""}>${esc(p.name)}</option>`).join("");
  // Si el producto tiene opciones, se eligen de una lista: así la venta descuenta el stock de esa variante exacta.
  const baseOpts = (p) => (p && p.options || []).filter((o) => o.values.length).map((o) => o.values[0].label);
  const unitPrice = (p, opts) => (p ? +p.price + (p.options || []).reduce((s, o, oi) => s + (+((o.values.find((v) => v.label === opts[oi]) || {}).delta) || 0), 0) : 0);
  function optSelects(it, i) {
    const p = products().find((x) => x.id === it.id);
    const opts = (p && p.options || []).filter((o) => o.values.length);
    if (!opts.length) return `<span class="adm-muted adm-sale__novar">Sin variantes</span>`;
    return `<span class="adm-sale__vars">${opts.map((o, oi) => `<select class="adm-input" data-iv="${i}:${oi}" aria-label="${esc(o.name)}">${o.values.map((v) => `<option ${v.label === (it.opts || [])[oi] ? "selected" : ""}>${esc(v.label)}</option>`).join("")}</select>`).join("")}</span>`;
  }
  function renderItems() {
    $("#sItems").innerHTML = draft.items.map((it, i) => `<div class="adm-opt__row adm-sale__item">
      <select class="adm-input" data-ip="${i}" aria-label="Producto">${prodOptions(it.id)}</select>
      ${optSelects(it, i)}
      <input class="adm-input adm-sale__qty" type="number" min="1" data-iq="${i}" value="${it.qty}" aria-label="Cantidad" />
      <label class="adm-delta">USD <input class="adm-input" type="number" step="0.01" min="0" data-ipr="${i}" value="${it.price}" aria-label="Precio unitario" /></label>
      ${draft.items.length > 1 ? `<button type="button" class="adm-x" data-idel="${i}" aria-label="Quitar">✕</button>` : ""}
    </div>`).join("");
    $("#sTotal").textContent = money(draft.items.reduce((s, it) => s + it.price * it.qty, 0));
  }
  $("#sItems").addEventListener("input", (e) => {
    const t = e.target;
    if (t.dataset.ip != null) { const p = products().find((x) => x.id === t.value); const opts = baseOpts(p); Object.assign(draft.items[+t.dataset.ip], { id: p.id, opts, price: unitPrice(p, opts) }); renderItems(); return; }
    if (t.dataset.iv != null) { const [i, oi] = t.dataset.iv.split(":").map(Number); const it = draft.items[i], p = products().find((x) => x.id === it.id); it.opts = (it.opts && it.opts.length ? it.opts : baseOpts(p)).slice(); it.opts[oi] = t.value; it.price = unitPrice(p, it.opts); renderItems(); return; }
    if (t.dataset.iq != null) draft.items[+t.dataset.iq].qty = Math.max(1, +t.value || 1);
    if (t.dataset.ipr != null) draft.items[+t.dataset.ipr].price = +t.value || 0;
    $("#sTotal").textContent = money(draft.items.reduce((s, it) => s + it.price * it.qty, 0));
  });
  $("#sItems").addEventListener("click", (e) => { const b = e.target.closest("[data-idel]"); if (b) { draft.items.splice(+b.dataset.idel, 1); renderItems(); } });
  $("#sAddItem").addEventListener("click", () => { const p = products()[0]; draft.items.push({ id: p.id, opts: baseOpts(p), qty: 1, price: unitPrice(p, baseOpts(p)) }); renderItems(); });
  $("#saleForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const items = draft.items.map((it) => { const p = products().find((x) => x.id === it.id) || {}; return { id: it.id, name: p.name || it.name, cat: p.cat || "accesorios", opts: it.opts || [], qty: it.qty, price: it.price }; });
    const code = $("#sCode").value.trim() || "OC-" + Date.now().toString(36).slice(-5).toUpperCase();
    if (sales.some((s) => s.id === code)) { toast("Ya hay una venta con ese código", "!"); return; }
    const sale = { id: code, fecha: $("#sDate").value || today(), cliente: $("#sClient").value.trim(), tel: $("#sTel").value.trim(), email: $("#sEmail").value.trim().toLowerCase(), promos: $("#sPromos").checked,
      canal: $("#sCanal").value, estado: $("#sEstado").value, notas: $("#sNotas").value.trim(), items, total: items.reduce((s, it) => s + it.price * it.qty, 0), pago: $("#sPay").value, entrega: $("#sShip").value };
    const btn = $('#saleForm [type="submit"]'); btn.disabled = true;
    try { await DB.orders.add(sale); await reload(); close($("#saleModal")); render(); toast("Venta registrada"); }
    catch (err) { toast(err.message, "!"); }
    btn.disabled = false;
  });
  $("#vNew").addEventListener("click", () => openSale());

  /* pegar pedido de WhatsApp */
  $("#vPaste").addEventListener("click", () => { $("#pasteText").value = ""; $("#pasteMsg").textContent = ""; open($("#pasteModal")); setTimeout(() => $("#pasteText").focus(), 50); });
  const num = (s) => +String(s).replace(/\./g, "").replace(",", ".");
  $("#pasteGo").addEventListener("click", () => {
    const txt = $("#pasteText").value;
    const items = [];
    txt.split("\n").forEach((line) => {
      const m = line.match(/^\s*[•\-*]\s*(\d+)\s*[×x]\s*(.+?)(?:\s*\((.*)\))?\s*[—–-]\s*USD\s*([\d.,]+)/);
      if (!m) return;
      const qty = +m[1], name = m[2].trim(), total = num(m[4]);
      const p = products().find((x) => x.name.toLowerCase() === name.toLowerCase()) || products().find((x) => name.toLowerCase().includes(x.name.toLowerCase()));
      items.push({ id: p ? p.id : products()[0].id, name, opts: m[3] ? m[3].split(",").map((x) => x.trim()) : [], qty, price: Math.round((total / qty) * 100) / 100 });
    });
    if (!items.length) { $("#pasteMsg").textContent = "No encontramos productos en el mensaje. Fijate de pegarlo completo, con las líneas que empiezan con •."; return; }
    const get = (label) => { const m = txt.match(new RegExp(label + ":\\s*(.+)")); return m ? m[1].trim() : ""; };
    const code = (txt.match(/\((OC-[A-Z0-9]+)\)/) || [])[1] || "";
    const pago = get("Pago"), entrega = get("Entrega");
    const existing = code && sales.find((s) => s.id === code);
    if (existing) {
      close($("#pasteModal"));
      if (existing.estado === "pendiente") { DB.orders.update(code, { estado: "confirmado" }).then(reload).then(() => { render(); toast(`El pedido ${code} ya estaba cargado desde la web. Lo marcamos como confirmado.`); }); }
      else toast(`El pedido ${code} ya está cargado (${existing.estado}).`);
      return;
    }
    close($("#pasteModal"));
    openSale({ fecha: today(), id: code, cliente: get("Nombre"), tel: get("Tel"), email: get("Email"), canal: "whatsapp", items, pago: ["Transferencia", "Efectivo", "Tarjeta en cuotas"].includes(pago) ? pago : "Transferencia", entrega: entrega.startsWith("Envío") ? "Envío a domicilio" : "Retiro en Córdoba" });
    toast("Revisá los datos y guardá la venta");
  });

  /* ---------- exportar ---------- */
  function loadScript(src) { return new Promise((res, rej) => { const s = document.createElement("script"); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); }); }
  const fmtD = (s) => s.split("-").reverse().join("/");
  // cancelados del período (con los mismos filtros de categoría, producto y pago). Los borrados nunca entran.
  const cancIn = () => cancelled().filter((s) => s.fecha >= f.from && s.fecha <= f.to && (!f.pay || s.pago === f.pay) &&
    (!f.cat && !f.prod ? true : s.items.some((it) => (!f.prod || it.id === f.prod) && (!f.cat || (products().find((p) => p.id === it.id) || it).cat === f.cat))));
  const periodName = () => (f.from === f.to ? fmtD(f.from) : `${fmtD(f.from)} al ${fmtD(f.to)}`);

  $("#vXlsx").addEventListener("click", async () => {
    const btn = $("#vXlsx"); btn.disabled = true; btn.textContent = "Preparando…";
    try {
      if (!window.XLSX) await loadScript("js/vendor/xlsx.full.min.js");
      const R = render(), wb = XLSX.utils.book_new();
      const filtros = [["Reporte de ventas One Club"], [], ["Período", periodName()], ["Categoría", f.cat ? CATS[f.cat] : "Todas"], ["Producto", f.prod ? (products().find((p) => p.id === f.prod) || {}).name : "Todos"], ["Medio de pago", f.pay || "Todos"], [],
        ["Facturación (USD)", Math.round(R.S.rev)], ["Pedidos", R.S.orders], ["Unidades", R.S.units], ["Ticket promedio (USD)", Math.round(R.S.ticket)], [], ["Pedidos cancelados", cancIn().length], ["Total cancelado (USD)", Math.round(cancIn().reduce((a, s) => a + (+s.total || 0), 0))], [], ["Generado", new Date().toLocaleString("es-AR")]];
      const ws1 = XLSX.utils.aoa_to_sheet(filtros); ws1["!cols"] = [{ wch: 24 }, { wch: 36 }];
      XLSX.utils.book_append_sheet(wb, ws1, "Resumen");
      const ws2 = XLSX.utils.aoa_to_sheet([[{ day: "Día", week: "Semana", month: "Mes" }[f.group], "Facturación (USD)", "Pedidos", "Unidades"], ...R.months.map((m) => [lbl(m, true), Math.round(R.byM[m].rev), R.byM[m].orders.size, R.byM[m].units])]);
      ws2["!cols"] = [{ wch: 18 }, { wch: 18 }, { wch: 10 }, { wch: 10 }];
      XLSX.utils.book_append_sheet(wb, ws2, { day: "Por día", week: "Por semana", month: "Por mes" }[f.group]);
      const byP = {}; R.L.forEach((l) => { const o = (byP[l.it.id] = byP[l.it.id] || { n: l.it.name, c: CATS[l.it.cat] || l.it.cat, u: 0, r: 0 }); o.u += l.it.qty; o.r += l.amount; });
      const ws3 = XLSX.utils.aoa_to_sheet([["Producto", "Categoría", "Unidades", "Facturación (USD)"], ...Object.values(byP).sort((a, b) => b.r - a.r).map((o) => [o.n, o.c, o.u, Math.round(o.r)])]);
      ws3["!cols"] = [{ wch: 32 }, { wch: 14 }, { wch: 10 }, { wch: 18 }];
      XLSX.utils.book_append_sheet(wb, ws3, "Productos");
      const ws4 = XLSX.utils.aoa_to_sheet([["Fecha", "Pedido", "Cliente", "Email", "Teléfono", "Producto", "Variante", "Categoría", "Cantidad", "Precio unitario (USD)", "Subtotal (USD)", "Pago", "Entrega", "Canal", "Estado", "Notas"],
        ...R.L.sort((a, b) => b.s.fecha.localeCompare(a.s.fecha)).map((l) => [l.s.fecha, l.s.id, l.s.cliente || "", l.s.email || "", l.s.tel || "", l.it.name, (l.it.opts || []).join(", "), CATS[l.it.cat] || l.it.cat, l.it.qty, l.it.price, l.amount, l.s.pago, l.s.entrega, l.s.canal || "", l.s.estado || "", l.s.notas || ""])]);
      ws4["!cols"] = [{ wch: 11 }, { wch: 10 }, { wch: 20 }, { wch: 26 }, { wch: 14 }, { wch: 28 }, { wch: 22 }, { wch: 12 }, { wch: 9 }, { wch: 12 }, { wch: 12 }, { wch: 18 }, { wch: 18 }];
      XLSX.utils.book_append_sheet(wb, ws4, "Detalle");
      const canc = cancIn();
      const ws5 = XLSX.utils.aoa_to_sheet([["Fecha", "Pedido", "Cliente", "Email", "Teléfono", "Productos", "Total (USD)", "Estado anterior", "Motivo de cancelación", "Notas"],
        ...canc.map((s) => [s.fecha, s.id, s.cliente || "", s.email || "", s.tel || "", s.items.map((it) => `${it.qty}x ${it.name}${(it.opts || []).length ? " (" + it.opts.join(", ") + ")" : ""}`).join("; "), s.total, s.estadoPrevio || "", s.motivo || "", s.notas || ""])]);
      ws5["!cols"] = [{ wch: 11 }, { wch: 10 }, { wch: 20 }, { wch: 26 }, { wch: 14 }, { wch: 40 }, { wch: 11 }, { wch: 14 }, { wch: 36 }, { wch: 36 }];
      XLSX.utils.book_append_sheet(wb, ws5, "Cancelados");
      XLSX.writeFile(wb, `ventas-oneclub-${f.from}-a-${f.to}.xlsx`);
      toast("Excel descargado");
    } catch { toast("No se pudo generar el Excel. Revisá tu conexión.", "!"); }
    btn.disabled = false; btn.textContent = "Descargar Excel";
  });

  $("#vPdf").addEventListener("click", () => {
    const R = render();
    const rows = (arr) => arr.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("");
    const max = Math.max(1, ...R.months.map((m) => R.byM[m].rev));
    $("#report").innerHTML = `
      <header><div><h1>Reporte de ventas</h1><p>One Club · ${esc(periodName())}${f.cat ? " · " + CATS[f.cat] : ""}${f.pay ? " · " + esc(f.pay) : ""}</p></div><p>Generado el ${new Date().toLocaleDateString("es-AR")}</p></header>
      ${sales.some((s) => s.demo) ? "<p class='report__note'>Incluye ventas de ejemplo.</p>" : ""}
      <section class="report__kpis"><div><small>Facturación</small><b>${money(R.S.rev)}</b></div><div><small>Pedidos</small><b>${R.S.orders}</b></div><div><small>Unidades</small><b>${R.S.units}</b></div><div><small>Ticket promedio</small><b>${money(R.S.ticket)}</b></div></section>
      <h2>Facturación por ${unitName()}</h2>
      <div class="report__bars">${R.months.map((m) => `<div><i style="height:${(R.byM[m].rev / max) * 100}%"></i><span>${R.months.length <= 31 || R.months.indexOf(m) % Math.ceil(R.months.length / 24) === 0 ? lbl(m) : ""}</span></div>`).join("")}</div>
      <table><thead><tr><th>${{ day: "Día", week: "Semana", month: "Mes" }[f.group]}</th><th>Facturación</th><th>Pedidos</th><th>Unidades</th></tr></thead><tbody>${rows(R.months.filter((m) => f.group === "month" || R.byM[m].rev > 0).map((m) => [lbl(m, true), money(R.byM[m].rev), R.byM[m].orders.size, R.byM[m].units]))}</tbody></table>
      <h2>Productos más vendidos</h2>
      <table><thead><tr><th>#</th><th>Producto</th><th>Unidades</th><th>Facturación</th></tr></thead><tbody>${rows(R.top.map((t, i) => [i + 1, esc(t.name), t.units, money(t.rev)]))}</tbody></table>
      ${(() => { const c = cancIn(); return c.length ? `<h2>Pedidos cancelados (${c.length} · ${money(c.reduce((a, s) => a + (+s.total || 0), 0))})</h2>
      <p class="report__note">No suman en la facturación de arriba.</p>
      <table><thead><tr><th>Fecha</th><th>Pedido</th><th>Cliente</th><th>Productos</th><th>Total</th><th>Motivo</th></tr></thead><tbody>${rows(c.map((s) => [fmtD(s.fecha), esc(s.id), esc(s.cliente || "—"), s.items.map((it) => `${it.qty}× ${esc(it.name)}`).join("<br/>"), money(s.total), esc(s.motivo || "—")]))}</tbody></table>` : ""; })()}`;
    document.title = `Ventas One Club ${f.from} a ${f.to}`;
    window.print();
    setTimeout(() => (document.title = "Panel del vendedor · One Club"), 1000);
  });

  /* ---------- arrepentimientos ---------- */
  const AR_EST = ["nueva", "en curso", "resuelta", "rechazada"];
  async function renderArr() {
    let list = [];
    try { list = await DB.requests.list(); } catch (e) { list = []; }
    const open_ = list.filter((r) => r.estado === "nueva" || r.estado === "en curso").length;
    $("#arrCount").textContent = list.length ? `${open_} abiertas · ${list.length} en total` : "";
    $("#arrRows").innerHTML = list.map((r) => `<tr>
      <td>${esc(new Date(r.creado).toLocaleDateString("es-AR"))}</td><td><b>${esc(r.code)}</b></td><td>${esc(r.pedido)}</td>
      <td>${esc(r.nombre)}<small>${r.dni ? "DNI " + esc(r.dni) : ""}${r.recibido ? " · recibido " + esc(String(r.recibido).split("-").reverse().join("/")) : ""}</small>${r.comentario ? `<small>${esc(r.comentario)}</small>` : ""}</td>
      <td class="crm-contact">${r.email ? `<span>${esc(r.email)}</span>` : ""}${r.telefono ? `<span>${esc(r.telefono)}</span>` : ""}</td>
      <td><select class="adm-input adm-state" data-arr="${esc(r.code)}">${AR_EST.map((e) => `<option ${e === r.estado ? "selected" : ""}>${e}</option>`).join("")}</select></td>
    </tr>`).join("") || `<tr><td colspan="6" class="adm-empty">No hay solicitudes.</td></tr>`;
  }
  $("#arrRows").addEventListener("change", async (e) => {
    const s = e.target.closest("[data-arr]"); if (!s) return;
    try { await DB.requests.update(s.dataset.arr, s.value); toast("Estado actualizado"); renderArr(); } catch (err) { toast(err.message, "!"); }
  });
  renderArr();

  fillProd(); setPreset("12");
});
