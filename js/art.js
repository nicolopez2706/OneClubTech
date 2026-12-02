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
  function phoneFront() {
    const w = id("wf"), w2 = id("wf2");
    return `<svg viewBox="0 0 200 400" class="art art--front" aria-hidden="true">
      <defs>
        <radialGradient id="${w}" cx=".3" cy=".75" r=".9"><stop offset="0" stop-color="#ff6a00"/><stop offset=".35" stop-color="#ff2e12"/><stop offset=".7" stop-color="#3a0800"/><stop offset="1" stop-color="#050505"/></radialGradient>
        <linearGradient id="${w2}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff2e12"/><stop offset="1" stop-color="#ff6a00"/></linearGradient>
        <clipPath id="${w}c"><rect x="10" y="10" width="180" height="380" rx="30"/></clipPath>
      </defs>
      <rect x="2" y="2" width="196" height="396" rx="38" fill="#2a2c31"/>
      <rect x="6" y="6" width="188" height="388" rx="34" fill="#050505"/>
      <g clip-path="url(#${w}c)">
        <rect x="10" y="10" width="180" height="380" fill="url(#${w})"/>
        <g class="art__swirl">
          <circle cx="100" cy="250" r="120" fill="none" stroke="url(#${w2})" stroke-width="26" opacity=".55" stroke-dasharray="690 64" transform="rotate(-58 100 250)"/>
          <circle cx="100" cy="250" r="70" fill="none" stroke="#ff8a3d" stroke-width="2" opacity=".5"/>
        </g>
        <text x="100" y="112" text-anchor="middle" font-family="Space Grotesk, sans-serif" font-size="54" font-weight="600" fill="#fff">9:41</text>
        <text x="100" y="58" text-anchor="middle" font-family="Inter, sans-serif" font-size="10" fill="rgba(255,255,255,.8)">miércoles 24 de diciembre</text>
        <rect x="26" y="300" width="148" height="44" rx="14" fill="rgba(0,0,0,.35)" stroke="rgba(255,255,255,.15)"/>
        <circle cx="46" cy="322" r="9" fill="url(#${w2})"/>
        <text x="62" y="318" font-family="Inter, sans-serif" font-size="9" font-weight="600" fill="#fff">One Club</text>
        <text x="62" y="331" font-family="Inter, sans-serif" font-size="7.5" fill="rgba(255,255,255,.75)">Tu pedido está en camino</text>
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

  const map = { lensguard, phone, phoneFront, laptop, case: phoneCase, glass, earbuds, charger, mag: magCharger, watch, powerbank, tracker, cable };

  window.Art = {
    render(type, ...args) { return (map[type] || phone)(...args); },
    shade,
  };
})();
