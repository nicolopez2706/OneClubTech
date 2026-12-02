/* Empresas: formulario que arma la consulta y la abre en WhatsApp */
OC.ready.then(() => {
  const { $, $$ } = OC;
  $("#kit1").innerHTML = Art.render("case", "#141414") + Art.render("charger");
  $("#kit2").innerHTML = Art.render("earbuds") + Art.render("watch", "#ff4a1c");
  $("#kit3").innerHTML = Art.render("laptop", "#3b3d42");
  $("#bizForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const f = e.currentTarget;
    if (!OC.validate($$("[required]", f))) return;
    const d = Object.fromEntries(new FormData(f));
    const msg = `¡Hola One Club! Consulta para empresas:\n\nNombre: ${d.nombre}\nEmpresa: ${d.empresa}\nEmail: ${d.email}\nCantidad: ${d.cantidad || "a definir"}\n\n${d.mensaje || ""}`;
    window.open(OC.waLink(msg), "_blank", "noopener");
    $("#bizOk").hidden = false;
    OC.toast("Consulta lista para enviar", "✓");
  });
});
