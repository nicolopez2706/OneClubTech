/* One Club · catálogo y configuración.
 * Para actualizar precios o stock, editá solo este archivo.
 * Precios en USD. Los de MacBook y Plan Canje salen de las historias de @oneclubtech;
 * el resto son valores de referencia para la demo.
 */
window.CONFIG = {
  arsRate: 1480,            // cotización de referencia USD → ARS
  whatsapp: "",             // número con código de país, ej: "5493510000000". Vacío = elegir contacto
  instagram: "oneclubtech",
  freeShippingUSD: 300,     // envío sin cargo desde este monto
  // recargo por plan de cuotas (referencial)
  plans: { 1: 0, 3: 0, 6: 0.12, 12: 0.28 },
};

const C = {
  grafito: { label: "Grafito", hex: "#3a3d44" },
  plata: { label: "Plata", hex: "#d6d7da" },
  borgona: { label: "Borgoña", hex: "#6e2a32" },
  azul: { label: "Azul profundo", hex: "#2d3a55" },
  negro: { label: "Negro", hex: "#1f2024" },
  blanco: { label: "Blanco", hex: "#ececec" },
  lavanda: { label: "Lavanda", hex: "#b7a8d6" },
  salvia: { label: "Salvia", hex: "#a5b79d" },
  celeste: { label: "Celeste", hex: "#a9c8e0" },
  dorado: { label: "Dorado claro", hex: "#e3d3b5" },
  naranja: { label: "Naranja One", hex: "#ff4a1c" },
  medianoche: { label: "Medianoche", hex: "#22283a" },
  estelar: { label: "Blanco estelar", hex: "#e8e2d6" },
  gris: { label: "Gris espacial", hex: "#7b7e84" },
};

const storage = (base, steps) => ({
  name: "Capacidad",
  values: steps.map(([label, delta]) => ({ label, delta })),
});
const colors = (...keys) => ({
  name: "Color",
  values: keys.map((k) => ({ label: C[k].label, swatch: C[k].hex })),
});
const models = {
  name: "Modelo",
  values: ["iPhone 18 Pro", "iPhone 18 Pro Max", "iPhone Air", "iPhone 17"].map((label) => ({ label })),
};

window.MACS = [
  {
    id: "air13", name: 'MacBook Air 13"', chip: "M5", color: "#cfd2d6",
    configs: [
      { label: "M5 · 16 GB · 512 GB", price: 1529.5 },
      { label: "M5 · 16 GB · 1 TB", price: 1815 },
      { label: "M5 · 24 GB · 1 TB", price: 2046 },
    ],
  },
  {
    id: "air15", name: 'MacBook Air 15"', chip: "M5", color: "#2a3142",
    configs: [
      { label: "M5 · 16 GB · 512 GB", price: 1699.5 },
      { label: "M5 · 16 GB · 1 TB", price: 2046 },
      { label: "M5 · 24 GB · 1 TB", price: 2321 },
    ],
  },
  {
    id: "pro14", name: 'MacBook Pro 14"', chip: "M5 · M5 Pro", color: "#3b3d42",
    configs: [
      { label: "M5 · 16 GB · 1 TB", price: 2310 },
      { label: "M5 · 24 GB · 1 TB", price: 2552 },
      { label: "M5 Pro · 24 GB · 1 TB", price: 2816 },
      { label: "M5 Pro · 24 GB · 2 TB", price: 3443 },
      { label: "M5 Pro · OLED táctil · 24 GB · 1 TB", price: 3773, badge: "Nuevo" },
    ],
  },
  {
    id: "pro16", name: 'MacBook Pro 16"', chip: "M5 Pro · M5 Max", color: "#2f3034",
    configs: [
      { label: "M5 Pro · 24 GB · 1 TB", price: 3223 },
      { label: "M5 Pro · OLED · 24 GB · 1 TB", price: 4378, badge: "OLED" },
      { label: "M5 Max · 36 GB · 2 TB", price: 4708, badge: "Tope de gama" },
    ],
  },
];

window.PRODUCTS = [
  // ── iPhone ───────────────────────────────────────────────
  {
    id: "ip18pm", cat: "iphone", name: "iPhone 18 Pro Max", tag: "Más vendido", rank: 1,
    desc: "La pantalla más grande, la mejor batería y el sistema de cámaras Pro más avanzado. Nuevo en caja sellada, con funda y vidrio de regalo.",
    art: ["phone", "pro"], price: 1650,
    options: [storage(0, [["256 GB", 0], ["512 GB", 250], ["1 TB", 500], ["2 TB", 800]]), colors("grafito", "plata", "borgona", "azul")],
  },
  {
    id: "ip18p", cat: "iphone", name: "iPhone 18 Pro", tag: "Plan Canje", rank: 2,
    desc: "Potencia Pro en un tamaño cómodo. Si tenés un 17 Pro, pasate pagando solo la diferencia con el Plan Canje.",
    art: ["phone", "pro"], price: 1450,
    options: [storage(0, [["256 GB", 0], ["512 GB", 250], ["1 TB", 500]]), colors("borgona", "grafito", "plata", "azul")],
  },
  {
    id: "ipair", cat: "iphone", name: "iPhone Air", tag: "Ultra delgado", rank: 4,
    desc: "El iPhone más delgado. Liviano, elegante y con un rendimiento que sorprende.",
    art: ["phone", "air"], price: 1150,
    options: [storage(0, [["256 GB", 0], ["512 GB", 250]]), colors("celeste", "dorado", "blanco", "negro")],
  },
  {
    id: "ip17p", cat: "iphone", name: "iPhone 17 Pro", tag: "Oportunidad", rank: 5,
    desc: "Últimas unidades de la generación anterior a precio especial. Nuevo, sellado y con garantía oficial.",
    art: ["phone", "pro"], price: 1250,
    options: [storage(0, [["256 GB", 0], ["512 GB", 220]]), colors("azul", "plata", "naranja")],
  },
  {
    id: "ip17", cat: "iphone", name: "iPhone 17", rank: 6,
    desc: "Todo lo que necesitás en un iPhone, en colores que se notan.",
    art: ["phone", "base"], price: 950,
    options: [storage(0, [["256 GB", 0], ["512 GB", 250]]), colors("lavanda", "salvia", "celeste", "negro", "blanco")],
  },
  {
    id: "ip17e", cat: "iphone", name: "iPhone 17e", tag: "Primer iPhone", rank: 9,
    desc: "La puerta de entrada al ecosistema. Ideal para regalar.",
    art: ["phone", "air"], price: 720,
    options: [storage(0, [["128 GB", 0], ["256 GB", 120]]), colors("negro", "blanco")],
  },

  // ── Fundas ───────────────────────────────────────────────
  {
    id: "fsil", cat: "fundas", name: "Funda de silicona MagSafe", rank: 7,
    desc: "Tacto suave, interior de microfibra e imanes alineados para carga MagSafe.",
    art: ["case"], price: 49,
    options: [models, colors("naranja", "negro", "lavanda", "salvia", "celeste")],
  },
  {
    id: "fclear", cat: "fundas", name: "Funda transparente MagSafe", rank: 11,
    desc: "Mostrá el color de tu iPhone. Policarbonato anti-amarilleo con anillo magnético.",
    art: ["case", "#c9d6e2"], price: 39,
    options: [models],
  },
  {
    id: "fone", cat: "fundas", name: "Funda One Club Edition", tag: "Exclusiva", rank: 8,
    desc: "Nuestra funda insignia con el anillo One Club. Edición limitada, ideal para regalar.",
    art: ["case", "#141414"], price: 29,
    options: [models],
  },
  {
    id: "fcuero", cat: "fundas", name: "Funda de cuero MagSafe", rank: 14,
    desc: "Cuero de alta calidad que se pone más lindo con el uso.",
    art: ["case", "#7a4a2a"], price: 59,
    options: [models],
  },

  // ── Vidrios ──────────────────────────────────────────────
  {
    id: "v9h", cat: "vidrios", name: "Vidrio templado 9H", rank: 10,
    desc: "Protección de borde a borde, oleofóbico y con guía de colocación sin burbujas.",
    art: ["glass"], price: 15, options: [models],
  },
  {
    id: "vpriv", cat: "vidrios", name: "Vidrio templado privacidad", rank: 13,
    desc: "Nadie más ve tu pantalla desde los costados. Misma dureza 9H.",
    art: ["glass"], price: 19, options: [models],
  },
  {
    id: "vcam", cat: "vidrios", name: "Protector de cámara", rank: 16,
    desc: "Anillos de zafiro sintético que protegen cada lente sin afectar las fotos.",
    art: ["lensguard"], price: 12, options: [models],
  },

  // ── Accesorios ───────────────────────────────────────────
  {
    id: "app3", cat: "accesorios", name: "AirPods Pro 3", tag: "Ideal regalo", rank: 3,
    desc: "Cancelación activa de ruido, audio espacial y estuche con carga USB-C.",
    art: ["earbuds"], price: 279,
  },
  {
    id: "ap4", cat: "accesorios", name: "AirPods 4", rank: 12,
    desc: "Diseño abierto, sonido renovado y estuche más chico.",
    art: ["earbuds"], price: 169,
  },
  {
    id: "aw11", cat: "accesorios", name: "Apple Watch Series 11", rank: 15,
    desc: "Salud, entrenamiento y notificaciones en tu muñeca.",
    art: ["watch"], price: 469,
    options: [{ name: "Tamaño", values: [{ label: "42 mm", delta: 0 }, { label: "46 mm", delta: 30 }] }, colors("naranja", "negro", "celeste")],
  },
  {
    id: "c20", cat: "accesorios", name: "Cargador USB-C 20W", rank: 17,
    desc: "Carga rápida: 50% en unos 30 minutos.",
    art: ["charger"], price: 29,
  },
  {
    id: "cmag", cat: "accesorios", name: "Cargador MagSafe", rank: 18,
    desc: "Se alinea solo y carga hasta 25W en los modelos compatibles.",
    art: ["mag"], price: 49,
  },
  {
    id: "bmag", cat: "accesorios", name: "Batería MagSafe", rank: 19,
    desc: "Más horas de uso pegada a la espalda de tu iPhone.",
    art: ["powerbank"], price: 99,
  },
  {
    id: "atag", cat: "accesorios", name: "AirTag · pack x4", rank: 20,
    desc: "Encontrá llaves, mochila o valija desde tu iPhone.",
    art: ["tracker"], price: 129,
  },
  {
    id: "cab", cat: "accesorios", name: "Cable USB-C trenzado 1 m", rank: 21,
    desc: "Resistente, carga y transferencia de datos.",
    art: ["cable"], price: 19,
  },
];

// MacBook en la tienda: una tarjeta por modelo, con sus configuraciones como opción
window.MACS.forEach((m, i) => {
  window.PRODUCTS.push({
    id: m.id, cat: "mac", name: m.name, tag: i === 0 ? "Papá Noel trae MacBook" : m.chip, rank: i === 0 ? 2.5 : 6 + i,
    desc: `Chip ${m.chip}. Nuevo en caja sellada, con garantía oficial. Precio publicado en dólares.`,
    art: ["laptop", m.color], price: m.configs[0].price,
    options: [{ name: "Configuración", values: m.configs.map((c) => ({ label: c.label, delta: c.price - m.configs[0].price })) }],
  });
});

window.GIFTS = [
  { title: "Para quien estudia", pid: "air13", note: "Liviana y con batería para todo el día." },
  { title: "Para quien crea", pid: "pro14", note: "Edición, diseño y código sin esperas." },
  { title: "Para quien vive con música", pid: "app3", note: "Silencio total o sonido envolvente." },
  { title: "Amigo invisible", pid: "fone", note: "Menos de USD 50, cero chances de fallar." },
];
