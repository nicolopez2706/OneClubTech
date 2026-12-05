/* One Club · panel del vendedor
 * Edita data/catalog.json. Guarda un borrador en este navegador y publica en GitHub con una llave (token). */
(function () {
  "use strict";
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const ls = {
    get(k, d) { try { const v = localStorage.getItem("oc_" + k); return v ? JSON.parse(v) : d; } catch { return d; } },
    set(k, v) { try { v == null ? localStorage.removeItem("oc_" + k) : localStorage.setItem("oc_" + k, JSON.stringify(v)); } catch { /* */ } },
  };
  const OC_PROVS = ["Córdoba", "Buenos Aires", "Ciudad de Buenos Aires", "Santa Fe", "Mendoza", "Tucumán", "Entre Ríos", "Salta", "Misiones", "Chaco", "Corrientes", "Santiago del Estero", "San Juan", "Jujuy", "Río Negro", "Neuquén", "Formosa", "Chubut", "San Luis", "Catamarca", "La Rioja", "La Pampa", "Santa Cruz", "Tierra del Fuego"];
  const CATS = { iphone: "iPhone", mac: "MacBook", ipad: "iPad", watch: "Apple Watch", accesorios: "Accesorios", fundas: "Fundas", vidrios: "Vidrios", dji: "DJI", hogar: "Hogar y electro", termos: "Termos y mates", vapes: "Vaporizadores" };
  const DEFAULT_GH = { owner: "nicolopez2706", repo: "OneClubTech", branch: "main", token: "" };

  let data = null, published = null, dolar = null, dirty = false, inv = {}, dbEmpty = false;
  const DB = window.DB;
  const live = () => DB.mode === "supabase";
  let gh = { ...DEFAULT_GH, ...ls.get("gh", {}) };

  /* ---------- utilidades ---------- */
  function toast(text, icon = "✓") {
    const t = document.createElement("div"); t.className = "toast";
    t.innerHTML = `<span class="toast__icon">${icon}</span><span></span>`; t.children[1].textContent = text;
    $("#toasts").appendChild(t); setTimeout(() => { t.classList.add("is-out"); setTimeout(() => t.remove(), 400); }, 3200);
  }
  const usd = (n) => "USD " + (+n || 0).toLocaleString("es-AR", { maximumFractionDigits: 2 });
  const ars = (n) => "$ " + Math.round((+n || 0) * rate()).toLocaleString("es-AR");
  const slug = (s) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "producto";
  function rate() {
    const d = data.config.dolar || {};
    let r = d.fuente === "manual" ? +d.manual : dolar && dolar[d.fuente] && +dolar[d.fuente][d.tipo || "venta"];
    if (!r) r = +d.manual || 1480;
    return r * (1 + (+d.ajustePct || 0) / 100);
  }
  function artOf(p, color) {
    if (p.image) return `<img src="${esc(p.image)}" alt="" class="art art--photo" />`;
    const [type, arg] = p.art || ["phone", "pro"];
    const col = (p.options || []).find((o) => o.name === "Color");
    const c = color || (col && col.values[0] && col.values[0].swatch);
    if (type === "phone") return Art.render("phone", c || "#2b2f3a", arg);
    if (type === "case") return Art.render("case", c || arg || "#ff4a1c");
    if (type === "watch") return Art.render("watch", c || "#ff4a1c");
    if (type === "laptop") return Art.render("laptop", arg || "#c9ccd1");
    if (["tablet", "thermos", "mate", "tumbler"].includes(type)) return Art.render(type, c || arg, (p.art || [])[2]);
    return Art.render(type, arg);
  }

  /* ---------- borrador ---------- */
  function save() {
    dirty = dbEmpty || JSON.stringify(data) !== JSON.stringify(published);
    ls.set("draft", dirty ? data : null);
    renderStatus();
  }
  function renderStatus() {
    $("#status").innerHTML = dbEmpty
      ? `<span class="adm-dot adm-dot--warn"></span>El catálogo todavía no está en la base: tocá <b>Publicar en la web</b>`
      : dirty
      ? `<span class="adm-dot adm-dot--warn"></span>Cambios sin publicar`
      : `<span class="adm-dot"></span>Todo publicado`;
    $("#previewBtn").hidden = !dirty;
  }

  /* ---------- carga ---------- */
  /* ---------- ingreso (con base de datos) ---------- */
  // Explica por qué una cuenta con sesión no puede entrar y cómo habilitarla.
  function notAdminHelp(email) {
    const sql = "insert into public.admins (user_id)\nselect id from auth.users where lower(email) = lower('" + email + "')\non conflict do nothing;";
    return `<div class="adm-login__help">
      <p>Entraste como <b>${esc(email)}</b>, pero esa cuenta todavía no figura como vendedor.</p>
      ${DB.adminError ? `<p class="adm-login__err">La base respondió: ${esc(DB.adminError)}</p>` : ""}
      <p>En Supabase abrí <b>SQL Editor</b>, pegá esto y tocá <b>Run</b>. Abajo tiene que decir <b>1 row</b>; si dice 0, ese mail no coincide con el de la cuenta:</p>
      <pre>${esc(sql)}</pre>
      <div class="adm-row"><button type="button" class="btn btn--primary btn--sm" data-retry>Ya lo corrí, probar de nuevo</button><button type="button" class="btn btn--text btn--sm" data-other>Entrar con otra cuenta</button></div>
    </div>`;
  }
  function requireLogin() {
    return new Promise((resolve) => {
      const box = $("#admLogin"), form = $("#admLoginForm"), err = $("#admLoginErr");
      box.hidden = false; document.body.classList.add("is-locked");
      const help = document.createElement("div"); form.appendChild(help);
      const showHelp = (email) => { help.innerHTML = notAdminHelp(email); $$(".field, [type=submit], a.btn", form).forEach((el) => (el.style.display = "none")); };
      help.addEventListener("click", async (e) => {
        const retry = e.target.closest("[data-retry]");
        if (retry) {
          retry.textContent = "Revisando…";
          if (await DB.admin.isAdmin()) { box.hidden = true; document.body.classList.remove("is-locked"); resolve(); }
          else showHelp(DB.user ? DB.user.email : "");
        }
        if (e.target.closest("[data-other]")) await DB.admin.signOut();
      });
      if (DB.user) showHelp(DB.user.email);
      else setTimeout(() => form.elements.email.focus(), 50);
      form.addEventListener("submit", async (e) => {
        e.preventDefault(); err.textContent = "";
        const btn = $('[type="submit"]', form); btn.disabled = true; btn.textContent = "Ingresando…";
        try {
          const ok = await DB.admin.signIn(form.elements.email.value, form.elements.password.value);
          if (!ok) { showHelp(form.elements.email.value.trim()); btn.disabled = false; btn.textContent = "Ingresar"; return; }
          box.hidden = true; document.body.classList.remove("is-locked"); resolve();
        } catch (ex) { err.textContent = ex.message; }
        btn.disabled = false; btn.textContent = "Ingresar";
      });
    });
  }

  async function load() {
    await DB.ready;
    DB.onChange((u) => { if (live() && !u) location.reload(); });
    if (live() && !(await DB.admin.isAdmin())) await requireLogin();
    try {
      published = live() ? await DB.catalog.get().catch((e) => { console.error(e); return null; }) : null;
      dbEmpty = live() && !published;
      if (!published) published = await (await fetch("data/catalog.json", { cache: "no-cache" })).json();
    }
    catch { published = { config: { dolar: { fuente: "manual", manual: 1480 }, plans: { 1: 0 } }, products: [], gifts: [] }; toast("No se pudo leer el catálogo publicado", "!"); }
    try { dolar = await (await fetch("data/dolar.json", { cache: "no-cache" })).json(); } catch { dolar = null; }
    try { const saved = await DB.dolar.get(); if (saved && saved.actualizado && (!dolar || new Date(saved.actualizado) > new Date(dolar.actualizado || 0))) dolar = saved; } catch { /* */ }
    const draft = ls.get("draft", null);
    data = draft || structuredClone(published);
    const added = await mergeBase();
    DB.setProducts(data.products, data.config);
    try { inv = await DB.inventory.all(); } catch (e) { inv = {}; console.error(e); }
    save(); renderAll();
    if (added) toast(`Sumamos o actualizamos ${added} producto${added === 1 ? "" : "s"} de ejemplo en el borrador. Revisá precios y tocá Publicar.`, "★");
    else if (draft) toast("Recuperamos tus cambios sin publicar", "↺");
  }
  /* Novedades del catálogo base (data/catalog.json): productos y categorías nuevas y datos del local.
     Se suman una sola vez al borrador, sin tocar lo que el vendedor ya cargó. */
  async function mergeBase() {
    let base;
    try { base = await (await fetch("data/catalog.json", { cache: "no-cache" })).json(); } catch { return 0; }
    if (!base.semilla || data.semilla === base.semilla || (published && published.semilla === base.semilla)) return 0;
    // Los productos de ejemplo que el vendedor no tocó (marca "semilla") se actualizan con la versión nueva.
    let cambios = 0;
    data.products = data.products.map((p) => { const b = base.products.find((x) => x.id === p.id); if (b && ((b.semilla && p.semilla) || (base.actualizar || []).includes(p.id)) && JSON.stringify(b) !== JSON.stringify(p)) { cambios++; return structuredClone(b); } return p; });
    const ids = new Set(data.products.map((p) => p.id));
    const nuevos = base.products.filter((p) => !ids.has(p.id));
    data.products.push(...structuredClone(nuevos));
    data.products.forEach((p) => { const b = base.products.find((x) => x.id === p.id); if (b && p.cat === "accesorios" && b.cat !== "accesorios") p.cat = b.cat; });
    const c = (data.config = data.config || {});
    if (!c.whatsapp && base.config.whatsapp) c.whatsapp = base.config.whatsapp;
    if (!(c.canje && c.canje.length) && base.config.canje) c.canje = structuredClone(base.config.canje);
    c.negocio = c.negocio || {};
    Object.entries(base.config.negocio || {}).forEach(([k, v]) => { if (!c.negocio[k]) c.negocio[k] = v; });
    data.semilla = base.semilla;
    return nuevos.length + cambios || 1;
  }
  function renderAll() { renderProducts(); renderBulk(); renderDolar(); renderConfig(); renderGh(); renderDb(); }

  /* ---------- cuenta y conexión ---------- */
  function renderDb() {
    const u = DB.user;
    $("#dbCard").innerHTML = live()
      ? `<div><h3><span class="adm-dot"></span> Conectado a la base de datos</h3>
          <p class="adm-muted">Productos, precios, pedidos y clientes se guardan en la nube. Podés entrar a este panel desde cualquier computadora o celular con tu mail y contraseña, y lo que publicás lo ven los clientes al instante.</p>
          <p>Sesión iniciada como <b>${esc(u ? u.email : "")}</b></p></div>
          <button class="btn btn--ghost btn--sm" id="admLogout">Cerrar sesión</button>`
      : `<div><h3><span class="adm-dot adm-dot--warn"></span> Modo demo</h3>
          <p class="adm-muted">La base de datos todavía no está conectada: las ventas, los clientes y las cuentas de ejemplo viven solo en este navegador. Para usarla de verdad hay que crear el proyecto en Supabase y completar <code>js/config.js</code> (instrucciones en <code>supabase/LEEME.md</code>). Mientras tanto, se publica a través de GitHub con la llave de abajo.</p></div>`;
    const b = $("#admLogout"); if (b) b.addEventListener("click", () => DB.admin.signOut());
    // Con base de datos no hace falta GitHub para nada: se oculta esa sección.
    $("#ghSection").hidden = live();
    document.body.classList.toggle("adm--demo", !live());
  }

  /* ---------- pestañas ---------- */
  $("#tabs").addEventListener("click", (e) => {
    const b = e.target.closest("[data-tab]"); if (!b) return;
    $$(".adm-tab").forEach((t) => t.classList.toggle("is-active", t === b));
    $$(".adm-panel").forEach((p) => p.classList.toggle("is-active", p.dataset.panel === b.dataset.tab));
  });

  /* ---------- productos ---------- */
  /* unidades: stock real y reservadas por pedidos pendientes */
  const combosOf = (p) => (p.options || []).filter((o) => o.values.length).reduce((acc, o) => acc.flatMap((c) => o.values.map((v) => [...c, v.label])), [[]]).map((c) => c.join("|"));
  function reservedOf(id) {
    const out = {}, sales = window.ADM && window.ADM.sales ? window.ADM.sales() : [];
    sales.forEach((s) => { if (s.demo || s.estado !== "pendiente") return; (s.items || []).forEach((it) => { if (it.id !== id) return; const k = (it.opts || []).join("|"); out[k] = (out[k] || 0) + (+it.qty || 1); }); });
    return out;
  }
  function unitsCell(p, i) {
    const m = inv[p.id], has = m && Object.keys(m).length, res = reservedOf(p.id);
    const resN = Object.values(res).reduce((a, n) => a + n, 0);
    const resTxt = resN ? `<small class="adm-res">${resN} reservada${resN === 1 ? "" : "s"}</small>` : "";
    if (combosOf(p).length === 1 && combosOf(p)[0] === "") {
      const n = has ? +m[""] || 0 : "";
      const free = has ? Math.max(0, n - (res[""] || 0)) : null;
      return `<input class="adm-input adm-input--qty ${has && free === 0 ? "adm-input--zero" : ""}" type="number" min="0" step="1" value="${n}" placeholder="—" data-units="${i}" aria-label="Unidades de ${esc(p.name)}" title="Vacío = sin control de unidades" />${resTxt}`;
    }
    if (!has) return `<button class="btn btn--text btn--sm" data-units-open="${i}">Cargar por variante</button>${resTxt}`;
    const total = Object.values(m).reduce((a, n) => a + (+n || 0), 0);
    const out = combosOf(p).filter((k) => Math.max(0, (+m[k] || 0) - (res[k] || 0)) === 0).length;
    return `<button class="btn btn--text btn--sm" data-units-open="${i}">${total} u.${out ? ` · <span class="adm-warn">${out} agotada${out === 1 ? "" : "s"}</span>` : ""}</button>${resTxt}`;
  }
  // Al cambiar el estado de un pedido el stock real cambia: se vuelve a leer.
  window.addEventListener("adm:sales", async () => { try { inv = await DB.inventory.all(); } catch { /* */ } renderProducts(); });
  function renderProducts() {
    const q = $("#admSearch").value.trim().toLowerCase(), cat = $("#admCat").value;
    const list = data.products.map((p, i) => ({ p, i })).filter(({ p }) => (!cat || p.cat === cat) && (!q || p.name.toLowerCase().includes(q))).sort((a, b) => a.p.rank - b.p.rank);
    $("#prodCount").textContent = `${data.products.length} productos · ${data.products.filter((p) => p.stock !== false).length} con stock`;
    $("#prodRows").innerHTML = list.map(({ p, i }) => `<tr data-i="${i}" class="${p.stock === false ? "is-off" : ""}">
      <td class="adm-thumb">${artOf(p)}</td>
      <td><button class="adm-link" data-edit="${i}">${esc(p.name)}</button><small>${esc(CATS[p.cat] || p.cat)}${p.tag ? " · " + esc(p.tag) : ""}${(p.options || []).length ? " · " + p.options.map((o) => esc(o.name)).join(", ") : ""}</small></td>
      <td><input class="adm-input adm-input--price" type="number" step="0.01" min="0" value="${+p.price}" data-price="${i}" aria-label="Precio de ${esc(p.name)}" /></td>
      <td class="adm-muted" data-ars="${i}">${ars(p.price)}</td>
      <td><label class="switch"><input type="checkbox" data-stock="${i}" ${p.stock !== false ? "checked" : ""} aria-label="A la venta: ${esc(p.name)}" /><span></span></label></td>
      <td>${unitsCell(p, i)}</td>
      <td><input class="adm-input adm-input--rank" type="number" step="0.5" value="${p.rank ?? ""}" data-rank="${i}" aria-label="Orden" /></td>
      <td class="adm-actions"><button class="btn btn--text btn--sm" data-edit="${i}">Editar</button><button class="btn btn--text btn--sm" data-dup="${i}">Duplicar</button></td>
    </tr>`).join("") || `<tr><td colspan="8" class="adm-empty">No hay productos con ese filtro.</td></tr>`;
  }
  $("#admSearch").addEventListener("input", renderProducts);
  $("#admCat").addEventListener("change", renderProducts);
  $("#prodRows").addEventListener("input", (e) => {
    const t = e.target;
    if (t.dataset.price != null) { const p = data.products[+t.dataset.price]; p.price = +t.value || 0; $(`[data-ars="${t.dataset.price}"]`).textContent = ars(p.price); save(); }
    if (t.dataset.rank != null) { data.products[+t.dataset.rank].rank = +t.value || 0; save(); }
  });
  $("#prodRows").addEventListener("change", async (e) => {
    const t = e.target;
    if (t.dataset.units != null) {
      const p = data.products[+t.dataset.units], v = t.value.trim();
      const map = v === "" ? null : { "": Math.max(0, Math.round(+v || 0)) };
      try { await DB.inventory.set(p.id, map); if (map) inv[p.id] = map; else delete inv[p.id]; toast(map ? `${p.name}: ${map[""]} unidades` : `${p.name}: sin control de unidades`); renderProducts(); }
      catch (err) { toast("No se pudo guardar: " + err.message, "!"); }
      return;
    }
    if (t.dataset.stock != null) { data.products[+t.dataset.stock].stock = t.checked; t.closest("tr").classList.toggle("is-off", !t.checked); save(); renderProducts(); }
  });
  $("#prodRows").addEventListener("click", (e) => {
    const ed = e.target.closest("[data-edit]"), dup = e.target.closest("[data-dup]"), uo = e.target.closest("[data-units-open]");
    if (ed) openEditor(+ed.dataset.edit);
    if (uo) { openEditor(+uo.dataset.unitsOpen); setTimeout(() => { if (!$("#edInvOn").checked) $("#edInvOn").click(); $("#edInvWrap").scrollIntoView({ block: "start", behavior: "smooth" }); }, 80); }
    if (dup) {
      const c = structuredClone(data.products[+dup.dataset.dup]);
      c.name += " (copia)"; c.id = uniqueId(slug(c.name)); data.products.push(c); save(); renderProducts(); openEditor(data.products.length - 1);
    }
  });
  const uniqueId = (base) => { let id = base, n = 2; while (data.products.some((p) => p.id === id)) id = `${base}-${n++}`; return id; };

  /* ---------- editor ---------- */
  let edIndex = -1, ed = null;
  const editor = $("#editor");
  function openEditor(i) {
    edIndex = i;
    ed = i >= 0 ? structuredClone(data.products[i]) : { id: "", cat: "accesorios", name: "", tag: "", rank: 50, desc: "", art: ["charger"], price: 0, stock: true, options: [], specs: [] };
    $("#edTitle").textContent = i >= 0 ? "Editar producto" : "Nuevo producto";
    $("#edName").value = ed.name; $("#edCat").value = ed.cat; $("#edPrice").value = ed.price; $("#edTag").value = ed.tag || "";
    $("#edRank").value = ed.rank ?? ""; $("#edDesc").value = ed.desc || ""; $("#edStock").checked = ed.stock !== false; $("#edImage").value = ed.image || "";
    const [type, arg] = ed.art || ["phone", "pro"];
    $("#edArtType").value = type === "phone" ? `phone:${arg || "pro"}` : type;
    $("#edArtColor").value = /^#[0-9a-f]{6}$/i.test(arg || "") ? arg : "#ff4a1c";
    $("#edDelete").hidden = i < 0;
    renderOptions(); renderSpecs(); renderEdArt(); renderInv();
    editor.hidden = false; document.body.classList.add("is-locked");
    setTimeout(() => $("#edName").focus(), 50);
  }
  function closeEditor() { editor.hidden = true; document.body.classList.remove("is-locked"); }
  editor.addEventListener("click", (e) => { if (e.target.closest("[data-close]")) closeEditor(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !editor.hidden) closeEditor(); });

  function readArt() {
    const v = $("#edArtType").value;
    if (v.startsWith("phone:")) return ["phone", v.split(":")[1]];
    const extra = ed.art && ed.art[0] === v ? ed.art.slice(2) : []; // conserva la variante (sin logo, Quencher, doble, con base)
    if (["laptop", "case", "tablet", "thermos", "mate", "tumbler"].includes(v)) return [v, $("#edArtColor").value, ...extra];
    if (["airfryer", "robot"].includes(v) && ed.art && ed.art[0] === v) return ed.art.slice();
    return [v];
  }
  function renderEdArt() { ed.art = readArt(); ed.image = $("#edImage").value.trim() || undefined; $("#edArt").innerHTML = artOf(ed); }
  ["#edArtType", "#edArtColor", "#edImage"].forEach((s) => $(s).addEventListener("input", renderEdArt));

  function renderOptions() {
    $("#edOptions").innerHTML = (ed.options || []).map((o, oi) => `<div class="adm-opt">
      <div class="adm-opt__head"><input class="adm-input" value="${esc(o.name)}" data-oname="${oi}" aria-label="Nombre de la opción" /><button type="button" class="btn btn--text btn--sm" data-odel="${oi}">Quitar opción</button></div>
      ${o.values.map((v, vi) => `<div class="adm-opt__row">
        ${o.name === "Color" ? `<input type="color" value="${esc(v.swatch || "#888888")}" data-vsw="${oi}:${vi}" aria-label="Color" />` : ""}
        <input class="adm-input" value="${esc(v.label)}" data-vlabel="${oi}:${vi}" placeholder="${o.name === "Color" ? "Nombre del color" : "Ej: 256 GB"}" aria-label="Valor" />
        ${o.name === "Color" ? "" : `<label class="adm-delta">+ USD <input class="adm-input" type="number" step="0.01" value="${+v.delta || 0}" data-vdelta="${oi}:${vi}" aria-label="Precio adicional" /></label>`}
        <button type="button" class="adm-x" data-vdel="${oi}:${vi}" aria-label="Quitar">✕</button>
      </div>`).join("")}
      <button type="button" class="btn btn--text btn--sm" data-vadd="${oi}">+ Agregar ${o.name === "Color" ? "color" : "valor"}</button>
    </div>`).join("") || `<p class="adm-muted">Sin opciones. Agregá capacidad, colores u otra opción si el producto tiene variantes.</p>`;
  }
  $("#edOptions").addEventListener("input", (e) => {
    const t = e.target, [oi, vi] = (t.dataset.vlabel || t.dataset.vdelta || t.dataset.vsw || "").split(":").map(Number);
    if (t.dataset.oname != null) ed.options[+t.dataset.oname].name = t.value;
    if (t.dataset.vlabel) ed.options[oi].values[vi].label = t.value;
    if (t.dataset.vdelta) ed.options[oi].values[vi].delta = +t.value || 0;
    if (t.dataset.vsw) { ed.options[oi].values[vi].swatch = t.value; renderEdArt(); }
  });
  $("#edOptions").addEventListener("click", (e) => {
    const t = e.target.closest("button"); if (!t) return;
    if (t.dataset.odel != null) ed.options.splice(+t.dataset.odel, 1);
    else if (t.dataset.vadd != null) { const o = ed.options[+t.dataset.vadd]; o.values.push(o.name === "Color" ? { label: "", swatch: "#888888" } : { label: "", delta: 0 }); }
    else if (t.dataset.vdel) { const [oi, vi] = t.dataset.vdel.split(":").map(Number); ed.options[oi].values.splice(vi, 1); }
    else return;
    renderOptions(); renderEdArt();
  });
  $$("[data-addopt]").forEach((b) => b.addEventListener("click", () => {
    const n = b.dataset.addopt; ed.options = ed.options || [];
    ed.options.push(n === "Color" ? { name: "Color", values: [{ label: "Negro", swatch: "#1f2024" }] } : { name: n, values: [{ label: n === "Capacidad" ? "256 GB" : "", delta: 0 }] });
    renderOptions(); renderEdArt();
  }));

  /* stock por variante */
  const combos = () => combosOf(ed);
  let edInv = null;
  function renderInv() {
    if (!ed.id) { $("#edInvWrap").hidden = true; return; }
    $("#edInvWrap").hidden = false;
    if (edInv === null || edInv.id !== ed.id) edInv = { id: ed.id, map: inv[ed.id] && Object.keys(inv[ed.id]).length ? { ...inv[ed.id] } : null };
    $("#edInvOn").checked = !!edInv.map;
    $("#edInvActions").hidden = false;
    if (!edInv.map) { $("#edInv").innerHTML = ""; return; }
    const res = reservedOf(ed.id);
    $("#edInv").innerHTML = combos().map((k) => `<label class="adm-inv__row"><span>${esc(k.replace(/\|/g, " · ") || "Unidades")}${res[k] ? ` <small class="adm-res">${res[k]} reservada${res[k] === 1 ? "" : "s"}</small>` : ""}</span><input class="adm-input" type="number" min="0" step="1" value="${+edInv.map[k] || 0}" data-inv="${esc(k)}" /></label>`).join("");
  }
  $("#edInvOn").addEventListener("change", (e) => { edInv.map = e.target.checked ? Object.fromEntries(combos().map((k) => [k, 0])) : null; renderInv(); });
  $("#edInv").addEventListener("input", (e) => { const t = e.target.closest("[data-inv]"); if (t) edInv.map[t.dataset.inv] = Math.max(0, Math.round(+t.value || 0)); });
  $("#edInvSave").addEventListener("click", async () => {
    const btn = $("#edInvSave"); btn.disabled = true;
    try {
      const map = edInv.map ? Object.fromEntries(combos().map((k) => [k, +edInv.map[k] || 0])) : null;
      await DB.inventory.set(ed.id, map);
      if (map) inv[ed.id] = map; else delete inv[ed.id];
      renderProducts(); toast(map ? "Stock guardado" : "Control de stock desactivado");
    } catch (err) { toast("No se pudo guardar el stock: " + err.message, "!"); }
    btn.disabled = false;
  });

  function renderSpecs() {
    $("#edSpecs").innerHTML = (ed.specs || []).map(([k, v], i) => `<div class="adm-opt__row"><input class="adm-input" value="${esc(k)}" data-sk="${i}" placeholder="Ej: Pantalla" aria-label="Característica" /><input class="adm-input" value="${esc(v)}" data-sv="${i}" placeholder='Ej: 6,3"' aria-label="Valor" /><button type="button" class="adm-x" data-sdel="${i}" aria-label="Quitar">✕</button></div>`).join("") || `<p class="adm-muted">Opcional. Se muestran en la ficha del producto y en el comparador de iPhone.</p>`;
  }
  $("#edSpecs").addEventListener("input", (e) => { const t = e.target; if (t.dataset.sk != null) ed.specs[+t.dataset.sk][0] = t.value; if (t.dataset.sv != null) ed.specs[+t.dataset.sv][1] = t.value; });
  $("#edSpecs").addEventListener("click", (e) => { const t = e.target.closest("[data-sdel]"); if (t) { ed.specs.splice(+t.dataset.sdel, 1); renderSpecs(); } });
  $("#edAddSpec").addEventListener("click", () => { ed.specs = ed.specs || []; ed.specs.push(["", ""]); renderSpecs(); });

  $("#edForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const name = $("#edName").value.trim(), price = +$("#edPrice").value;
    if (!name) { $("#edName").closest(".field").classList.add("is-error"); return; }
    delete ed.semilla; // ya lo editó el vendedor: no se pisa con el catálogo base
    Object.assign(ed, { name, cat: $("#edCat").value, price: price || 0, tag: $("#edTag").value.trim() || undefined, rank: +$("#edRank").value || 50, desc: $("#edDesc").value.trim(), stock: $("#edStock").checked, art: readArt(), image: $("#edImage").value.trim() || undefined });
    ed.options = (ed.options || []).map((o) => ({ ...o, values: o.values.filter((v) => v.label.trim()) })).filter((o) => o.name.trim() && o.values.length);
    ed.specs = (ed.specs || []).filter(([k, v]) => k.trim() && v.trim());
    if (!ed.specs.length) delete ed.specs;
    if (!ed.id) ed.id = uniqueId(slug(name));
    if (edIndex >= 0) data.products[edIndex] = ed; else data.products.push(ed);
    save(); renderProducts(); closeEditor(); toast("Producto guardado en el borrador");
  });
  $("#edDelete").addEventListener("click", () => {
    if (edIndex < 0) return;
    const btn = $("#edDelete");
    if (btn.dataset.confirm !== "1") { btn.dataset.confirm = "1"; btn.textContent = "¿Seguro? Tocá de nuevo para eliminar"; setTimeout(() => { btn.dataset.confirm = ""; btn.textContent = "Eliminar producto"; }, 3500); return; }
    const [removed] = data.products.splice(edIndex, 1);
    data.gifts = (data.gifts || []).filter((g) => g.pid !== removed.id);
    btn.dataset.confirm = ""; btn.textContent = "Eliminar producto";
    save(); renderProducts(); closeEditor(); toast(`${removed.name} eliminado`);
  });
  $("#newProduct").addEventListener("click", () => openEditor(-1));

  /* subir foto al repositorio */
  $("#edImageFile").addEventListener("change", async (e) => {
    const f = e.target.files[0]; e.target.value = ""; if (!f) return;
    if (f.size > 3e6) { toast("La foto pesa más de 3 MB. Achicala antes de subirla.", "!"); return; }
    if (live()) {
      toast("Subiendo foto…", "↑");
      try { const url = await DB.storage.upload(f, slug($("#edName").value || "producto")); $("#edImage").value = url; renderEdArt(); toast("Foto subida. Se ve en la web después de publicar."); }
      catch (err) { toast("No se pudo subir la foto: " + err.message, "!"); }
      return;
    }
    if (!gh.token) { toast("Conectá GitHub en la pestaña Cuenta y conexión para subir fotos", "!"); return; }
    const ext = (f.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "");
    const path = `assets/productos/${slug($("#edName").value || "producto")}-${Date.now().toString(36)}.${ext}`;
    toast("Subiendo foto…", "↑");
    try {
      const b64 = await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(",")[1]); r.onerror = rej; r.readAsDataURL(f); });
      await ghPut(path, b64, `Foto de producto: ${path}`, true);
      $("#edImage").value = path; renderEdArt();
      $("#edArt").innerHTML = `<img src="${URL.createObjectURL(f)}" alt="" class="art art--photo" />`;
      toast("Foto subida. Se ve en la web después de publicar.");
    } catch (err) { toast("No se pudo subir la foto: " + err.message, "!"); }
  });

  /* ---------- precios en masa ---------- */
  function bulkCalc(apply) {
    const cat = $("#bulkCat").value, pct = +$("#bulkPct").value || 0, step = +$("#bulkRound").value, opts = $("#bulkOpts").checked;
    const round = (n) => Math.round(Math.round((n * (1 + pct / 100)) / step) * step * 100) / 100;
    const list = data.products.filter((p) => !cat || p.cat === cat);
    if (apply) list.forEach((p) => { p.price = round(p.price); if (opts) (p.options || []).forEach((o) => o.values.forEach((v) => { if (v.delta) v.delta = round(v.delta); })); });
    return list;
  }
  function renderBulk() {
    const list = bulkCalc(false), pct = +$("#bulkPct").value || 0, step = +$("#bulkRound").value;
    const ex = list.slice(0, 3).map((p) => `${esc(p.name)}: ${usd(p.price)} → <b>${usd(Math.round(Math.round((p.price * (1 + pct / 100)) / step) * step * 100) / 100)}</b>`).join("<br/>");
    $("#bulkPreview").innerHTML = `Se van a modificar <b>${list.length}</b> productos.${ex ? "<br/>" + ex + (list.length > 3 ? "<br/>…" : "") : ""}`;
  }
  ["#bulkCat", "#bulkPct", "#bulkRound"].forEach((s) => $(s).addEventListener("input", renderBulk));
  $("#bulkApply").addEventListener("click", () => { const n = bulkCalc(true).length; save(); renderProducts(); renderBulk(); toast(`Precios actualizados en ${n} productos`); });

  /* ---------- dólar ---------- */
  function renderDolar() {
    const d = (data.config.dolar = data.config.dolar || { fuente: "blue", tipo: "venta", ajustePct: 0, manual: 1480 });
    $("#dFuente").value = d.fuente; $("#dTipo").value = d.tipo || "venta"; $("#dAjuste").value = d.ajustePct || 0; $("#dManual").value = d.manual || "";
    $("#dManual").closest(".field").style.opacity = d.fuente === "manual" ? 1 : 0.5;
    $("#dResult").innerHTML = `<small>Cotización que ve el cliente</small>$ ${Math.round(rate()).toLocaleString("es-AR")}<small>Ej: un iPhone de USD 1.450 = ${ars(1450)}</small>`;
    const names = { blue: "Blue", oficial: "Oficial", bolsa: "MEP", tarjeta: "Tarjeta" };
    $("#dRates").innerHTML = dolar ? Object.keys(names).filter((k) => dolar[k]).map((k) => `<div class="${k === d.fuente ? "is-on" : ""}"><span>${names[k]}</span><b>$ ${(+dolar[k].venta).toLocaleString("es-AR")}</b><small>compra $ ${(+dolar[k].compra).toLocaleString("es-AR")}</small></div>`).join("") : "<p class='adm-muted'>Todavía no hay cotización guardada.</p>";
    $("#dUpdated").textContent = dolar && dolar.actualizado ? `Última actualización: ${new Date(dolar.actualizado).toLocaleString("es-AR")} (${dolar.fuente || "dolarapi.com"})` : "";
  }
  $("#dFuente").addEventListener("change", (e) => { data.config.dolar.fuente = e.target.value; save(); renderDolar(); renderProducts(); });
  $("#dTipo").addEventListener("change", (e) => { data.config.dolar.tipo = e.target.value; save(); renderDolar(); renderProducts(); });
  $("#dAjuste").addEventListener("input", (e) => { data.config.dolar.ajustePct = +e.target.value || 0; save(); renderDolar(); });
  $("#dManual").addEventListener("input", (e) => { data.config.dolar.manual = +e.target.value || 0; save(); renderDolar(); });
  async function fetchLive() {
    const list = await (await fetch("https://dolarapi.com/v1/dolares", { cache: "no-store" })).json();
    const nd = { actualizado: new Date().toISOString(), fuente: "dolarapi.com (actualizado desde el panel)" };
    list.forEach((x) => { if (["blue", "oficial", "bolsa", "tarjeta"].includes(x.casa)) nd[x.casa] = { compra: x.compra, venta: x.venta }; });
    if (!nd.blue) throw new Error("respuesta vacía");
    return nd;
  }
  $("#dLive").addEventListener("click", async () => {
    $("#dMsg").textContent = "Consultando…";
    try { dolar = await fetchLive(); renderDolar(); renderProducts(); $("#dMsg").textContent = "Mostrando la cotización en vivo (todavía no se guardó en la web). Tocá Actualizar ahora para aplicarla."; }
    catch { $("#dMsg").textContent = "No se pudo consultar en vivo. Probá de nuevo en un rato."; }
  });
  $("#dRun").addEventListener("click", async () => {
    const btn = $("#dRun"); btn.disabled = true; $("#dMsg").textContent = "Consultando y guardando…";
    try {
      const nd = await fetchLive();
      if (live()) { await DB.dolar.save(nd); $("#dMsg").textContent = "Listo. La web ya muestra la cotización nueva."; }
      else if (gh.token) { await ghPut("data/dolar.json", JSON.stringify(nd, null, 1) + "\n", "Dólar actualizado desde el panel"); $("#dMsg").textContent = "Listo. En uno o dos minutos la web tiene la cotización nueva."; }
      else { await DB.dolar.save(nd); $("#dMsg").textContent = "Modo demo: la cotización nueva se ve solo en este navegador."; }
      dolar = nd; renderDolar(); renderProducts();
    } catch (err) { $("#dMsg").textContent = "No se pudo actualizar: " + err.message; }
    btn.disabled = false;
  });

  /* ---------- ajustes ---------- */
  function renderConfig() {
    const c = data.config;
    const neg = c.negocio || {};
    $$("[data-neg]").forEach((inp) => (inp.value = neg[inp.dataset.neg] || ""));
    renderCanje();
    $("#cWhatsapp").value = c.whatsapp || ""; $("#cInstagram").value = c.instagram || ""; $("#cFree").value = c.freeShippingUSD ?? 0;
    const env = c.envios || {};
    $("#cShip").innerHTML = [["__resto", "Resto del país", env.resto]].concat(OC_PROVS.map((pv) => [pv, pv, (env.provincias || {})[pv]]))
      .map(([k, label, v]) => `<label class="adm-ship__row ${k === "__resto" ? "is-main" : ""}"><span>${esc(label)}</span><input class="adm-input" type="number" min="0" step="0.5" value="${v ?? ""}" placeholder="${k === "__resto" ? "ej. 25" : "resto"}" data-ship="${esc(k)}" /></label>`).join("");
    $("#cPlans").innerHTML = Object.entries(c.plans || { 1: 0 }).map(([q, k]) => `<div class="adm-opt__row"><input class="adm-input" type="number" min="1" value="${q}" data-pq="${q}" aria-label="Cuotas" /><span class="adm-muted">cuotas con</span><input class="adm-input" type="number" step="0.5" value="${Math.round(k * 1000) / 10}" data-pk="${q}" aria-label="Recargo" /><span class="adm-muted">% de recargo</span>${q === "1" ? "" : `<button type="button" class="adm-x" data-pdel="${q}" aria-label="Quitar">✕</button>`}</div>`).join("");
  }
  /* Plan Canje */
  function renderCanje() {
    const t = data.config.canje || [];
    $("#cCanje").innerHTML = t.map((r, i) => `<div class="adm-opt__row"><input class="adm-input" data-cj="${i}" data-k="modelo" value="${esc(r.modelo || "")}" placeholder="iPhone 17 Pro" aria-label="Modelo que entrega" /><span class="adm-muted">+USD</span><input class="adm-input" type="number" min="0" step="10" data-cj="${i}" data-k="diff" value="${r.diff ?? ""}" aria-label="Diferencia en USD" /><input class="adm-input" data-cj="${i}" data-k="a" value="${esc(r.a || "")}" placeholder="Se lleva (opcional)" aria-label="Se lleva" /><button type="button" class="adm-x" data-cjdel="${i}" aria-label="Quitar">✕</button></div>`).join("") || `<p class="adm-muted">Sin modelos cargados.</p>`;
  }
  $("#cCanje").addEventListener("input", (e) => { const t = e.target.closest("[data-cj]"); if (!t) return; const r = data.config.canje[+t.dataset.cj]; r[t.dataset.k] = t.dataset.k === "diff" ? Math.max(0, +t.value || 0) : t.value.trim(); save(); });
  $("#cCanje").addEventListener("click", (e) => { const b = e.target.closest("[data-cjdel]"); if (!b) return; data.config.canje.splice(+b.dataset.cjdel, 1); save(); renderCanje(); });
  $("#cCanjeAdd").addEventListener("click", () => { (data.config.canje = data.config.canje || []).push({ modelo: "", diff: 0, a: "" }); save(); renderCanje(); const ins = $$("#cCanje [data-k=modelo]"); ins[ins.length - 1].focus(); });
  $$("[data-neg]").forEach((inp) => inp.addEventListener("input", () => { data.config.negocio = data.config.negocio || {}; data.config.negocio[inp.dataset.neg] = inp.value.trim(); save(); }));
  $("#cShip").addEventListener("input", (e) => {
    const t = e.target.closest("[data-ship]"); if (!t) return;
    const env = (data.config.envios = data.config.envios || { provincias: {} }); env.provincias = env.provincias || {};
    const v = t.value === "" ? undefined : Math.max(0, +t.value || 0);
    if (t.dataset.ship === "__resto") { if (v === undefined) delete env.resto; else env.resto = v; }
    else { if (v === undefined) delete env.provincias[t.dataset.ship]; else env.provincias[t.dataset.ship] = v; }
    save();
  });
  $("#cWhatsapp").addEventListener("input", (e) => { data.config.whatsapp = e.target.value.replace(/\D/g, ""); save(); });
  $("#cInstagram").addEventListener("input", (e) => { data.config.instagram = e.target.value.replace(/^@/, "").trim(); save(); });
  $("#cFree").addEventListener("input", (e) => { data.config.freeShippingUSD = +e.target.value || 0; save(); });
  $("#cPlans").addEventListener("change", (e) => {
    const t = e.target, plans = data.config.plans;
    if (t.dataset.pk) plans[t.dataset.pk] = (+t.value || 0) / 100;
    if (t.dataset.pq) { const v = plans[t.dataset.pq]; delete plans[t.dataset.pq]; plans[String(Math.max(1, +t.value || 1))] = v; renderConfig(); }
    save();
  });
  $("#cPlans").addEventListener("click", (e) => { const t = e.target.closest("[data-pdel]"); if (t) { delete data.config.plans[t.dataset.pdel]; save(); renderConfig(); } });
  $("#cAddPlan").addEventListener("click", () => { let q = 18; while (data.config.plans[q]) q += 6; data.config.plans[q] = 0.4; save(); renderConfig(); });

  /* ---------- GitHub ---------- */
  function renderGh() { $("#gOwner").value = gh.owner; $("#gRepo").value = gh.repo; $("#gBranch").value = gh.branch; $("#gToken").value = gh.token ? "••••••••••••" : ""; }
  async function ghApi(path, opts = {}) {
    const r = await fetch(`https://api.github.com/repos/${gh.owner}/${gh.repo}/${path}`, {
      ...opts, headers: { Accept: "application/vnd.github+json", Authorization: `Bearer ${gh.token}`, "X-GitHub-Api-Version": "2022-11-28", ...(opts.headers || {}) },
    });
    if (!r.ok) { let m = r.status + ""; try { m = (await r.json()).message || m; } catch { /* */ } throw new Error(m); }
    return r.status === 204 ? null : r.json();
  }
  async function ghPut(path, content, message, isBase64) {
    let sha;
    try { sha = (await ghApi(`contents/${path}?ref=${encodeURIComponent(gh.branch)}`)).sha; } catch { sha = undefined; }
    let b64 = content;
    if (!isBase64) { const bytes = new TextEncoder().encode(content); let bin = ""; for (let i = 0; i < bytes.length; i += 8192) bin += String.fromCharCode(...bytes.subarray(i, i + 8192)); b64 = btoa(bin); }
    return ghApi(`contents/${path}`, { method: "PUT", body: JSON.stringify({ message, content: b64, branch: gh.branch, ...(sha ? { sha } : {}) }) });
  }
  $("#gSave").addEventListener("click", async () => {
    gh.owner = $("#gOwner").value.trim(); gh.repo = $("#gRepo").value.trim(); gh.branch = $("#gBranch").value.trim() || "main";
    const tv = $("#gToken").value.trim(); if (tv && !tv.startsWith("•")) gh.token = tv;
    ls.set("gh", gh); $("#gMsg").textContent = "Probando…";
    try { const r = await ghApi(""); $("#gMsg").textContent = `Conectado a ${r.full_name}. Ya podés publicar.`; renderGh(); }
    catch (err) { $("#gMsg").textContent = "No se pudo conectar: " + err.message; }
  });
  $("#gForget").addEventListener("click", () => { gh.token = ""; ls.set("gh", gh); renderGh(); $("#gMsg").textContent = "Llave borrada de este navegador."; });

  /* ---------- publicar / exportar ---------- */
  $("#publishBtn").addEventListener("click", async () => {
    if (!dirty) { toast("No hay cambios para publicar"); return; }
    if (live()) {
      const btn = $("#publishBtn"); btn.disabled = true; btn.textContent = "Publicando…";
      try { data.actualizado = new Date().toISOString().slice(0, 10); await DB.catalog.save(data); dbEmpty = false; published = structuredClone(data); save(); toast("¡Publicado! Los clientes ya ven los cambios."); }
      catch (err) { toast("No se pudo publicar: " + err.message, "!"); }
      btn.disabled = false; btn.textContent = "Publicar en la web";
      return;
    }
    if (!gh.token) { toast("Primero conectá GitHub (pestaña Cuenta y conexión), o descargá la copia y subila a mano", "!"); $('[data-tab="github"]').click(); return; }
    const btn = $("#publishBtn"); btn.disabled = true; btn.textContent = "Publicando…";
    try {
      data.actualizado = new Date().toISOString().slice(0, 10);
      await ghPut("data/catalog.json", JSON.stringify(data, null, 1) + "\n", `Catálogo actualizado desde el panel (${new Date().toLocaleString("es-AR")})`);
      published = structuredClone(data); save();
      toast("¡Publicado! La web se actualiza en 1 o 2 minutos.");
    } catch (err) { toast("No se pudo publicar: " + err.message, "!"); }
    btn.disabled = false; btn.textContent = "Publicar en la web";
  });
  $("#exportBtn").addEventListener("click", () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 1)], { type: "application/json" }));
    a.download = "catalog.json"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });
  $("#importFile").addEventListener("change", async (e) => {
    const f = e.target.files[0]; e.target.value = ""; if (!f) return;
    try { const j = JSON.parse(await f.text()); if (!Array.isArray(j.products) || !j.config) throw new Error("formato"); data = j; save(); renderAll(); toast("Copia importada. Revisala y publicá."); }
    catch { toast("Ese archivo no es una copia válida del catálogo", "!"); }
  });
  $("#discardBtn").addEventListener("click", (e) => {
    const b = e.currentTarget;
    if (!dirty) { toast("No hay cambios para descartar"); return; }
    if (b.dataset.confirm !== "1") { b.dataset.confirm = "1"; b.textContent = "Tocá de nuevo para confirmar"; setTimeout(() => { b.dataset.confirm = ""; b.textContent = "Descartar cambios"; }, 3500); return; }
    data = structuredClone(published); b.dataset.confirm = ""; b.textContent = "Descartar cambios"; save(); renderAll(); toast("Volviste a la versión publicada");
  });

  window.ADM = { data: () => data, rate, toast, artOf, esc, ls, CATS, usd, ars, DB };
  load().then(() => window.dispatchEvent(new Event("adm:ready")));
})();
