/* One Club · ventas y reportes del panel
 * Las ventas se guardan en este navegador (localStorage "oc_sales2").
 * Se cargan a mano o pegando el pedido que llega por WhatsApp desde el checkout. */
window.addEventListener("adm:ready", () => {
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

  /* ---------- datos ---------- */
  let sales = ls.get("sales2", null);
  if (!sales) { sales = demoSales(); ls.set("sales2", sales); }
  const saveSales = () => ls.set("sales2", sales);

  function demoSales() {
    // Ventas de ejemplo: 24 meses con pico en diciembre y crecimiento suave.
    let seed = 20261202;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
    const ps = products();
    const by = (cat) => ps.filter((p) => p.cat === cat);
    const weights = [["iphone", 0.5], ["accesorios", 0.2], ["mac", 0.12], ["fundas", 0.12], ["vidrios", 0.06]];
    const pickCat = () => { let r = rnd(); for (const [c, w] of weights) { if ((r -= w) <= 0) return c; } return "iphone"; };
    const names = ["Lucía G.", "Martín R.", "Sofía P.", "Juan Cruz M.", "Valentina S.", "Tomás A.", "Camila F.", "Agustín L.", "Micaela D.", "Franco B.", "Julieta C.", "Nicolás V.", "Rocío T.", "Facundo H.", "Florencia N.", "Ignacio Q.", "Empresa Andina SRL", "Estudio Norte"];
    const season = [1, 0.75, 0.95, 0.9, 0.95, 1.05, 1, 0.9, 0.95, 1.1, 1.35, 2.1];
    const out = [];
    const end = thisMonth();
    let k = addMonths(end, -23), i = 0;
    while (k <= end) {
      const [y, m] = k.split("-").map(Number);
      const growth = 1 + i * 0.03;
      const daysIn = new Date(y, m, 0).getDate();
      const lastDay = k === end ? new Date().getDate() : daysIn;
      const n = Math.round(14 * season[m - 1] * growth * (k === end ? lastDay / daysIn : 1) * (0.9 + rnd() * 0.2));
      for (let j = 0; j < n; j++) {
        const items = [];
        const main = pick(by(pickCat()));
        if (!main) continue;
        const line = (p) => {
          const opts = (p.options || []).map((o) => o.values[Math.floor(rnd() * Math.min(o.values.length, o.name === "Color" ? o.values.length : 2))]);
          return { id: p.id, name: p.name, cat: p.cat, opts: opts.map((v) => v.label), qty: 1, price: p.price + opts.reduce((s, v) => s + (+v.delta || 0), 0) };
        };
        items.push(line(main));
        if (main.cat === "iphone" && rnd() < 0.45) items.push(line(pick(by(rnd() < 0.5 ? "accesorios" : "fundas"))));
        if (main.cat !== "iphone" && main.price < 60 && rnd() < 0.3) items[0].qty = 2 + Math.floor(rnd() * 3);
        if (items[0].price < 100 && rnd() < 0.08) { items[0].qty = 10 + Math.floor(rnd() * 20); }
        const day = 1 + Math.floor(rnd() * lastDay);
        out.push({
          id: "OC-" + (100000 + out.length * 7).toString(36).toUpperCase(), fecha: `${k}-${String(day).padStart(2, "0")}`,
          cliente: items[0].qty >= 10 ? pick(names.slice(-2)) : pick(names.slice(0, -2)),
          items, total: items.reduce((s, it) => s + it.price * it.qty, 0),
          pago: rnd() < 0.45 ? "Transferencia" : rnd() < 0.6 ? "Tarjeta en cuotas" : "Efectivo",
          entrega: rnd() < 0.55 ? "Envío a domicilio" : "Retiro en Córdoba", demo: true,
        });
      }
      k = addMonths(k, 1); i++;
    }
    return out.sort((a, b) => b.fecha.localeCompare(a.fecha));
  }

  /* ---------- filtros ---------- */
  const f = { from: addMonths(thisMonth(), -11), to: thisMonth(), cat: "", prod: "", pay: "" };
  function setPreset(p) {
    const now = thisMonth();
    if (p === "3") { f.from = addMonths(now, -2); f.to = now; }
    if (p === "12") { f.from = addMonths(now, -11); f.to = now; }
    if (p === "year") { f.from = now.slice(0, 4) + "-01"; f.to = now; }
    if (p === "all") { const ks = sales.map((s) => ym(s.fecha)).sort(); f.from = ks[0] || now; f.to = now; }
    $("#vFrom").value = f.from; $("#vTo").value = f.to;
    $$("#vPresets .seg__btn").forEach((b) => b.classList.toggle("is-active", b.dataset.preset === p));
    render();
  }
  $("#vPresets").addEventListener("click", (e) => { const b = e.target.closest("[data-preset]"); if (b) setPreset(b.dataset.preset); });
  $("#vFrom").addEventListener("change", (e) => { f.from = e.target.value || f.from; $$("#vPresets .seg__btn").forEach((b) => b.classList.remove("is-active")); render(); });
  $("#vTo").addEventListener("change", (e) => { f.to = e.target.value || f.to; $$("#vPresets .seg__btn").forEach((b) => b.classList.remove("is-active")); render(); });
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
      const k = ym(s.fecha);
      if (k < from || k > to || (f.pay && s.pago !== f.pay)) return;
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
    const months = monthsBetween(f.from, f.to);
    const prevL = lines(addMonths(f.from, -months.length), addMonths(f.from, -1));
    const S = summarize(L), P = summarize(prevL);
    $("#vDemo").hidden = !sales.some((s) => s.demo);
    $("#vSub").textContent = `${ymLabel(f.from, true)} a ${ymLabel(f.to, true)}${f.cat ? " · " + CATS[f.cat] : ""}${f.prod ? " · " + (products().find((p) => p.id === f.prod) || {}).name : ""}${f.pay ? " · " + f.pay : ""}`;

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
    $("#vChartTitle").textContent = L.length ? `Facturación por mes · mejor mes: ${ymLabel(best, true)} (${money(byM[best].rev)})` : "Facturación por mes";
    const ticks = niceTicks(max);
    $("#vChart").innerHTML = `<div class="mchart__grid">${ticks.map((t) => `<div style="bottom:${(t / ticks[ticks.length - 1]) * 100}%"><span>${t >= 1000 ? Math.round(t / 1000) + " mil" : t}</span></div>`).join("")}</div>
      <div class="mchart__bars" style="--n:${months.length}">${months.map((m) => {
        const b = byM[m], h = (b.rev / ticks[ticks.length - 1]) * 100;
        return `<div class="mchart__col ${m === best ? "is-best" : ""} ${m === thisMonth() ? "is-now" : ""}" tabindex="0" data-tip="${esc(ymLabel(m, true))}|${money(b.rev)}|${b.orders.size} pedidos · ${b.units} unidades${m === thisMonth() ? " · mes en curso" : ""}">
          <i style="height:${h}%"></i><span>${ymLabel(m)}</span></div>`;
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
    $("#vCount").textContent = `${orders.length} pedidos`;
    $("#vRows").innerHTML = orders.slice(0, shown).map((s) => `<tr>
      <td>${esc(s.fecha.split("-").reverse().join("/"))}</td><td>${esc(s.id)}${s.demo ? ' <small class="adm-pill">ejemplo</small>' : ""}</td><td>${esc(s.cliente || "—")}</td>
      <td>${s.items.map((it) => `${it.qty}× ${esc(it.name)}`).join("<br/>")}</td><td>${esc(s.pago)}</td><td><b>${money(s.total)}</b></td>
      <td><button class="adm-x" data-del="${esc(s.id)}" aria-label="Borrar venta">✕</button></td></tr>`).join("") || `<tr><td colspan="7" class="adm-empty">No hay ventas con estos filtros.</td></tr>`;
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
    if (b.dataset.confirm !== "1") { b.dataset.confirm = "1"; b.textContent = "¿Borrar?"; b.classList.add("is-confirm"); setTimeout(() => { b.dataset.confirm = ""; b.textContent = "✕"; b.classList.remove("is-confirm"); }, 3000); return; }
    sales = sales.filter((s) => s.id !== b.dataset.del); saveSales(); render(); toast("Venta borrada");
  });
  $("#vClearDemo").addEventListener("click", () => { sales = sales.filter((s) => !s.demo); saveSales(); render(); toast("Ejemplos borrados. Ahora ves solo tus ventas."); });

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
  $$("#saleModal, #pasteModal").forEach((m) => m.addEventListener("click", (e) => { if (e.target.closest("[data-close]")) close(m); }));
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") $$("#saleModal, #pasteModal").forEach((m) => !m.hidden && close(m)); });

  let draft = null;
  function openSale(pre) {
    draft = pre || { fecha: today(), id: "", cliente: "", items: [{ id: products()[0].id, opts: [], qty: 1, price: products()[0].price }], pago: "Transferencia", entrega: "Retiro en Córdoba" };
    $("#sDate").value = draft.fecha; $("#sCode").value = draft.id || ""; $("#sClient").value = draft.cliente || "";
    $("#sPay").value = draft.pago; $("#sShip").value = draft.entrega;
    renderItems(); open($("#saleModal"));
  }
  const prodOptions = (sel) => products().slice().sort((a, b) => a.name.localeCompare(b.name)).map((p) => `<option value="${esc(p.id)}" ${p.id === sel ? "selected" : ""}>${esc(p.name)}</option>`).join("");
  function renderItems() {
    $("#sItems").innerHTML = draft.items.map((it, i) => `<div class="adm-opt__row adm-sale__item">
      <select class="adm-input" data-ip="${i}" aria-label="Producto">${prodOptions(it.id)}</select>
      <input class="adm-input" data-io="${i}" value="${esc((it.opts || []).join(", "))}" placeholder="Variante (ej. 256 GB, Negro)" aria-label="Variante" />
      <input class="adm-input adm-sale__qty" type="number" min="1" data-iq="${i}" value="${it.qty}" aria-label="Cantidad" />
      <label class="adm-delta">USD <input class="adm-input" type="number" step="0.01" min="0" data-ipr="${i}" value="${it.price}" aria-label="Precio unitario" /></label>
      ${draft.items.length > 1 ? `<button type="button" class="adm-x" data-idel="${i}" aria-label="Quitar">✕</button>` : ""}
    </div>`).join("");
    $("#sTotal").textContent = money(draft.items.reduce((s, it) => s + it.price * it.qty, 0));
  }
  $("#sItems").addEventListener("input", (e) => {
    const t = e.target;
    if (t.dataset.ip != null) { const p = products().find((x) => x.id === t.value); Object.assign(draft.items[+t.dataset.ip], { id: p.id, price: p.price, opts: [] }); renderItems(); return; }
    if (t.dataset.io != null) draft.items[+t.dataset.io].opts = t.value.split(",").map((x) => x.trim()).filter(Boolean);
    if (t.dataset.iq != null) draft.items[+t.dataset.iq].qty = Math.max(1, +t.value || 1);
    if (t.dataset.ipr != null) draft.items[+t.dataset.ipr].price = +t.value || 0;
    $("#sTotal").textContent = money(draft.items.reduce((s, it) => s + it.price * it.qty, 0));
  });
  $("#sItems").addEventListener("click", (e) => { const b = e.target.closest("[data-idel]"); if (b) { draft.items.splice(+b.dataset.idel, 1); renderItems(); } });
  $("#sAddItem").addEventListener("click", () => { const p = products()[0]; draft.items.push({ id: p.id, opts: [], qty: 1, price: p.price }); renderItems(); });
  $("#saleForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const items = draft.items.map((it) => { const p = products().find((x) => x.id === it.id) || {}; return { id: it.id, name: p.name || it.name, cat: p.cat || "accesorios", opts: it.opts || [], qty: it.qty, price: it.price }; });
    const code = $("#sCode").value.trim() || "OC-" + Date.now().toString(36).slice(-5).toUpperCase();
    if (sales.some((s) => s.id === code)) { toast("Ya hay una venta con ese código", "!"); return; }
    sales.unshift({ id: code, fecha: $("#sDate").value || today(), cliente: $("#sClient").value.trim(), items, total: items.reduce((s, it) => s + it.price * it.qty, 0), pago: $("#sPay").value, entrega: $("#sShip").value });
    saveSales(); close($("#saleModal")); render(); toast("Venta registrada");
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
    close($("#pasteModal"));
    openSale({ fecha: today(), id: code, cliente: get("Nombre"), items, pago: ["Transferencia", "Efectivo", "Tarjeta en cuotas"].includes(pago) ? pago : "Transferencia", entrega: entrega.startsWith("Envío") ? "Envío a domicilio" : "Retiro en Córdoba" });
    toast("Revisá los datos y guardá la venta");
  });

  /* ---------- exportar ---------- */
  function loadScript(src) { return new Promise((res, rej) => { const s = document.createElement("script"); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); }); }
  const periodName = () => `${ymLabel(f.from, true)} a ${ymLabel(f.to, true)}`;

  $("#vXlsx").addEventListener("click", async () => {
    const btn = $("#vXlsx"); btn.disabled = true; btn.textContent = "Preparando…";
    try {
      if (!window.XLSX) await loadScript("js/vendor/xlsx.full.min.js");
      const R = render(), wb = XLSX.utils.book_new();
      const filtros = [["Reporte de ventas One Club"], [], ["Período", periodName()], ["Categoría", f.cat ? CATS[f.cat] : "Todas"], ["Producto", f.prod ? (products().find((p) => p.id === f.prod) || {}).name : "Todos"], ["Medio de pago", f.pay || "Todos"], [],
        ["Facturación (USD)", Math.round(R.S.rev)], ["Pedidos", R.S.orders], ["Unidades", R.S.units], ["Ticket promedio (USD)", Math.round(R.S.ticket)], [], ["Generado", new Date().toLocaleString("es-AR")]];
      const ws1 = XLSX.utils.aoa_to_sheet(filtros); ws1["!cols"] = [{ wch: 24 }, { wch: 36 }];
      XLSX.utils.book_append_sheet(wb, ws1, "Resumen");
      const ws2 = XLSX.utils.aoa_to_sheet([["Mes", "Facturación (USD)", "Pedidos", "Unidades"], ...R.months.map((m) => [ymLabel(m, true), Math.round(R.byM[m].rev), R.byM[m].orders.size, R.byM[m].units])]);
      ws2["!cols"] = [{ wch: 18 }, { wch: 18 }, { wch: 10 }, { wch: 10 }];
      XLSX.utils.book_append_sheet(wb, ws2, "Por mes");
      const byP = {}; R.L.forEach((l) => { const o = (byP[l.it.id] = byP[l.it.id] || { n: l.it.name, c: CATS[l.it.cat] || l.it.cat, u: 0, r: 0 }); o.u += l.it.qty; o.r += l.amount; });
      const ws3 = XLSX.utils.aoa_to_sheet([["Producto", "Categoría", "Unidades", "Facturación (USD)"], ...Object.values(byP).sort((a, b) => b.r - a.r).map((o) => [o.n, o.c, o.u, Math.round(o.r)])]);
      ws3["!cols"] = [{ wch: 32 }, { wch: 14 }, { wch: 10 }, { wch: 18 }];
      XLSX.utils.book_append_sheet(wb, ws3, "Productos");
      const ws4 = XLSX.utils.aoa_to_sheet([["Fecha", "Pedido", "Cliente", "Producto", "Variante", "Categoría", "Cantidad", "Precio unitario (USD)", "Subtotal (USD)", "Pago", "Entrega"],
        ...R.L.sort((a, b) => b.s.fecha.localeCompare(a.s.fecha)).map((l) => [l.s.fecha, l.s.id, l.s.cliente || "", l.it.name, (l.it.opts || []).join(", "), CATS[l.it.cat] || l.it.cat, l.it.qty, l.it.price, l.amount, l.s.pago, l.s.entrega])]);
      ws4["!cols"] = [{ wch: 11 }, { wch: 10 }, { wch: 20 }, { wch: 28 }, { wch: 22 }, { wch: 12 }, { wch: 9 }, { wch: 12 }, { wch: 12 }, { wch: 18 }, { wch: 18 }];
      XLSX.utils.book_append_sheet(wb, ws4, "Detalle");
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
      <h2>Facturación por mes</h2>
      <div class="report__bars">${R.months.map((m) => `<div><i style="height:${(R.byM[m].rev / max) * 100}%"></i><span>${ymLabel(m)}</span></div>`).join("")}</div>
      <table><thead><tr><th>Mes</th><th>Facturación</th><th>Pedidos</th><th>Unidades</th></tr></thead><tbody>${rows(R.months.map((m) => [ymLabel(m, true), money(R.byM[m].rev), R.byM[m].orders.size, R.byM[m].units]))}</tbody></table>
      <h2>Productos más vendidos</h2>
      <table><thead><tr><th>#</th><th>Producto</th><th>Unidades</th><th>Facturación</th></tr></thead><tbody>${rows(R.top.map((t, i) => [i + 1, esc(t.name), t.units, money(t.rev)]))}</tbody></table>`;
    document.title = `Ventas One Club ${f.from} a ${f.to}`;
    window.print();
    setTimeout(() => (document.title = "Panel del vendedor · One Club"), 1000);
  });

  fillProd(); setPreset("12");
});
