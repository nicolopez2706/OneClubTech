/* One Club · conexión con la base de datos (Supabase).
 *
 * Con estos dos datos vacíos la web funciona en MODO DEMO: cuentas, pedidos y ventas
 * se guardan solo en el navegador de quien la está mirando (ideal para mostrarla).
 *
 * Para usar la base de datos real, copiá acá los datos de tu proyecto de Supabase
 * (Project Settings → API): "Project URL" y la clave "anon public".
 * La clave anon es pública a propósito: la seguridad la ponen las reglas de supabase/schema.sql.
 * NUNCA pegues acá la clave "service_role". */
window.OC_CONFIG = {
  supabaseUrl: "https://anpuymupiifljhobyqyt.supabase.co",
  supabaseAnonKey: "sb_publishable_NPlGgwi-7TUR5IgyWqwoaw_L8TL15gr",

  // Medición de visitas y ventas (opcional). Dejalo vacío si no lo usás.
  googleAnalyticsId: "", // ej. "G-XXXXXXXXXX" (Google Analytics 4)
  metaPixelId: "",       // ej. "123456789012345" (Píxel de Meta, para anuncios de Instagram)
};
