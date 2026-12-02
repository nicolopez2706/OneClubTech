/* Navidad: guía de regalos, cuenta regresiva, nieve y regalos por presupuesto */
OC.ready.then(() => {
  const { $, $$, esc } = OC;
  let max = 50;

  function renderGifts() {
    $("#giftGuide").innerHTML = OC.gifts.map((g) => {
      const p = OC.byId(g.pid); if (!p) return "";
      return `<a class="gift" href="${OC.url(p)}"><span class="gift__ribbon"></span><span class="gift__k">${esc(g.title)}</span>
        <div class="gift__art">${OC.art(p)}</div><h4>${esc(p.name)}</h4><p>${esc(g.note)}</p>
        <div class="gift__foot"><span class="price">${OC.hasRange(p) ? '<span class="price__from">Desde </span>' : ""}${OC.fmt(p.price)}</span><span class="add-btn" aria-hidden="true">→</span></div></a>`;
    }).join("");
  }
  function renderBudget() {
    $("#budgetGrid").innerHTML = OC.products.filter((p) => p.price <= max).sort((a, b) => (max > 1000 ? a.rank - b.rank : b.price - a.price)).slice(0, 8).map(OC.card).join("");
  }
  $("#budget").addEventListener("click", (e) => {
    const b = e.target.closest("[data-max]"); if (!b) return;
    max = +b.dataset.max; $$("#budget .chip").forEach((c) => c.classList.toggle("is-active", c === b)); renderBudget();
  });

  function tick() {
    const now = new Date();
    let target = new Date(now.getFullYear(), 11, 24);
    if (now > new Date(now.getFullYear(), 11, 25, 23, 59)) target = new Date(now.getFullYear() + 1, 11, 24);
    const diff = Math.max(0, target - now);
    const v = { d: Math.floor(diff / 864e5), h: Math.floor(diff / 36e5) % 24, m: Math.floor(diff / 6e4) % 60, s: Math.floor(diff / 1e3) % 60 };
    Object.entries(v).forEach(([k, n]) => { const el = $(`[data-cd="${k}"]`), t = String(n).padStart(2, "0"); if (el.textContent !== t) el.textContent = t; });
  }
  tick(); setInterval(tick, 1000);

  (function snow() {
    const cv = $("#snow"); if (!cv || OC.reduceMotion) return;
    const ctx = cv.getContext("2d"), dpr = Math.min(2, devicePixelRatio || 1);
    let W, H, flakes = [], running = false;
    function size() {
      W = cv.offsetWidth; H = cv.offsetHeight; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      flakes = Array.from({ length: Math.round(W / 14) }, () => ({ x: Math.random() * W, y: Math.random() * H, r: Math.random() * 1.8 + 0.4, s: Math.random() * 0.6 + 0.25, w: Math.random() * 6.3, o: Math.random() * 0.5 + 0.2, hot: Math.random() < 0.15 }));
    }
    function frame() {
      if (!running) return;
      ctx.clearRect(0, 0, W, H);
      flakes.forEach((f) => { f.y += f.s; f.w += 0.01; f.x += Math.sin(f.w) * 0.3; if (f.y > H) { f.y = -4; f.x = Math.random() * W; }
        ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 7); ctx.fillStyle = f.hot ? `rgba(255,106,0,${f.o})` : `rgba(255,255,255,${f.o})`; ctx.fill(); });
      requestAnimationFrame(frame);
    }
    size(); addEventListener("resize", size);
    new IntersectionObserver(([e]) => { running = e.isIntersecting; if (running) frame(); }).observe(cv);
  })();

  renderGifts(); renderBudget();
  OC.on("currency", () => { renderGifts(); renderBudget(); });
});
