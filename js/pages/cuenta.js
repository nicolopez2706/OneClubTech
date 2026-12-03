/* Mi cuenta: ingresar, crear cuenta, recuperar contraseña, mis pedidos y mis datos. */
OC.ready.then(() => {
  const { $, $$, esc, params } = OC;
  const DB = window.DB;
  const ESTADO = { pendiente: ["Recibido", "Te vamos a escribir para confirmarlo"], confirmado: ["Confirmado", "Lo estamos preparando"], enviado: ["Enviado", "Ya salió o está listo para retirar"], entregado: ["Entregado", "¡Que lo disfrutes!"], cancelado: ["Cancelado", ""] };
  $("#accDemo").hidden = DB.mode !== "demo";
  let demoReset = DB.mode === "demo" && params.get("reset") === "demo";

  const showPane = (name) => {
    $$("[data-pane]").forEach((p) => (p.hidden = p.dataset.pane !== name));
    $$(".acc__tabs .seg__btn").forEach((b) => b.classList.toggle("is-active", b.dataset.view === name));
    const f = $(`[data-pane="${name}"] input`); f && setTimeout(() => f.focus(), 30);
  };
  document.addEventListener("click", (e) => { const b = e.target.closest("[data-view]"); if (b) showPane(b.dataset.view); });

  const err = (form, msg) => { $(".acc__err", form).textContent = msg || ""; };
  const busy = async (form, fn) => {
    const btn = $('[type="submit"]', form), label = btn.textContent;
    btn.disabled = true; btn.textContent = "Un momento…"; err(form, "");
    try { await fn(); } catch (e) { err(form, e.message); }
    btn.disabled = false; btn.textContent = label;
  };
  const data = (form) => { const d = Object.fromEntries(new FormData(form)); $$('input[type="checkbox"]', form).forEach((c) => (d[c.name] = c.checked)); return d; };
  const back = () => {
    const v = params.get("volver") || "";
    if (v === "checkout") location.href = "index.html?checkout=1";
    else if (/^producto:[a-z0-9-]+$/i.test(v)) location.href = `producto.html?id=${v.slice(9)}#opiniones`;
  };

  $("#fLogin").addEventListener("submit", (e) => { e.preventDefault(); const f = e.target; if (!OC.validate($$("[required]", f))) return; busy(f, async () => { const d = data(f); await DB.auth.signIn(d.email, d.password); back(); }); });

  $("#fRegistro").addEventListener("submit", (e) => {
    e.preventDefault(); const f = e.target;
    if (!OC.validate($$("[required]", f))) return;
    const d = data(f);
    if (d.password.length < 8) { err(f, "La contraseña tiene que tener al menos 8 caracteres."); return; }
    if (d.dni && !/^\d{7,9}$/.test(d.dni.replace(/\./g, ""))) { err(f, "Revisá el DNI: van solo números."); return; }
    d.dni = (d.dni || "").replace(/\./g, "");
    busy(f, async () => {
      const r = await DB.auth.signUp(d);
      if (r.needsConfirm) { $("#okMsg").innerHTML = `¡Listo! Te mandamos un mail a <strong>${esc(d.email)}</strong> para confirmar tu cuenta. Tocá el enlace y volvé a ingresar.`; showPane("ok"); }
      else { OC.toast("¡Bienvenido/a a One Club!"); OC.confetti && OC.confetti(); back(); }
    });
  });

  $("#fOlvido").addEventListener("submit", (e) => {
    e.preventDefault(); const f = e.target; if (!OC.validate($$("[required]", f))) return;
    busy(f, async () => {
      const r = await DB.auth.resetPassword(data(f).email);
      if (DB.mode === "demo") {
        $("#okMsg").innerHTML = r.demoLink ? `En la demo no se mandan mails. <a class="link" href="${r.demoLink}">Tocá acá para elegir una contraseña nueva</a>.` : "No encontramos una cuenta con ese mail en este navegador.";
      } else $("#okMsg").innerHTML = "Si el mail tiene una cuenta, te llega un enlace para elegir una contraseña nueva. Revisá también la carpeta de spam.";
      showPane("ok");
    });
  });

  $("#fReset").addEventListener("submit", (e) => {
    e.preventDefault(); const f = e.target; const pw = data(f).password;
    if (pw.length < 8) { err(f, "La contraseña tiene que tener al menos 8 caracteres."); return; }
    busy(f, async () => { await DB.auth.updatePassword(pw); demoReset = false; history.replaceState(null, "", "cuenta.html"); OC.toast("Contraseña actualizada"); render(); });
  });
  $("#fPass").addEventListener("submit", (e) => {
    e.preventDefault(); const f = e.target; const pw = data(f).password;
    if (pw.length < 8) { err(f, "La contraseña tiene que tener al menos 8 caracteres."); return; }
    busy(f, async () => { await DB.auth.updatePassword(pw); f.reset(); OC.toast("Contraseña actualizada"); });
  });
  $("#fPerfil").addEventListener("submit", (e) => {
    e.preventDefault(); const f = e.target; if (!OC.validate($$("[required]", f))) return;
    busy(f, async () => { await DB.profile.update(data(f)); OC.toast("Datos guardados"); });
  });
  $("#logout").addEventListener("click", async () => { await DB.auth.signOut(); OC.toast("Cerraste sesión"); });

  async function renderOrders() {
    const box = $("#myOrders");
    box.innerHTML = `<p class="acc__muted">Cargando…</p>`;
    let list = [];
    try { list = await DB.orders.mine(); } catch (e) { box.innerHTML = `<p class="acc__err">${esc(e.message)}</p>`; return; }
    if (!list.length) { box.innerHTML = `<div class="acc__card acc__empty"><p>Todavía no hiciste pedidos con esta cuenta.</p><a class="btn btn--primary btn--sm" href="tienda.html">Ir a la tienda</a></div>`; return; }
    box.innerHTML = list.map((o) => {
      const [label, sub] = ESTADO[o.estado] || [o.estado, ""];
      const first = o.items[0] && OC.byId(o.items[0].id);
      return `<article class="order">
        <div class="order__art">${first ? OC.art(first) : ""}</div>
        <div class="order__body">
          <div class="order__top"><strong>${esc(o.id)}</strong><span class="order__state order__state--${esc(o.estado)}">${esc(label)}</span></div>
          <p class="order__items">${o.items.map((i) => `${i.qty}× ${esc(i.name)}${i.opts && i.opts.length ? ` <small>(${esc(i.opts.join(", "))})</small>` : ""}`).join("<br/>")}</p>
          <p class="order__meta">${esc(o.fecha.split("-").reverse().join("/"))} · ${esc(o.entrega || "")} · <b>${OC.fmtUSD(o.total)}</b>${sub ? ` · ${esc(sub)}` : ""}</p>
        </div>
      </article>`;
    }).join("");
  }

  function render() {
    const u = DB.user, resetting = DB.recovery || demoReset;
    $("#fReset").hidden = !resetting;
    $("#vGuest").hidden = !!u || resetting;
    $("#vUser").hidden = !u || resetting;
    if (resetting) return;
    if (!u) { showPane(params.get("registro") === "1" ? "registro" : $("[data-pane]:not([hidden])") ? $("[data-pane]:not([hidden])").dataset.pane : "login"); return; }
    $("#hello").textContent = `Hola, ${u.nombre || "!"}`;
    $("#helloSub").textContent = u.email;
    const f = $("#fPerfil");
    ["nombre", "apellido", "telefono", "dni", "ciudad"].forEach((k) => (f.elements[k].value = u[k] || ""));
    f.elements.acepta_promos.checked = !!u.acepta_promos;
    renderOrders();
  }
  DB.onChange(render);
  render();
});
