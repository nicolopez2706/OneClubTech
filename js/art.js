/* One Club · ilustraciones vectoriales de producto (originales, sin marcas). */
(function () {
  let uid = 0;
  const id = (p) => `${p}${++uid}`;

  function shade(hex, amt) {
    const n = parseInt(hex.slice(1), 16);
    let r = (n >> 16) + amt, g = ((n >> 8) & 255) + amt, b = (n & 255) + amt;
    r = Math.max(0, Math.min(255, r)); g = Math.max(0, Math.min(255, g)); b = Math.max(0, Math.min(255, b));
    return "#" + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
  }

  function lens(cx, cy, r) {
    const g = id("ln");
    return `
      <defs><radialGradient id="${g}" cx=".35" cy=".35" r=".8"><stop offset="0" stop-color="#3a4a66"/><stop offset=".45" stop-color="#0b0e14"/><stop offset="1" stop-color="#000"/></radialGradient></defs>
      <circle cx="${cx}" cy="${cy}" r="${r + 4}" fill="#1b1d22" stroke="rgba(255,255,255,.18)" stroke-width="1.2"/>
      <circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#${g})"/>
      <circle cx="${cx - r * 0.35}" cy="${cy - r * 0.35}" r="${r * 0.22}" fill="rgba(255,255,255,.35)"/>`;
  }

  /** Dorso de teléfono. kind: pro | air | base */
  function phone(color = "#2b2f3a", kind = "pro") {
    const body = id("pb"), shine = id("ps");
    const light = shade(color, 28), dark = shade(color, -26);
    let cam = "";
    if (kind === "pro") {
      cam = `
        <rect x="12" y="12" width="176" height="108" rx="34" fill="${shade(color, 14)}" stroke="rgba(255,255,255,.12)"/>
        ${lens(52, 44, 17)}${lens(52, 90, 17)}${lens(96, 67, 17)}
        <circle cx="150" cy="44" r="8" fill="#e9e3d3" opacity=".85"/>
        <circle cx="150" cy="88" r="5" fill="#111"/>`;
    } else if (kind === "air") {
      cam = `
        <rect x="12" y="16" width="176" height="62" rx="31" fill="${shade(color, 16)}" stroke="rgba(255,255,255,.12)"/>
        ${lens(50, 47, 16)}
        <circle cx="96" cy="47" r="6" fill="#e9e3d3" opacity=".85"/>
        <circle cx="122" cy="47" r="4" fill="#111"/>`;
    } else {
      cam = `
        <rect x="18" y="18" width="62" height="118" rx="31" fill="${shade(color, 16)}" stroke="rgba(255,255,255,.12)"/>
        ${lens(49, 50, 16)}${lens(49, 104, 16)}
        <circle cx="96" cy="40" r="6" fill="#e9e3d3" opacity=".85"/>`;
    }
    return `<svg viewBox="0 0 200 400" class="art art--phone" aria-hidden="true">
      <defs>
        <linearGradient id="${body}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${light}"/><stop offset=".55" stop-color="${color}"/><stop offset="1" stop-color="${dark}"/></linearGradient>
        <linearGradient id="${shine}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".16"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
      </defs>
      <rect x="2" y="2" width="196" height="396" rx="38" fill="${dark}"/>
      <rect x="5" y="5" width="190" height="390" rx="35" fill="url(#${body})"/>
      <clipPath id="${body}c"><rect x="5" y="5" width="190" height="390" rx="35"/></clipPath>
      <g clip-path="url(#${body}c)"><rect class="art__shine" x="-60" y="0" width="70" height="400" fill="url(#${shine})" transform="skewX(-18)"/></g>
      ${cam}
    </svg>`;
  }

  /** Frente de teléfono con pantalla animada (hero). */
  function phoneFront(tint = "#ff4a1c") {
    const w = id("wf"), w2 = id("wf2");
    return `<svg viewBox="0 0 200 400" class="art art--front" aria-hidden="true">
      <defs>
        <radialGradient id="${w}" cx=".3" cy=".78" r=".95"><stop offset="0" stop-color="${shade(tint, 70)}"/><stop offset=".35" stop-color="${tint}"/><stop offset=".72" stop-color="${shade(tint, -110)}"/><stop offset="1" stop-color="#050505"/></radialGradient>
        <linearGradient id="${w2}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${shade(tint, 90)}"/><stop offset="1" stop-color="${tint}"/></linearGradient>
        <clipPath id="${w}c"><rect x="10" y="10" width="180" height="380" rx="30"/></clipPath>
      </defs>
      <rect x="2" y="2" width="196" height="396" rx="38" fill="${shade(tint, -60)}"/>
      <rect x="6" y="6" width="188" height="388" rx="34" fill="#050505"/>
      <g clip-path="url(#${w}c)">
        <rect x="10" y="10" width="180" height="380" fill="url(#${w})"/>
        <g class="art__swirl">
          <circle cx="100" cy="250" r="120" fill="none" stroke="url(#${w2})" stroke-width="26" opacity=".5" stroke-dasharray="690 64" transform="rotate(-58 100 250)"/>
          <circle cx="100" cy="250" r="70" fill="none" stroke="rgba(255,255,255,.35)" stroke-width="2"/>
        </g>
        <text x="100" y="58" text-anchor="middle" font-family="Inter, sans-serif" font-size="10" fill="rgba(255,255,255,.85)">miércoles 24 de diciembre</text>
        <text x="100" y="112" text-anchor="middle" font-family="Space Grotesk, sans-serif" font-size="54" font-weight="600" fill="#fff">9:41</text>
      </g>
      <rect x="72" y="18" width="56" height="16" rx="8" fill="#000"/>
    </svg>`;
  }

  /** Notebook abierta. */
  function laptop(color = "#c9ccd1", screen = "a") {
    const s = id("ls"), b = id("lb");
    const wall = screen === "b"
      ? `<stop offset="0" stop-color="#1a1030"/><stop offset=".5" stop-color="#ff2e12"/><stop offset="1" stop-color="#ffb070"/>`
      : `<stop offset="0" stop-color="#0a0a0a"/><stop offset=".55" stop-color="#ff3a14"/><stop offset="1" stop-color="#ff8a00"/>`;
    return `<svg viewBox="0 0 400 260" class="art art--laptop" aria-hidden="true">
      <defs>
        <linearGradient id="${s}" x1="0" y1="1" x2="1" y2="0">${wall}</linearGradient>
        <linearGradient id="${b}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${shade(color, 20)}"/><stop offset="1" stop-color="${shade(color, -40)}"/></linearGradient>
      </defs>
      <rect x="52" y="10" width="296" height="200" rx="12" fill="${shade(color, -30)}"/>
      <rect x="56" y="14" width="288" height="192" rx="9" fill="#050505"/>
      <rect x="64" y="22" width="272" height="176" rx="4" fill="url(#${s})"/>
      <clipPath id="${s}c"><rect x="64" y="22" width="272" height="176" rx="4"/></clipPath>
      <g clip-path="url(#${s}c)"><g class="art__swirl" style="transform-origin:200px 110px">
        <path d="M80 190 C 150 90, 230 200, 330 60" fill="none" stroke="rgba(255,255,255,.35)" stroke-width="2"/>
        <path d="M80 170 C 160 60, 240 180, 330 40" fill="none" stroke="rgba(255,255,255,.18)" stroke-width="10"/>
      </g></g>
      <rect x="186" y="14" width="28" height="6" rx="3" fill="#000"/>
      <path d="M20 212 H380 L392 230 Q392 238 384 238 H16 Q8 238 8 230 Z" fill="url(#${b})"/>
      <rect x="168" y="212" width="64" height="7" rx="3.5" fill="${shade(color, -50)}"/>
    </svg>`;
  }

  function phoneCase(color = "#ff4a1c") {
    const g = id("cg");
    return `<svg viewBox="0 0 200 400" class="art art--case" aria-hidden="true">
      <defs><linearGradient id="${g}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${shade(color, 30)}"/><stop offset="1" stop-color="${shade(color, -30)}"/></linearGradient></defs>
      <rect x="4" y="4" width="192" height="392" rx="40" fill="url(#${g})"/>
      <rect x="12" y="12" width="176" height="114" rx="34" fill="rgba(0,0,0,.55)"/>
      <rect x="12" y="12" width="176" height="114" rx="34" fill="none" stroke="rgba(255,255,255,.25)" stroke-width="3"/>
      ${color === "#141414"
        ? `<circle cx="100" cy="240" r="40" fill="none" stroke="#ff4a1c" stroke-width="22" stroke-dasharray="230 21" transform="rotate(-58 100 240)"/>`
        : `<circle cx="100" cy="240" r="58" fill="none" stroke="rgba(255,255,255,.22)" stroke-width="3"/>`}
      <rect x="96" y="304" width="8" height="26" rx="4" fill="rgba(255,255,255,.22)"/>
      <clipPath id="${g}c"><rect x="4" y="4" width="192" height="392" rx="40"/></clipPath>
      <g clip-path="url(#${g}c)"><rect class="art__shine" x="-60" y="0" width="70" height="400" fill="rgba(255,255,255,.12)" transform="skewX(-18)"/></g>
    </svg>`;
  }

  function glass() {
    const g = id("gg");
    return `<svg viewBox="0 0 220 400" class="art art--glass" aria-hidden="true">
      <defs><linearGradient id="${g}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff" stop-opacity=".28"/><stop offset=".5" stop-color="#9fd3ff" stop-opacity=".08"/><stop offset="1" stop-color="#ffffff" stop-opacity=".22"/></linearGradient></defs>
      <g transform="rotate(-8 110 200)">
        <rect x="40" y="20" width="160" height="360" rx="30" fill="#0e0e10" stroke="rgba(255,255,255,.1)"/>
        <rect x="20" y="30" width="160" height="360" rx="30" fill="url(#${g})" stroke="rgba(255,255,255,.55)" stroke-width="2"/>
        <rect x="76" y="44" width="48" height="13" rx="6.5" fill="none" stroke="rgba(255,255,255,.5)"/>
        <path d="M40 330 L160 90" stroke="rgba(255,255,255,.45)" stroke-width="4" stroke-linecap="round"/>
        <path d="M60 360 L170 140" stroke="rgba(255,255,255,.18)" stroke-width="10" stroke-linecap="round"/>
        <text x="100" y="230" text-anchor="middle" font-family="Space Grotesk, sans-serif" font-size="34" font-weight="700" fill="rgba(255,255,255,.55)">9H</text>
      </g>
    </svg>`;
  }

  function earbuds(color = "#f2f2f2") {
    const g = id("eg");
    return `<svg viewBox="0 0 240 240" class="art art--earbuds" aria-hidden="true">
      <defs><linearGradient id="${g}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="${shade(color, -40)}"/></linearGradient></defs>
      <rect x="40" y="70" width="160" height="128" rx="44" fill="url(#${g})"/>
      <path d="M40 112 H200" stroke="rgba(0,0,0,.18)" stroke-width="2"/>
      <circle cx="120" cy="150" r="4" fill="#4ade80"/>
      <g class="art__float">
        <ellipse cx="88" cy="46" rx="20" ry="17" fill="#fff"/><rect x="80" y="48" width="12" height="40" rx="6" fill="#ececec"/>
        <ellipse cx="152" cy="46" rx="20" ry="17" fill="#fff"/><rect x="148" y="48" width="12" height="40" rx="6" fill="#ececec"/>
      </g>
    </svg>`;
  }

  function charger() {
    return `<svg viewBox="0 0 240 240" class="art art--charger" aria-hidden="true">
      <rect x="62" y="70" width="104" height="104" rx="18" fill="#f4f4f4"/>
      <rect x="62" y="70" width="104" height="104" rx="18" fill="none" stroke="rgba(0,0,0,.08)" stroke-width="2"/>
      <rect x="94" y="40" width="10" height="32" rx="3" fill="#c9c9c9"/><rect x="124" y="40" width="10" height="32" rx="3" fill="#c9c9c9"/>
      <rect x="104" y="162" width="20" height="10" rx="3" fill="#bdbdbd"/>
      <path class="art__cable" d="M114 174 C 114 220, 200 200, 210 140 S 190 60, 230 40" fill="none" stroke="#f4f4f4" stroke-width="7" stroke-linecap="round"/>
      <text x="114" y="128" text-anchor="middle" font-family="Space Grotesk, sans-serif" font-size="22" font-weight="700" fill="#ff4a1c">20W</text>
    </svg>`;
  }

  function magCharger() {
    return `<svg viewBox="0 0 240 240" class="art art--mag" aria-hidden="true">
      <circle cx="110" cy="120" r="74" fill="#e9e9ea"/>
      <circle cx="110" cy="120" r="64" fill="#f7f7f7"/>
      <circle class="art__pulse" cx="110" cy="120" r="40" fill="none" stroke="#ff4a1c" stroke-width="3"/>
      <circle cx="110" cy="120" r="22" fill="none" stroke="#d0d0d0" stroke-width="2"/>
      <path d="M180 140 C 210 170, 220 200, 236 230" stroke="#eee" stroke-width="7" fill="none" stroke-linecap="round"/>
    </svg>`;
  }

  function watch(band = "#ff4a1c") {
    const s = id("ws");
    return `<svg viewBox="0 0 200 280" class="art art--watch" aria-hidden="true">
      <defs><radialGradient id="${s}" cx=".5" cy=".4" r=".7"><stop offset="0" stop-color="#ff6a00"/><stop offset="1" stop-color="#140400"/></radialGradient></defs>
      <rect x="62" y="0" width="76" height="80" rx="14" fill="${band}"/><rect x="62" y="200" width="76" height="80" rx="14" fill="${band}"/>
      <rect x="40" y="60" width="120" height="150" rx="34" fill="#2b2d31"/>
      <rect x="48" y="68" width="104" height="134" rx="28" fill="#000"/>
      <circle cx="100" cy="135" r="38" fill="url(#${s})"/>
      <text x="100" y="142" text-anchor="middle" font-family="Space Grotesk, sans-serif" font-size="22" font-weight="600" fill="#fff">10:09</text>
      <rect x="158" y="104" width="8" height="30" rx="4" fill="#45474c"/>
    </svg>`;
  }

  function powerbank(color = "#f2f2f2") {
    return `<svg viewBox="0 0 200 280" class="art art--bank" aria-hidden="true">
      <rect x="30" y="20" width="140" height="240" rx="30" fill="${color}"/>
      <circle cx="100" cy="120" r="44" fill="none" stroke="rgba(0,0,0,.12)" stroke-width="3"/>
      <g class="art__bars"><rect x="70" y="214" width="12" height="8" rx="3" fill="#ff4a1c"/><rect x="88" y="214" width="12" height="8" rx="3" fill="#ff4a1c"/><rect x="106" y="214" width="12" height="8" rx="3" fill="#ff4a1c"/><rect x="124" y="214" width="12" height="8" rx="3" fill="#ddd"/></g>
    </svg>`;
  }

  function tracker() {
    return `<svg viewBox="0 0 240 240" class="art art--tracker" aria-hidden="true">
      <circle class="art__pulse" cx="120" cy="120" r="96" fill="none" stroke="#ff4a1c" stroke-width="2" opacity=".5"/>
      <circle cx="120" cy="120" r="70" fill="#f6f6f6"/>
      <circle cx="120" cy="120" r="56" fill="#fff" stroke="rgba(0,0,0,.08)"/>
      <circle cx="120" cy="120" r="12" fill="#ff4a1c"/>
    </svg>`;
  }

  function cable() {
    return `<svg viewBox="0 0 240 240" class="art art--cable" aria-hidden="true">
      <path class="art__cable" d="M40 200 C 20 120, 120 150, 110 90 S 200 30, 210 110 S 120 210, 190 210" fill="none" stroke="#f3f3f3" stroke-width="8" stroke-linecap="round"/>
      <rect x="28" y="196" width="24" height="34" rx="5" fill="#e6e6e6"/><rect x="34" y="226" width="12" height="10" rx="2" fill="#b9b9b9"/>
      <rect x="180" y="200" width="22" height="30" rx="5" fill="#e6e6e6" transform="rotate(-30 191 215)"/>
    </svg>`;
  }

  function lensguard() {
    return `<svg viewBox="0 0 240 240" class="art art--lensguard" aria-hidden="true">
      <rect x="30" y="30" width="180" height="180" rx="54" fill="#1c1e23" stroke="rgba(255,255,255,.12)"/>
      ${[[85, 85], [85, 160], [158, 122]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="34" fill="none" stroke="#ff4a1c" stroke-width="4"/>` + lens(x, y, 24)).join("")}
    </svg>`;
  }

  /** Tablet de frente */
  function tablet(color = "#9fb7d9") {
    const s = id("tb");
    return `<svg viewBox="0 0 260 340" class="art art--tablet" aria-hidden="true">
      <defs><linearGradient id="${s}" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#0a0a0a"/><stop offset=".55" stop-color="#ff3a14"/><stop offset="1" stop-color="#ff8a00"/></linearGradient></defs>
      <rect x="6" y="6" width="248" height="328" rx="26" fill="${shade(color, -10)}" stroke="${shade(color, 30)}" stroke-width="2"/>
      <rect x="16" y="16" width="228" height="308" rx="16" fill="#050505"/>
      <rect x="22" y="22" width="216" height="296" rx="12" fill="url(#${s})"/>
      <g class="art__swirl" style="transform-origin:130px 170px"><path d="M30 290 C 90 170, 170 280, 232 70" fill="none" stroke="rgba(255,255,255,.35)" stroke-width="2"/><path d="M30 260 C 100 140, 180 250, 232 40" fill="none" stroke="rgba(255,255,255,.16)" stroke-width="12"/></g>
      <circle cx="130" cy="11" r="2.5" fill="#222"/>
    </svg>`;
  }

  /** Dron plegable visto desde arriba */
  function drone() {
    const rotor = (x, y) => `<g><circle cx="${x}" cy="${y}" r="44" fill="rgba(255,255,255,.05)" stroke="rgba(255,255,255,.14)"/><g class="art__rotor" style="transform-origin:${x}px ${y}px"><rect x="${x - 42}" y="${y - 3}" width="84" height="6" rx="3" fill="#cfd2d6"/><rect x="${x - 3}" y="${y - 42}" width="6" height="84" rx="3" fill="#9a9da3" opacity=".5"/></g><circle cx="${x}" cy="${y}" r="9" fill="#3a3c41" stroke="#ff4a1c" stroke-width="2"/></g>`;
    return `<svg viewBox="0 0 400 280" class="art art--drone art--wide" aria-hidden="true">
      <path d="M200 140 L82 62 M200 140 L318 62 M200 140 L82 218 M200 140 L318 218" stroke="#5b5e64" stroke-width="12" stroke-linecap="round"/>
      ${rotor(82, 62)}${rotor(318, 62)}${rotor(82, 218)}${rotor(318, 218)}
      <rect x="160" y="96" width="80" height="96" rx="30" fill="#e9eaec"/><rect x="170" y="104" width="60" height="22" rx="10" fill="#c6c8cc"/>
      ${lens(200, 196, 13)}
    </svg>`;
  }

  /** Cámara de bolsillo con estabilizador */
  function gimbalcam() {
    return `<svg viewBox="0 0 200 340" class="art art--gimbal" aria-hidden="true">
      <rect x="62" y="120" width="76" height="214" rx="26" fill="#2b2d31" stroke="rgba(255,255,255,.12)"/>
      <rect x="74" y="146" width="52" height="70" rx="8" fill="#050505"/><rect x="78" y="150" width="44" height="62" rx="5" fill="#ff4a1c" opacity=".85"/>
      <circle cx="100" cy="250" r="10" fill="#45474c"/><circle cx="100" cy="284" r="6" fill="#ff4a1c"/>
      <rect x="84" y="96" width="32" height="32" rx="6" fill="#3a3c41"/>
      <circle cx="100" cy="62" r="52" fill="#26282c" stroke="rgba(255,255,255,.14)"/>${lens(100, 62, 30)}
    </svg>`;
  }

  /** Cámara de acción */
  function actioncam() {
    return `<svg viewBox="0 0 300 240" class="art art--action art--wide" aria-hidden="true">
      <rect x="10" y="30" width="280" height="190" rx="28" fill="#1f2125" stroke="rgba(255,255,255,.14)"/>
      <rect x="10" y="30" width="280" height="40" rx="20" fill="#2c2e33"/>
      <rect x="196" y="16" width="56" height="18" rx="6" fill="#ff4a1c"/>
      <rect x="30" y="92" width="96" height="96" rx="14" fill="#050505"/><rect x="36" y="98" width="84" height="84" rx="10" fill="#ff4a1c" opacity=".8"/>
      ${lens(214, 140, 46)}
    </svg>`;
  }

  /** Freidora de aire */
  function airfryer(kind) {
    const g = id("af");
    return `<svg viewBox="0 0 300 300" class="art art--airfryer art--wide" aria-hidden="true">
      <defs><linearGradient id="${g}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3a3c41"/><stop offset="1" stop-color="#121316"/></linearGradient></defs>
      <path d="M60 40 Q60 16 86 16 H214 Q240 16 240 40 L262 262 Q264 284 240 284 H60 Q36 284 38 262 Z" fill="url(#${g})" stroke="rgba(255,255,255,.12)"/>
      <rect x="104" y="40" width="92" height="44" rx="12" fill="#050505"/><text x="150" y="70" text-anchor="middle" font-family="Space Grotesk, sans-serif" font-size="22" font-weight="600" fill="#ff6a00">180°</text>
      ${kind === "dual" ? `<path d="M52 150 H147 V266 H60 Q43 266 44 250 Z" fill="#1a1b1e" stroke="rgba(255,255,255,.1)"/><path d="M153 150 H248 L256 250 Q257 266 240 266 H153 Z" fill="#1a1b1e" stroke="rgba(255,255,255,.1)"/><rect x="74" y="176" width="48" height="16" rx="8" fill="#ff4a1c"/><rect x="178" y="176" width="48" height="16" rx="8" fill="#ff4a1c"/>`
        : `<path d="M52 150 H248 L256 250 Q257 266 240 266 H60 Q43 266 44 250 Z" fill="#1a1b1e" stroke="rgba(255,255,255,.1)"/><rect x="116" y="176" width="68" height="18" rx="9" fill="#ff4a1c"/>`}
    </svg>`;
  }

  /** Aspiradora robot */
  function robot(kind) {
    if (kind === "base") return `<svg viewBox="0 0 400 300" class="art art--robot art--wide" aria-hidden="true">
      <path d="M250 40 Q250 20 270 20 H370 Q390 20 390 40 V280 H250 Z" fill="#e9eaec" stroke="rgba(0,0,0,.12)"/>
      <rect x="270" y="44" width="100" height="70" rx="12" fill="#cfd1d5"/><rect x="270" y="126" width="100" height="70" rx="12" fill="#d9dbde"/>
      <circle cx="320" cy="232" r="7" fill="#ff4a1c"/>
      <circle cx="150" cy="190" r="104" fill="#f2f3f5" stroke="rgba(0,0,0,.1)"/><circle cx="150" cy="190" r="88" fill="none" stroke="#cfd1d5" stroke-width="2"/>
      <circle cx="150" cy="156" r="26" fill="#2b2d31"/><circle cx="150" cy="156" r="9" fill="#ff4a1c"/>
    </svg>`;
    return `<svg viewBox="0 0 300 300" class="art art--robot art--wide" aria-hidden="true">
      <circle cx="150" cy="150" r="138" fill="#e9eaec" stroke="rgba(0,0,0,.1)"/>
      <circle cx="150" cy="150" r="118" fill="none" stroke="#cfd1d5" stroke-width="2"/>
      <circle cx="150" cy="104" r="34" fill="#2b2d31"/><circle cx="150" cy="104" r="12" fill="#ff4a1c"/>
      <rect x="112" y="186" width="76" height="12" rx="6" fill="#b9bbc0"/>
      <path d="M22 150 A128 128 0 0 1 278 150" fill="none" stroke="#ff4a1c" stroke-width="6" stroke-linecap="round" opacity=".7"/>
    </svg>`;
  }

  /** Vaporizador portátil */
  function vaporizer() {
    return `<svg viewBox="0 0 160 340" class="art art--vapor" aria-hidden="true">
      <rect x="44" y="6" width="72" height="44" rx="20" fill="#1a1b1e"/>
      <rect x="22" y="40" width="116" height="292" rx="40" fill="#2b2d31" stroke="rgba(255,255,255,.12)"/>
      <rect x="54" y="96" width="52" height="64" rx="10" fill="#050505"/><text x="80" y="136" text-anchor="middle" font-family="Space Grotesk, sans-serif" font-size="18" font-weight="600" fill="#ff6a00">190°</text>
      <circle cx="80" cy="210" r="16" fill="#ff4a1c"/><rect x="62" y="252" width="36" height="8" rx="4" fill="#45474c"/>
    </svg>`;
  }

  /** Termo con pico cebador */
  function thermos(color = "#1c1c1c", kind) {
    const g = id("th");
    return `<svg viewBox="0 0 160 360" class="art art--thermos" aria-hidden="true">
      <defs><linearGradient id="${g}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${shade(color, -20)}"/><stop offset=".45" stop-color="${shade(color, 34)}"/><stop offset="1" stop-color="${shade(color, -30)}"/></linearGradient></defs>
      <rect x="46" y="4" width="68" height="46" rx="12" fill="#2b2d31"/><path d="M114 22 h22 q8 0 8 8 v6 h-30z" fill="#2b2d31"/>
      <rect x="40" y="46" width="80" height="14" rx="4" fill="#45474c"/>
      <rect x="26" y="58" width="108" height="296" rx="30" fill="url(#${g})"/>
      <rect x="26" y="300" width="108" height="10" fill="rgba(0,0,0,.18)"/>
      ${kind === "plain" ? `<rect x="50" y="150" width="60" height="26" rx="4" fill="rgba(255,255,255,.12)"/><path d="M134 110 q22 0 22 30 v80 q0 30 -22 30" fill="none" stroke="#2b2d31" stroke-width="10"/>` : `<circle cx="80" cy="180" r="18" fill="none" stroke="#ff4a1c" stroke-width="7" stroke-dasharray="95 18" transform="rotate(-58 80 180)"/>`}
    </svg>`;
  }

  /** Mate térmico con bombilla */
  function mate(color = "#1c1c1c", kind) {
    const g = id("mt");
    return `<svg viewBox="0 0 220 280" class="art art--mate" aria-hidden="true">
      <defs><linearGradient id="${g}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${shade(color, -20)}"/><stop offset=".45" stop-color="${shade(color, 34)}"/><stop offset="1" stop-color="${shade(color, -30)}"/></linearGradient></defs>
      <path d="M132 120 L176 10" stroke="#c9ccd1" stroke-width="8" stroke-linecap="round"/><rect x="164" y="2" width="22" height="12" rx="5" fill="#c9ccd1" transform="rotate(22 175 8)"/>
      <path d="M34 98 H186 L176 246 Q174 272 148 272 H72 Q46 272 44 246 Z" fill="url(#${g})"/>
      <ellipse cx="110" cy="98" rx="76" ry="16" fill="${shade(color, -40)}"/><ellipse cx="110" cy="98" rx="62" ry="10" fill="#4f7a3a"/>
      ${kind === "plain" ? `<rect x="88" y="176" width="44" height="18" rx="3" fill="rgba(255,255,255,.12)"/>` : `<circle cx="110" cy="186" r="16" fill="none" stroke="#ff4a1c" stroke-width="6" stroke-dasharray="84 16" transform="rotate(-58 110 186)"/>`}
    </svg>`;
  }

  /** Vaso térmico con tapa */
  function tumbler(color = "#ff4a1c", kind) {
    const g = id("tu");
    return `<svg viewBox="0 0 200 320" class="art art--tumbler" aria-hidden="true">
      <defs><linearGradient id="${g}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${shade(color, -24)}"/><stop offset=".45" stop-color="${shade(color, 30)}"/><stop offset="1" stop-color="${shade(color, -34)}"/></linearGradient></defs>
      ${kind === "quencher" ? `<path d="M122 2 L110 40" stroke="${shade(color, -50)}" stroke-width="9" stroke-linecap="round"/><path d="M160 80 h18 q18 0 18 22 v90 q0 26 -22 26 h-20" fill="none" stroke="${shade(color, -10)}" stroke-width="16" stroke-linejoin="round"/>` : ""}
      <rect x="26" y="14" width="148" height="34" rx="14" fill="${kind === "quencher" ? shade(color, 10) : "#2b2d31"}"/>${kind === "quencher" ? "" : `<rect x="118" y="20" width="36" height="10" rx="5" fill="#45474c"/>`}
      <path d="M32 48 H168 L152 300 Q150 314 136 314 H64 Q50 314 48 300 Z" fill="url(#${g})"/>
      ${kind === "quencher" ? `<path d="M48 250 H152" stroke="rgba(0,0,0,.15)" stroke-width="3"/>` : `<circle cx="100" cy="170" r="20" fill="none" stroke="rgba(255,255,255,.85)" stroke-width="7" stroke-dasharray="105 20" transform="rotate(-58 100 170)"/>`}
    </svg>`;
  }

  const map = { lensguard, phone, phoneFront, laptop, case: phoneCase, glass, earbuds, charger, mag: magCharger, watch, powerbank, tracker, cable, tablet, drone, gimbalcam, actioncam, airfryer, robot, vaporizer, thermos, mate, tumbler };

  window.Art = {
    render(type, ...args) { return (map[type] || phone)(...args); },
    shade,
  };
})();
