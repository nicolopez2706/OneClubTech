/* One Club · acceso a datos (cuentas, pedidos, catálogo, clientes).
 *
 * Dos modos con la misma interfaz (window.DB):
 *  - "supabase": base de datos real (Postgres + Auth de Supabase). Se activa completando js/config.js.
 *  - "demo": todo queda en el navegador (localStorage). Sirve para mostrar la web sin configurar nada.
 *
 * Formato de un pedido/venta dentro de la web:
 *  { id: "OC-XXXXX", fecha: "AAAA-MM-DD", cliente, email, tel, dni, userId, promos, items: [{id, name, cat, opts[], qty, price}],
 *    total, pago, entrega, direccion, estado, canal, demo } */
(function () {
  "use strict";
  const cfg = window.OC_CONFIG || {};
  const ls = {
    get(k, d) { try { const v = localStorage.getItem("oc_" + k); return v ? JSON.parse(v) : d; } catch { return d; } },
    set(k, v) { try { v == null ? localStorage.removeItem("oc_" + k) : localStorage.setItem("oc_" + k, JSON.stringify(v)); } catch { /* */ } },
  };
  const listeners = new Set();
  const emit = () => listeners.forEach((fn) => { try { fn(DB.user); } catch (e) { console.error(e); } });
  const localDate = (d) => { const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`; };
  const newCode = () => "OC-" + Array.from(crypto.getRandomValues(new Uint8Array(5)), (b) => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[b % 32]).join("");
  let products = [];

  let catalogCfg = {};
  const vkey = (opts) => (opts || []).join("|");
  // Costo de envío (mismo cálculo que hace la base en crear_pedido).
  function shippingCost(subtotal, entrega, provincia) {
    if (entrega !== "Envío a domicilio") return 0;
    const free = +catalogCfg.freeShippingUSD || 0;
    if (free && subtotal >= free) return 0;
    const e = catalogCfg.envios || {};
    const v = e.provincias && provincia in e.provincias ? e.provincias[provincia] : e.resto;
    return +v || 0;
  }

  // Precio de una línea según el catálogo (mismo cálculo que hace la base en crear_pedido).
  function priceLine(it) {
    const p = products.find((x) => x.id === it.id);
    if (!p) throw new Error("Ese producto ya no está disponible");
    if (p.stock === false) throw new Error(`${p.name} está sin stock`);
    const sel = it.opts || [];
    let price = +p.price || 0; const chosen = [];
    (p.options || []).forEach((o) => { const v = o.values.find((x) => sel.includes(x.label)) || o.values[0]; price += +v.delta || 0; chosen.push(v.label); });
    return { id: p.id, name: p.name, cat: p.cat, opts: chosen, qty: Math.max(1, Math.min(10, +it.qty || 1)), price };
  }

  const ERR = [
    [/invalid login credentials/i, "El mail o la contraseña no coinciden."],
    [/email not confirmed/i, "Todavía no confirmaste tu mail. Revisá tu casilla (y la carpeta de spam)."],
    [/already registered|already exists/i, "Ya hay una cuenta con ese mail. Probá ingresar o recuperar la contraseña."],
    [/at least 6|password should/i, "La contraseña tiene que tener al menos 8 caracteres."],
    [/rate limit|too many/i, "Hiciste muchos intentos seguidos. Esperá un minuto y probá de nuevo."],
    [/failed to fetch|network/i, "No hay conexión. Revisá internet y probá de nuevo."],
  ];
  const nice = (e) => { const m = (e && (e.message || e.error_description)) || String(e); const hit = ERR.find(([re]) => re.test(m)); return new Error(hit ? hit[1] : m); };

  const DB = (window.DB = {
    mode: cfg.supabaseUrl && cfg.supabaseAnonKey ? "supabase" : "demo",
    user: null,          // { id, email, nombre, apellido, dni, telefono, ciudad, acepta_promos }
    recovery: false,     // true si llegó desde el mail de "olvidé mi contraseña"
    onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    setProducts(list, config) { products = list || []; if (config) catalogCfg = config; },
    shippingCost: (...a) => shippingCost(...a),
    vkey,
    nice,
  });

  /* ═════════════════════════ MODO DEMO ═════════════════════════ */
  async function sha(text) {
    try { const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)); return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join(""); }
    catch { return "h" + [...text].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 7); }
  }
  function demoInv() {
    let inv = ls.get("demo_inv", null);
    if (!inv) {
      // Stock de ejemplo para dos iPhone, para ver cómo funciona el control por variante.
      inv = {};
      let seed = 4242; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      ["ip18p", "ip18pm"].forEach((id) => {
        const p = products.find((x) => x.id === id); if (!p) return;
        const [cap, col] = [(p.options || [])[0], (p.options || [])[1]]; if (!cap || !col) return;
        inv[id] = {};
        cap.values.forEach((c) => col.values.forEach((k) => { inv[id][c.label + "|" + k.label] = Math.floor(r() * 7); }));
      });
      if (products.length) ls.set("demo_inv", inv);
    }
    return inv;
  }
  // Igual que en la base: pendiente reserva; confirmado, enviado y entregado descuentan; cancelado devuelve.
  const RESERVA = ["pendiente"], DESCUENTA = ["confirmado", "enviado", "entregado"];
  function demoAvailable() {
    const inv = JSON.parse(JSON.stringify(demoInv()));
    demo.sales().forEach((s) => { if (s.demo || !RESERVA.includes(s.estado)) return; (s.items || []).forEach((it) => { const m = inv[it.id]; const k = vkey(it.opts); if (m && k in m) m[k] = Math.max(0, m[k] - (+it.qty || 1)); }); });
    return inv;
  }
  function demoMove(items, sign) {
    const inv = demoInv();
    (items || []).forEach((it) => { const m = inv[it.id]; const k = vkey(it.opts); if (m && k in m) m[k] = Math.max(0, m[k] + sign * (+it.qty || 1)); });
    ls.set("demo_inv", inv);
  }
  // En la demo no se mandan mails: quedan anotados para ver qué se hubiera mandado.
  function demoMail(para, asunto, tipo) {
    const c = ls.get("demo_mailcfg", {});
    const on = { pedido: c.pedido_recibido !== false, enviado: c.pedido_enviado !== false, stock: c.stock_vuelve !== false, prueba: true }[tipo];
    if (!on) return false;
    const ok = !!(c.remitente && c.api_key);
    ls.set("demo_mails", [{ id: Date.now() + Math.random(), para, asunto, tipo, estado: ok ? "enviado" : "sin configurar", detalle: ok ? "Demo: no sale de verdad" : "Completá remitente y clave", creado: new Date().toISOString() }, ...ls.get("demo_mails", [])].slice(0, 200));
    return ok;
  }
  function demoNotify(id) {
    const inv = demoAvailable()[id], p = products.find((x) => x.id === id);
    if (!p || p.stock === false) return;
    const all = ls.get("demo_alerts", []);
    all.forEach((a) => {
      if (a.producto !== id || a.avisado) return;
      const ok = !inv || Object.entries(inv).some(([k, n]) => n > 0 && (!a.variante || k === a.variante));
      if (ok && demoMail(a.email, `Volvió el ${p.name}${a.variante ? ` (${a.variante.split("|").join(", ")})` : ""}`, "stock")) a.avisado = new Date().toISOString();
    });
    ls.set("demo_alerts", all);
  }
  function demoReviews() {
    let r = ls.get("demo_reviews", null);
    if (!r) {
      const d = (n) => new Date(Date.now() - n * 864e5).toISOString();
      r = [
        { id: 1, producto: "ip18p", nombre: "Lucía G.", estrellas: 5, texto: "Llegó al otro día, sellado y con la factura. Súper atentos por WhatsApp.", creado: d(6) },
        { id: 2, producto: "ip18p", nombre: "Martín S.", estrellas: 5, texto: "Entregué mi 15 Pro con el Plan Canje y me lo tomaron a buen precio.", creado: d(19) },
        { id: 3, producto: "ip18p", nombre: "Camila R.", estrellas: 4, texto: "Todo perfecto, solo tardaron un poco en confirmar el pago.", creado: d(33) },
        { id: 4, producto: "ip18pm", nombre: "Franco D.", estrellas: 5, texto: "Impecable. Retiré en el local de Villa Allende y me ayudaron a pasar todo del teléfono viejo.", creado: d(11) },
        { id: 5, producto: "app3", nombre: "Julieta T.", estrellas: 5, texto: "Originales, se conectaron al toque con el iPhone.", creado: d(8) },
      ].map((x) => ({ ...x, visible: true, demo: true, userId: null }));
      ls.set("demo_reviews", r);
    }
    return r;
  }
  const demo = {
    users: () => ls.get("demo_users", []),
    saveUsers: (u) => ls.set("demo_users", u),
    sales() { let s = ls.get("sales3", null); if (!s) { s = products.length ? demoSeed() : []; if (products.length) ls.set("sales3", s); } return s; },
    saveSales: (s) => ls.set("sales3", s),
  };
  const pub = (u) => { if (!u) return null; const { hash, ...rest } = u; return rest; };

  const demoApi = {
    async init() { DB.user = pub(demo.users().find((u) => u.id === ls.get("demo_session", null))); },
    auth: {
      async signUp(d) {
        const email = d.email.trim().toLowerCase();
        if (demo.users().some((u) => u.email === email)) throw nice("already registered");
        const u = { id: "u" + Date.now().toString(36), email, hash: await sha(email + d.password), nombre: d.nombre, apellido: d.apellido, dni: d.dni, telefono: d.telefono, ciudad: d.ciudad || "", acepta_promos: !!d.acepta_promos, created_at: new Date().toISOString() };
        demo.saveUsers([...demo.users(), u]); ls.set("demo_session", u.id); DB.user = pub(u); emit();
        return { needsConfirm: false };
      },
      async signIn(email, password) {
        email = email.trim().toLowerCase();
        const u = demo.users().find((x) => x.email === email);
        if (!u || u.hash !== (await sha(email + password))) throw nice("invalid login credentials");
        ls.set("demo_session", u.id); DB.user = pub(u); emit();
      },
      async signOut() { ls.set("demo_session", null); DB.user = null; emit(); },
      async resetPassword(email) {
        // En la demo no se mandan mails: se habilita el cambio de clave en el mismo navegador.
        const u = demo.users().find((x) => x.email === email.trim().toLowerCase());
        if (u) { ls.set("demo_reset", u.id); }
        return { demoLink: u ? "cuenta.html?reset=demo" : null };
      },
      async updatePassword(pw) {
        const id = (DB.user && DB.user.id) || ls.get("demo_reset", null);
        const users = demo.users(), u = users.find((x) => x.id === id);
        if (!u) throw new Error("El enlace venció. Pedí uno nuevo.");
        u.hash = await sha(u.email + pw); demo.saveUsers(users); ls.set("demo_reset", null);
        ls.set("demo_session", u.id); DB.user = pub(u); DB.recovery = false; emit();
      },
    },
    profile: {
      async update(d) {
        const users = demo.users(), u = users.find((x) => x.id === DB.user.id);
        Object.assign(u, { nombre: d.nombre, apellido: d.apellido, dni: d.dni, telefono: d.telefono, ciudad: d.ciudad, acepta_promos: !!d.acepta_promos });
        demo.saveUsers(users); DB.user = pub(u); emit();
      },
    },
    catalog: { async get() { return null; }, async save() { throw new Error("demo"); } },
    orders: {
      async create({ items, contacto, entrega, direccion, pago, provincia }) {
        const lines = items.map(priceLine);
        const inv = demoAvailable();
        lines.forEach((l) => {
          const m = inv[l.id]; if (!m) return;
          const d = m[vkey(l.opts)] || 0;
          if (d < l.qty) throw new Error(d ? `De ${l.name} (${l.opts.join(", ")}) quedan ${d}` : `${l.name} (${l.opts.join(", ")}) se quedó sin stock`);
        });
        const sub = lines.reduce((s, l) => s + l.price * l.qty, 0), envio = shippingCost(sub, entrega, provincia);
        const u = DB.user || {};
        const sale = {
          id: newCode(), fecha: localDate(Date.now()), creado: new Date().toISOString(),
          cliente: contacto.nombre || `${u.nombre || ""} ${u.apellido || ""}`.trim(), email: (contacto.email || u.email || "").toLowerCase(), tel: contacto.telefono || u.telefono || "",
          dni: contacto.dni || u.dni || "", userId: u.id || null, promos: !!(contacto.acepta_promos || u.acepta_promos),
          items: lines, total: sub + envio, envio, provincia: provincia || "", pago, entrega, direccion: direccion || "", estado: "pendiente", canal: "web",
        };
        demo.saveSales([sale, ...demo.sales()]);
        if (sale.email) demoMail(sale.email, `Recibimos tu pedido ${sale.id}`, "pedido");
        return { code: sale.id, total: sale.total, envio, items: lines };
      },
      async mine() { if (!DB.user) return []; const me = DB.user; return demo.sales().filter((s) => s.estado !== "borrado" && (s.userId === me.id || (s.email && s.email === me.email))); },
      async list() { return demo.sales(); },
      async add(sale) { const all = demo.sales(); if (all.some((s) => s.id === sale.id)) throw new Error("Ya hay una venta con ese código"); demo.saveSales([sale, ...all]); if (DESCUENTA.includes(sale.estado)) demoMove(sale.items, -1); return sale; },
      async update(id, patch) {
        const all = demo.sales(); const s = all.find((x) => x.id === id);
        if (s && !s.demo && patch.estado && patch.estado !== s.estado) { const a = DESCUENTA.includes(s.estado), b = DESCUENTA.includes(patch.estado); if (!a && b) demoMove(s.items, -1); else if (a && !b) demoMove(s.items, 1); }
        const freed = s && !s.demo && ["cancelado", "borrado"].includes(patch.estado) && s.estado !== patch.estado;
        if (s && patch.estado === "enviado" && s.estado !== "enviado" && s.email && !s.demo) demoMail(s.email, /^retiro/i.test(s.entrega || "") ? `Tu pedido ${s.id} está listo para retirar` : `Tu pedido ${s.id} está en camino`, "enviado");
        if (s && ["cancelado", "borrado"].includes(patch.estado) && s.estado !== patch.estado) s.estadoPrevio = s.estado;
        if (s && s.estado === "cancelado" && patch.estado && !["cancelado", "borrado"].includes(patch.estado)) s.motivo = "";
        if (s && s.estado === "borrado" && patch.estado && patch.estado !== "borrado") s.motivoBorrado = "";
        if (s) Object.assign(s, patch); demo.saveSales(all);
        if (freed) [...new Set(s.items.map((it) => it.id))].forEach(demoNotify);
        return s;
      },
      async remove(id, motivo) { return demoApi.orders.update(id, { estado: "borrado", motivoBorrado: motivo || "" }); },
      async clearDemo() { demo.saveSales(demo.sales().filter((s) => !s.demo)); ls.set("demo_profiles_off", true); ls.set("demo_reviews", demoReviews().filter((r) => !r.demo)); },
    },
    customers: {
      async list() {
        const real = demo.users().map((u) => ({ ...pub(u), cuenta: true }));
        const seeded = ls.get("demo_profiles_off", false) ? [] : demoProfiles().map((p) => ({ ...p, cuenta: true, demo: true }));
        return [...real, ...seeded];
      },
    },
    admin: {
      async signIn() { return true; },
      async isAdmin() { return true; },
      async signOut() {},
      // Demo: lista de administradores en este navegador
      async list() { return ls.get("demo_admins", [{ user_id: "demo-yo", email: "vos@oneclub.com.ar", nombre: "Vos", creado: new Date().toISOString(), yo: true }]); },
      async add(email) {
        const e = String(email || "").trim().toLowerCase();
        if (!/^\S+@\S+\.\S+$/.test(e)) throw new Error("Escribí un mail válido.");
        const l = await demoApi.admin.list(); if (l.some((a) => a.email === e)) return e;
        const p = demoProfiles().find((x) => (x.email || "").toLowerCase() === e);
        l.push({ user_id: "demo-" + Date.now(), email: e, nombre: p ? `${p.nombre || ""} ${p.apellido || ""}`.trim() : "", creado: new Date().toISOString() });
        ls.set("demo_admins", l); return e;
      },
      async remove(id) {
        const l = await demoApi.admin.list(); const a = l.find((x) => x.user_id === id);
        if (a && a.yo) throw new Error("No podés sacarte el acceso a vos mismo.");
        if (l.length <= 1) throw new Error("Tiene que quedar al menos un administrador.");
        ls.set("demo_admins", l.filter((x) => x.user_id !== id));
      },
    },
    storage: { async upload() { throw new Error("demo"); } },
    dolar: { async get() { return ls.get("demo_dolar", null); }, async save(d) { ls.set("demo_dolar", d); } },
    inventory: {
      async all() { return demoInv(); },
      async available() { return demoAvailable(); },
      async set(id, map) { const inv = demoInv(); if (map) inv[id] = map; else delete inv[id]; ls.set("demo_inv", inv); demoNotify(id); },
    },
    reviews: {
      async list(producto) { return demoReviews().filter((r) => r.producto === producto && r.visible).sort((a, b) => b.creado.localeCompare(a.creado)); },
      async all() { return demoReviews().sort((a, b) => b.creado.localeCompare(a.creado)); },
      async create(producto, estrellas, texto) {
        if (!DB.user) throw new Error("Ingresá con tu cuenta para opinar");
        const mine = await demoApi.orders.mine();
        if (!mine.some((o) => ["confirmado", "enviado", "entregado"].includes(o.estado) && o.items.some((it) => it.id === producto))) throw new Error("Solo pueden opinar quienes compraron este producto en One Club");
        const all = demoReviews().filter((r) => !(r.producto === producto && r.userId === DB.user.id));
        const nombre = `${DB.user.nombre || ""} ${DB.user.apellido ? DB.user.apellido[0] + "." : ""}`.trim() || "Cliente de One Club";
        all.push({ id: Date.now(), producto, userId: DB.user.id, nombre, estrellas, texto: String(texto || "").slice(0, 1000), visible: true, creado: new Date().toISOString() });
        ls.set("demo_reviews", all);
      },
      async setVisible(id, visible) { const all = demoReviews(); const r = all.find((x) => x.id === id); if (r) r.visible = visible; ls.set("demo_reviews", all); },
      async remove(id) { ls.set("demo_reviews", demoReviews().filter((x) => x.id !== id)); },
    },
    stockAlerts: {
      async create(email, producto, variante) {
        email = String(email || "").trim().toLowerCase();
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error("Revisá el mail");
        const all = ls.get("demo_alerts", []).filter((a) => !(a.email === email && a.producto === producto && a.variante === (variante || "")));
        all.push({ id: Date.now(), email, producto, variante: variante || "", creado: new Date().toISOString(), avisado: null });
        ls.set("demo_alerts", all);
      },
      async list() { return ls.get("demo_alerts", []); },
      async remove(id) { ls.set("demo_alerts", ls.get("demo_alerts", []).filter((a) => a.id !== id)); },
    },
    mail: {
      async getConfig() { return { remitente: "", api_key: "", responder_a: "", sitio: "", pedido_recibido: true, pedido_enviado: true, stock_vuelve: true, ...ls.get("demo_mailcfg", {}) }; },
      async saveConfig(c) { ls.set("demo_mailcfg", c); },
      async log() { return ls.get("demo_mails", []); },
      async test(para) { return demoMail(para, "Prueba de mails de One Club", "prueba"); },
    },
    requests: {
      async create(d) {
        const r = { code: newCode().replace("OC-", "AR-"), creado: new Date().toISOString(), estado: "nueva", ...d };
        ls.set("demo_requests", [r, ...ls.get("demo_requests", [])]);
        return { code: r.code };
      },
      async list() { return ls.get("demo_requests", []); },
      async update(code, estado) { const all = ls.get("demo_requests", []); const r = all.find((x) => x.code === code); if (r) r.estado = estado; ls.set("demo_requests", all); },
    },
  };

  /* ═════════════════════════ SUPABASE ═════════════════════════ */
  let sb = null;
  const loadScript = (src) => new Promise((res, rej) => { const s = document.createElement("script"); s.src = src; s.onload = res; s.onerror = () => rej(new Error("No se pudo cargar " + src)); document.head.appendChild(s); });
  const unwrap = ({ data, error }) => { if (error) throw nice(error); return data; };
  const fromRow = (r) => ({
    id: r.code, dbId: r.id, fecha: localDate(r.created_at), creado: r.created_at, cliente: r.nombre, email: r.email || "", tel: r.telefono || "", dni: r.dni || "",
    userId: r.user_id, promos: r.acepta_promos, items: r.items || [], total: +r.total_usd, pago: r.pago || "", entrega: r.entrega || "", direccion: r.direccion || "",
    estado: r.estado, canal: r.canal, notas: r.notas || "", envio: +r.envio_usd || 0, provincia: r.provincia || "",
    motivo: r.motivo_cancelacion || "", estadoPrevio: r.estado_previo || "", motivoBorrado: r.motivo_borrado || "", 
  });
  async function loadProfile(session) {
    if (!session) { DB.user = null; return; }
    let { data, error } = await sb.from("profiles").select("*").eq("id", session.user.id).maybeSingle();
    if (!data && !error) {
      // Cuenta creada antes de que existieran las tablas: se crea el perfil con los datos del registro.
      const m = session.user.user_metadata || {};
      const row = { id: session.user.id, email: session.user.email, nombre: m.nombre || "", apellido: m.apellido || "", dni: m.dni || null, telefono: m.telefono || null, ciudad: m.ciudad || null, acepta_promos: !!m.acepta_promos };
      const r = await sb.from("profiles").insert(row).select().maybeSingle();
      data = r.data || row;
    }
    DB.user = { ...(data || {}), id: session.user.id, email: session.user.email };
  }
  const here = (page) => new URL(page, location.href).href.split("#")[0];

  const supaApi = {
    async init() {
      if (!window.supabase) await loadScript("js/vendor/supabase.js");
      sb = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
      DB.client = sb;
      sb.auth.onAuthStateChange((event, session) => {
        if (event === "PASSWORD_RECOVERY") DB.recovery = true;
        // Se difiere para no bloquear el cliente de Supabase dentro del callback.
        setTimeout(async () => {
          if (event === "SIGNED_IN") sb.rpc("vincular_pedidos").then(() => {}, () => {});
          if (["SIGNED_IN", "SIGNED_OUT", "USER_UPDATED", "PASSWORD_RECOVERY", "TOKEN_REFRESHED"].includes(event)) { await loadProfile(session); emit(); }
        }, 0);
      });
      const { data } = await sb.auth.getSession();
      await loadProfile(data.session);
    },
    auth: {
      async signUp(d) {
        const r = await sb.auth.signUp({
          email: d.email.trim(), password: d.password,
          options: { emailRedirectTo: here("cuenta.html"), data: { nombre: d.nombre, apellido: d.apellido, dni: d.dni, telefono: d.telefono, ciudad: d.ciudad || "", acepta_promos: !!d.acepta_promos } },
        });
        if (r.error) throw nice(r.error);
        // Si el mail ya existía, Supabase devuelve un usuario sin identidades (para no revelar cuentas).
        if (r.data.user && Array.isArray(r.data.user.identities) && r.data.user.identities.length === 0) throw nice("already registered");
        if (r.data.session) { await loadProfile(r.data.session); emit(); }
        return { needsConfirm: !r.data.session };
      },
      async signIn(email, password) { unwrap(await sb.auth.signInWithPassword({ email: email.trim(), password })); },
      async signOut() { await sb.auth.signOut(); DB.user = null; emit(); },
      async resetPassword(email) { unwrap(await sb.auth.resetPasswordForEmail(email.trim(), { redirectTo: here("cuenta.html") })); return {}; },
      async updatePassword(pw) { unwrap(await sb.auth.updateUser({ password: pw })); DB.recovery = false; },
    },
    profile: {
      async update(d) {
        unwrap(await sb.from("profiles").update({ nombre: d.nombre, apellido: d.apellido, dni: d.dni, telefono: d.telefono, ciudad: d.ciudad, acepta_promos: !!d.acepta_promos }).eq("id", DB.user.id));
        const { data } = await sb.auth.getSession(); await loadProfile(data.session); emit();
      },
    },
    catalog: {
      async get() { const { data, error } = await sb.from("catalog").select("data").eq("id", 1).maybeSingle(); if (error) throw nice(error); return data ? data.data : null; },
      async save(json) { unwrap(await sb.from("catalog").upsert({ id: 1, data: json, updated_at: new Date().toISOString(), updated_by: DB.user && DB.user.id })); },
    },
    orders: {
      async create({ items, contacto, entrega, direccion, pago, dolar, provincia }) {
        return unwrap(await sb.rpc("crear_pedido", { p_items: items.map((i) => ({ id: i.id, qty: i.qty, opts: i.opts })), p_contacto: contacto, p_entrega: entrega, p_direccion: direccion || "", p_pago: pago, p_dolar: dolar || null, p_provincia: provincia || null }));
      },
      async mine() { if (!DB.user) return []; return unwrap(await sb.from("orders").select("*").eq("user_id", DB.user.id).neq("estado", "borrado").order("created_at", { ascending: false })).map(fromRow); },
      async list() {
        const out = [];
        for (let from = 0; from < 50000; from += 1000) {
          const rows = unwrap(await sb.from("orders").select("*").order("created_at", { ascending: false }).range(from, from + 999));
          out.push(...rows); if (rows.length < 1000) break;
        }
        return out.map(fromRow);
      },
      async add(s) {
        const row = { code: s.id, nombre: s.cliente || "", email: s.email || null, telefono: s.tel || null, dni: s.dni || null, items: s.items, total_usd: s.total, pago: s.pago, entrega: s.entrega, direccion: s.direccion || null, canal: s.canal || "local", estado: s.estado || "confirmado", acepta_promos: !!s.promos, notas: s.notas || null, created_at: new Date(s.fecha + "T12:00:00").toISOString() };
        const r = await sb.from("orders").insert(row).select().single();
        if (r.error) throw r.error.code === "23505" ? new Error("Ya hay una venta con ese código") : nice(r.error);
        return fromRow(r.data);
      },
      async update(id, patch) {
        const map = { estado: "estado", notas: "notas", pago: "pago", entrega: "entrega", motivo: "motivo_cancelacion", motivoBorrado: "motivo_borrado" }, row = {};
        Object.keys(patch).forEach((k) => { if (map[k]) row[map[k]] = patch[k]; });
        return fromRow(unwrap(await sb.from("orders").update(row).eq("code", id).select().single()));
      },
      // Borrar = mandar a la papelera (se puede recuperar). No cuenta en reportes ni lo ve el cliente.
      async remove(id, motivo) { unwrap(await sb.from("orders").update({ estado: "borrado", motivo_borrado: motivo || null }).eq("code", id)); },
      async clearDemo() {},
    },
    customers: {
      async list() {
        const out = [];
        for (let from = 0; from < 50000; from += 1000) {
          const rows = unwrap(await sb.from("profiles").select("*").order("created_at", { ascending: false }).range(from, from + 999));
          out.push(...rows); if (rows.length < 1000) break;
        }
        return out.map((p) => ({ ...p, cuenta: true }));
      },
    },
    admin: {
      async signIn(email, password) { unwrap(await sb.auth.signInWithPassword({ email: email.trim(), password })); return supaApi.admin.isAdmin(); },
      async isAdmin() {
        DB.adminError = "";
        const { data } = await sb.auth.getSession(); if (!data.session) return false;
        const r = await sb.rpc("is_admin");
        if (r.error) { DB.adminError = r.error.message || String(r.error); console.error("is_admin", r.error); return false; }
        return r.data === true;
      },
      async signOut() { await sb.auth.signOut(); DB.user = null; emit(); },
      async list() { const r = await sb.rpc("admin_lista"); if (r.error) throw nice(r.error); return (r.data || []).map((a) => ({ ...a, yo: DB.user && a.user_id === DB.user.id })); },
      async add(email) { const r = await sb.rpc("admin_agregar", { p_email: email }); if (r.error) throw nice(r.error); return r.data; },
      async remove(id) { const r = await sb.rpc("admin_quitar", { p_user: id }); if (r.error) throw nice(r.error); },
    },
    dolar: {
      async get() { const { data } = await sb.from("cotizacion").select("data").eq("id", 1).maybeSingle(); return data ? data.data : null; },
      async save(d) { unwrap(await sb.from("cotizacion").upsert({ id: 1, data: d, updated_at: new Date().toISOString() })); },
    },
    inventory: {
      async all() {
        const rows = unwrap(await sb.from("inventario").select("producto,variante,cantidad").limit(10000));
        const out = {}; rows.forEach((r) => { (out[r.producto] = out[r.producto] || {})[r.variante] = r.cantidad; }); return out;
      },
      async available() {
        const rows = unwrap(await sb.rpc("stock_web"));
        const out = {}; (rows || []).forEach((r) => { (out[r.producto] = out[r.producto] || {})[r.variante] = r.cantidad; }); return out;
      },
      async set(id, map) {
        unwrap(await sb.from("inventario").delete().eq("producto", id));
        if (map) { const rows = Object.entries(map).map(([variante, cantidad]) => ({ producto: id, variante, cantidad: Math.max(0, Math.round(+cantidad || 0)) })); if (rows.length) unwrap(await sb.from("inventario").insert(rows)); }
      },
    },
    reviews: {
      async list(producto) { return unwrap(await sb.from("resenas").select("id,producto,nombre,estrellas,texto,creado,visible").eq("producto", producto).eq("visible", true).order("creado", { ascending: false }).limit(100)); },
      async all() { return unwrap(await sb.from("resenas").select("id,producto,nombre,estrellas,texto,creado,visible").order("creado", { ascending: false }).limit(1000)); },
      async create(producto, estrellas, texto) { return unwrap(await sb.rpc("crear_resena", { p_producto: producto, p_estrellas: estrellas, p_texto: texto })); },
      async setVisible(id, visible) { unwrap(await sb.from("resenas").update({ visible }).eq("id", id)); },
      async remove(id) { unwrap(await sb.from("resenas").delete().eq("id", id)); },
    },
    stockAlerts: {
      async create(email, producto, variante) { return unwrap(await sb.rpc("crear_aviso_stock", { p_email: email, p_producto: producto, p_variante: variante || "" })); },
      async list() { return unwrap(await sb.from("avisos_stock").select("*").order("creado", { ascending: false }).limit(2000)); },
      async remove(id) { unwrap(await sb.from("avisos_stock").delete().eq("id", id)); },
    },
    mail: {
      async getConfig() { const { data, error } = await sb.from("mail_config").select("*").eq("id", 1).maybeSingle(); if (error) throw nice(error); return data || {}; },
      async saveConfig(c) { unwrap(await sb.from("mail_config").upsert({ id: 1, ...c, updated_at: new Date().toISOString() })); },
      async log() { return unwrap(await sb.from("mails_log").select("*").order("creado", { ascending: false }).limit(50)); },
      async test(para) { return unwrap(await sb.rpc("mail_prueba", { p_para: para })); },
    },
    requests: {
      async create(d) { return unwrap(await sb.rpc("crear_arrepentimiento", { p: d })); },
      async list() { return unwrap(await sb.from("arrepentimientos").select("*").order("creado", { ascending: false }).limit(500)); },
      async update(code, estado) { unwrap(await sb.from("arrepentimientos").update({ estado }).eq("code", code)); },
    },
    storage: {
      async upload(file, name) {
        const path = `${name}-${Date.now().toString(36)}.${(file.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "")}`;
        unwrap(await sb.storage.from("productos").upload(path, file, { cacheControl: "31536000", upsert: false }));
        return sb.storage.from("productos").getPublicUrl(path).data.publicUrl;
      },
    },
  };

  const api = DB.mode === "supabase" ? supaApi : demoApi;
  Object.assign(DB, { auth: api.auth, profile: api.profile, catalog: api.catalog, orders: api.orders, customers: api.customers, admin: api.admin, storage: api.storage, requests: api.requests, inventory: api.inventory, dolar: api.dolar, reviews: api.reviews, stockAlerts: api.stockAlerts, mail: api.mail });
  DB.ready = api.init().catch((e) => {
    console.error("Base de datos no disponible, sigo en modo demo", e);
    DB.mode = "demo"; DB.offline = true;
    Object.assign(DB, { auth: demoApi.auth, profile: demoApi.profile, catalog: demoApi.catalog, orders: demoApi.orders, customers: demoApi.customers, admin: demoApi.admin, storage: demoApi.storage, requests: demoApi.requests, inventory: demoApi.inventory, dolar: demoApi.dolar, reviews: demoApi.reviews, stockAlerts: demoApi.stockAlerts, mail: demoApi.mail });
    return demoApi.init();
  }).then(() => DB);

  /* ═════════════════════════ datos de ejemplo (solo demo) ═════════════════════════ */
  const FIRST = ["Lucía", "Martín", "Sofía", "Juan Cruz", "Valentina", "Tomás", "Camila", "Agustín", "Micaela", "Franco", "Julieta", "Nicolás", "Rocío", "Facundo", "Florencia", "Ignacio", "Milagros", "Santiago", "Paula", "Mateo", "Carolina", "Bruno", "Agustina", "Lautaro", "Victoria", "Joaquín", "Malena", "Gonzalo", "Antonella", "Federico", "Delfina", "Emiliano", "Candela", "Ramiro", "Pilar", "Matías", "Abril", "Leandro", "Josefina", "Diego"];
  const LAST = ["Gómez", "Rodríguez", "Pereyra", "Martínez", "Sosa", "Álvarez", "Fernández", "López", "Díaz", "Bustos", "Castro", "Vega", "Torres", "Herrera", "Navarro", "Quiroga", "Ferreyra", "Moyano", "Funes", "Ledesma"];
  const CITIES = ["Córdoba", "Córdoba", "Córdoba", "Villa Carlos Paz", "Río Cuarto", "Villa María", "Rosario", "Buenos Aires", "Mendoza", "Alta Gracia"];
  function rng(seed) { return () => (seed = (seed * 16807) % 2147483647) / 2147483647; }
  const plain = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, "");
  function demoPeople() {
    const r = rng(77);
    return Array.from({ length: 48 }, (_, i) => {
      const n = FIRST[i % FIRST.length], a = LAST[Math.floor(r() * LAST.length)];
      return {
        id: "demo-" + i, nombre: n, apellido: a, email: `${plain(n)}.${plain(a)}${i}@ejemplo.com`, telefono: `351 ${Math.floor(400 + r() * 500)}-${String(Math.floor(r() * 10000)).padStart(4, "0")}`,
        dni: String(Math.floor(28 + r() * 18)) + String(Math.floor(r() * 1e6)).padStart(6, "0"), ciudad: CITIES[Math.floor(r() * CITIES.length)],
        acepta_promos: r() < 0.7, cuentaWeb: r() < 0.55,
      };
    });
  }
  function demoProfiles() {
    const t = Date.now();
    return demoPeople().filter((p) => p.cuentaWeb).map(({ cuentaWeb, ...p }, i) => ({ ...p, created_at: new Date(t - (30 + i * 17) * 864e5).toISOString() }));
  }
  const LEGACY = [{ id: "ip16p", name: "iPhone 16 Pro", cat: "iphone", price: 1199 }, { id: "ip16", name: "iPhone 16", cat: "iphone", price: 899 }, { id: "ip15", name: "iPhone 15", cat: "iphone", price: 749 }, { id: "ip15p", name: "iPhone 15 Pro", cat: "iphone", price: 1099 }];
  function demoSeed() {
    const r = rng(20261202), pick = (a) => a[Math.floor(r() * a.length)];
    const people = demoPeople();
    const by = (c) => products.filter((p) => p.cat === c);
    const weights = [["iphone", 0.42], ["accesorios", 0.14], ["mac", 0.1], ["fundas", 0.09], ["vidrios", 0.05], ["ipad", 0.06], ["watch", 0.04], ["dji", 0.03], ["termos", 0.04], ["hogar", 0.02], ["vapes", 0.01]];
    const pickCat = () => { let x = r(); for (const [c, w] of weights) { if ((x -= w) <= 0) return c; } return "iphone"; };
    const season = [1, 0.75, 0.95, 0.9, 0.95, 1.05, 1, 0.9, 0.95, 1.1, 1.35, 2.1];
    const now = new Date(), out = [];
    // clientes que compran seguido aparecen más (distribución desigual, como en la vida real)
    const who = () => people[Math.floor(Math.pow(r(), 1.7) * people.length)];
    for (let back = 23, i = 0; back >= 0; back--, i++) {
      const d0 = new Date(now.getFullYear(), now.getMonth() - back, 1), y = d0.getFullYear(), m = d0.getMonth();
      const daysIn = new Date(y, m + 1, 0).getDate(), lastDay = back === 0 ? now.getDate() : daysIn;
      const n = Math.round(14 * season[m] * (1 + i * 0.03) * (back === 0 ? lastDay / daysIn : 1) * (0.9 + r() * 0.2));
      for (let j = 0; j < n; j++) {
        const cat = pickCat();
        let main = pick(by(cat)); if (!main) continue;
        if (cat === "iphone" && back > 12 && r() < 0.65) main = pick(LEGACY);
        const line = (p) => {
          const opts = (p.options || []).map((o) => o.values[Math.floor(r() * Math.min(o.values.length, o.name === "Color" ? o.values.length : 2))]);
          return { id: p.id, name: p.name, cat: p.cat, opts: opts.map((v) => v.label), qty: 1, price: p.price + opts.reduce((s, v) => s + (+v.delta || 0), 0) };
        };
        const items = [line(main)];
        if (main.cat === "iphone" && r() < 0.45) { const extra = pick(by(r() < 0.5 ? "accesorios" : "fundas")); if (extra) items.push(line(extra)); }
        if (main.cat !== "iphone" && main.price < 60 && r() < 0.3) items[0].qty = 2 + Math.floor(r() * 3);
        const empresa = items[0].price < 100 && r() < 0.08;
        if (empresa) items[0].qty = 10 + Math.floor(r() * 20);
        const day = 1 + Math.floor(r() * lastDay), c = who();
        out.push({
          id: "OC-" + (100000 + out.length * 7).toString(36).toUpperCase(), fecha: `${y}-${String(m + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`,
          cliente: empresa ? pick(["Empresa Andina SRL", "Estudio Norte"]) : `${c.nombre} ${c.apellido}`, email: empresa ? "" : c.email, tel: empresa ? "" : c.telefono, dni: empresa ? "" : c.dni,
          userId: !empresa && c.cuentaWeb ? c.id : null, promos: !empresa && c.acepta_promos,
          items, total: items.reduce((s, it) => s + it.price * it.qty, 0),
          pago: r() < 0.45 ? "Transferencia" : r() < 0.6 ? "Tarjeta en cuotas" : "Efectivo",
          entrega: r() < 0.55 ? "Envío a domicilio" : "Retiro en Villa Allende", estado: back === 0 && day > lastDay - 3 ? "pendiente" : "entregado",
          canal: r() < 0.6 ? "web" : r() < 0.7 ? "whatsapp" : "instagram", demo: true,
        });
      }
    }
    return out.sort((a, b) => b.fecha.localeCompare(a.fecha));
  }
})();
