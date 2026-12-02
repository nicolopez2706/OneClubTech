/* Botón de arrepentimiento (Res. 424/2020): registra la solicitud y entrega un código de trámite. */
OC.ready.then(() => {
  const { $, $$ } = OC;
  const f = $("#fArr");
  const code0 = OC.params.get("pedido"); if (code0) f.elements.pedido.value = code0;
  if (window.DB && window.DB.user) {
    const u = window.DB.user;
    f.elements.nombre.value = `${u.nombre || ""} ${u.apellido || ""}`.trim(); f.elements.email.value = u.email || "";
    f.elements.telefono.value = u.telefono || ""; f.elements.dni.value = u.dni || "";
  }
  f.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!OC.validate($$("[required]", f))) return;
    const d = Object.fromEntries(new FormData(f));
    const btn = $('[type="submit"]', f); btn.disabled = true; btn.textContent = "Enviando…"; $(".acc__err", f).textContent = "";
    try {
      const r = await window.DB.requests.create(d);
      $("#arrCode").textContent = r.code;
      $("#arrWa").href = OC.waLink(`Hola One Club. Pedí la revocación de mi compra ${d.pedido} con el Botón de arrepentimiento. Código de trámite: ${r.code}. Nombre: ${d.nombre}.`);
      f.hidden = true; $("#arrOk").hidden = false;
    } catch (err) { $(".acc__err", f).textContent = err.message; }
    btn.disabled = false; btn.textContent = "Enviar solicitud de arrepentimiento";
  });
});
