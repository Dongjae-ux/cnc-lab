/* =====================================================================
   C&C LAB - 메인 상단 움직이는 그림 (Canvas)
   미생물(미세조류·아세토젠), 기체 분자(CO2·H2·CH4·에탄올) 기포, 액체 흐름을
   은은하게 움직이는 배경으로 그립니다. 마우스를 움직이면 살짝 따라옵니다.
   색은 아래 COLOR 값만 바꾸면 됩니다.
   ===================================================================== */
window.initHero = function () {
  "use strict";
  const canvas = document.getElementById("hero-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const COLOR = {
    bgTop: "#061a11",
    bgBottom: "#0c3524",
    glow: "63,157,75",      // 초록 빛무리 (RGB)
    glow2: "40,140,150",    // 청록 빛무리 (RGB)
    cell: "63,157,75",      // 미세조류 세포
    cellEdge: "190,232,150",
    rod: "120,200,130",     // 막대 모양 미생물(아세토젠)
    bubble: "255,255,255",
    wave: "31,122,58",
  };
  const LABELS = ["CO₂", "H₂", "CO₂", "H₂", "CH₄", "C₂H₅OH", "CO₂", "H₂"];

  let W = 0, H = 0, t = 0, raf = 0, visible = true, lastTs = 0;
  const mouse = { x: 0.5, y: 0.5, tx: 0.5, ty: 0.5 };
  const rnd = (a, b) => a + Math.random() * (b - a);
  let cells = [], rods = [], bubbles = [], motes = [];

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = canvas.clientWidth; H = canvas.clientHeight;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    init();
    if (reduce) draw(0);
  }

  function init() {
    const n = Math.max(7, Math.round(W / 100));   // 숫자를 키우면 미생물이 적어집니다
    cells = Array.from({ length: n }, () => ({
      x: rnd(0.3, 1.02) * W, y: rnd(0.04, 0.96) * H,
      r: rnd(14, 38), ph: rnd(0, Math.PI * 2), sp: rnd(0.12, 0.35), rot: rnd(0, Math.PI * 2),
      depth: rnd(0.35, 1),
      dots: Array.from({ length: 3 + Math.floor(Math.random() * 3) }, () => ({ a: rnd(0, Math.PI * 2), d: rnd(0.15, 0.55), r: rnd(0.14, 0.26) })),
    }));
    rods = Array.from({ length: Math.round(n * 0.7) }, () => ({
      x: rnd(0.25, 1.02) * W, y: rnd(0.05, 0.95) * H,
      len: rnd(26, 48), w: rnd(8, 13), a: rnd(0, Math.PI * 2), spin: rnd(-0.25, 0.25),
      sp: rnd(0.1, 0.3), ph: rnd(0, 6.28), depth: rnd(0.3, 0.9),
    }));
    bubbles = Array.from({ length: Math.round(n * 2.2) }, (_, i) => newBubble(i % 5 === 0, true));
    motes = Array.from({ length: Math.round(n * 4) }, () => ({ x: rnd(0, W), y: rnd(0, H), r: rnd(0.6, 1.8), vx: rnd(4, 14), vy: rnd(-8, -2), a: rnd(0.15, 0.45) }));
  }

  function newBubble(labeled, spread) {
    return {
      x: rnd(0.05, 1.0) * W, y: spread ? rnd(0, 1) * H : H + 30,
      r: labeled ? rnd(13, 19) : rnd(2.5, 7),
      vy: labeled ? rnd(14, 24) : rnd(18, 40), ph: rnd(0, 6.28), sway: rnd(6, 16),
      label: labeled ? LABELS[Math.floor(Math.random() * LABELS.length)] : null,
      depth: rnd(0.3, 1),
    };
  }

  /* ---------- 그리기 ---------- */
  function drawBackground() {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, COLOR.bgTop); g.addColorStop(1, COLOR.bgBottom);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

    const px = (mouse.x - 0.5) * 40, py = (mouse.y - 0.5) * 30;
    let r1 = ctx.createRadialGradient(W * 0.72 + px, H * 0.45 + py, 0, W * 0.72 + px, H * 0.45 + py, W * 0.42);
    r1.addColorStop(0, `rgba(${COLOR.glow},0.38)`); r1.addColorStop(1, `rgba(${COLOR.glow},0)`);
    ctx.fillStyle = r1; ctx.fillRect(0, 0, W, H);
    let r2 = ctx.createRadialGradient(W * 0.3 - px, H * 0.95 - py, 0, W * 0.3 - px, H * 0.95 - py, W * 0.35);
    r2.addColorStop(0, `rgba(${COLOR.glow2},0.28)`); r2.addColorStop(1, `rgba(${COLOR.glow2},0)`);
    ctx.fillStyle = r2; ctx.fillRect(0, 0, W, H);
  }

  function drawWaves(time) {
    const layers = [
      { base: 0.86, amp: 14, k: 0.006, sp: 0.5, a: 0.22 },
      { base: 0.9, amp: 18, k: 0.0045, sp: -0.35, a: 0.18 },
      { base: 0.94, amp: 10, k: 0.008, sp: 0.7, a: 0.16 },
    ];
    layers.forEach((L, i) => {
      ctx.beginPath();
      ctx.moveTo(0, H);
      for (let x = 0; x <= W; x += 8) {
        const y = H * L.base + Math.sin(x * L.k + time * L.sp + i) * L.amp + Math.sin(x * L.k * 2.3 - time * L.sp * 0.6) * L.amp * 0.4;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(W, H); ctx.closePath();
      const g = ctx.createLinearGradient(0, H * L.base - 30, 0, H);
      g.addColorStop(0, `rgba(${COLOR.wave},${L.a})`); g.addColorStop(1, `rgba(${COLOR.wave},0)`);
      ctx.fillStyle = g; ctx.fill();
    });
  }

  function drawCell(c, time) {
    const px = (mouse.x - 0.5) * 30 * c.depth, py = (mouse.y - 0.5) * 20 * c.depth;
    const x = c.x + Math.sin(time * c.sp + c.ph) * 10 + px;
    const y = c.y + Math.cos(time * c.sp * 0.8 + c.ph) * 8 + py;
    const s = 1 + Math.sin(time * 0.9 + c.ph) * 0.05;
    const alpha = 0.35 + c.depth * 0.4;
    ctx.save(); ctx.translate(x, y); ctx.rotate(c.rot + time * 0.05); ctx.scale(s, s);
    const glow = ctx.createRadialGradient(0, 0, c.r * 0.5, 0, 0, c.r * 2);
    glow.addColorStop(0, `rgba(124,194,66,${0.18 * c.depth})`); glow.addColorStop(1, "rgba(124,194,66,0)");
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, 0, c.r * 2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(0, 0, c.r * 1.06, c.r * 0.94, 0, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(${COLOR.cell},${alpha * 0.55})`; ctx.fill();
    ctx.lineWidth = 1.5; ctx.strokeStyle = `rgba(${COLOR.cellEdge},${alpha})`; ctx.stroke();
    c.dots.forEach((d) => {
      ctx.beginPath();
      ctx.arc(Math.cos(d.a + time * 0.2) * c.r * d.d, Math.sin(d.a + time * 0.2) * c.r * d.d, c.r * d.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(200,240,140,${alpha * 0.8})`; ctx.fill();
    });
    ctx.restore();
  }

  function drawRod(r, time) {
    const px = (mouse.x - 0.5) * 24 * r.depth, py = (mouse.y - 0.5) * 16 * r.depth;
    const x = r.x + Math.sin(time * r.sp + r.ph) * 14 + px;
    const y = r.y + Math.cos(time * r.sp * 0.7 + r.ph) * 10 + py;
    const alpha = 0.3 + r.depth * 0.4;
    ctx.save(); ctx.translate(x, y); ctx.rotate(r.a + Math.sin(time * 0.3 + r.ph) * 0.3 + time * r.spin * 0.2);
    ctx.beginPath();
    const L = r.len, w = r.w;
    ctx.roundRect ? ctx.roundRect(-L / 2, -w / 2, L, w, w / 2) : ctx.rect(-L / 2, -w / 2, L, w);
    ctx.fillStyle = `rgba(${COLOR.rod},${alpha * 0.45})`; ctx.fill();
    ctx.lineWidth = 1.2; ctx.strokeStyle = `rgba(${COLOR.cellEdge},${alpha * 0.8})`; ctx.stroke();
    ctx.beginPath(); ctx.arc(-L * 0.18, 0, w * 0.18, 0, Math.PI * 2); ctx.arc(L * 0.18, 0, w * 0.18, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(210,245,160,${alpha * 0.8})`; ctx.fill();
    ctx.restore();
  }

  function drawBubble(b, time, dt) {
    if (!reduce) {
      b.y -= b.vy * dt;
      if (b.y < -40) Object.assign(b, newBubble(!!b.label, false));
    }
    const px = (mouse.x - 0.5) * 18 * b.depth;
    const x = b.x + Math.sin(time * 1.2 + b.ph) * b.sway + px;
    const y = b.y;
    // 왼쪽(글자 영역)에서는 더 투명하게
    const fade = Math.min(1, 0.35 + (x / W) * 1.1);
    const alpha = (0.35 + b.depth * 0.5) * fade;
    ctx.beginPath(); ctx.arc(x, y, b.r, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(${COLOR.bubble},${alpha * 0.08})`; ctx.fill();
    ctx.lineWidth = b.label ? 1.4 : 1; ctx.strokeStyle = `rgba(${COLOR.bubble},${alpha * 0.55})`; ctx.stroke();
    ctx.beginPath(); ctx.ellipse(x - b.r * 0.35, y - b.r * 0.4, b.r * 0.22, b.r * 0.14, -0.6, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(${COLOR.bubble},${alpha * 0.7})`; ctx.fill();
    if (b.label) {
      ctx.font = `600 ${b.r * 0.72}px "Noto Sans KR", sans-serif`;
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillStyle = `rgba(230,255,220,${alpha})`;
      ctx.fillText(b.label, x, y + 0.5);
    }
  }

  function drawMotes(dt) {
    ctx.fillStyle = "rgba(200,240,180,0.35)";
    motes.forEach((m) => {
      if (!reduce) {
        m.x += m.vx * dt; m.y += m.vy * dt;
        if (m.x > W + 5) m.x = -5; if (m.y < -5) m.y = H + 5;
      }
      ctx.globalAlpha = m.a;
      ctx.beginPath(); ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2); ctx.fill();
    });
    ctx.globalAlpha = 1;
  }

  function drawTextShade() {
    const g = ctx.createLinearGradient(0, 0, W * 0.62, 0);
    g.addColorStop(0, "rgba(3,14,9,0.78)"); g.addColorStop(0.55, "rgba(3,14,9,0.35)"); g.addColorStop(1, "rgba(3,14,9,0)");
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    const v = ctx.createLinearGradient(0, 0, 0, H);
    v.addColorStop(0, "rgba(0,0,0,0.25)"); v.addColorStop(0.3, "rgba(0,0,0,0)"); v.addColorStop(1, "rgba(0,0,0,0.25)");
    ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
  }

  function draw(dt) {
    mouse.x += (mouse.tx - mouse.x) * 0.04; mouse.y += (mouse.ty - mouse.y) * 0.04;
    drawBackground();
    drawMotes(dt);
    drawWaves(t);
    rods.forEach((r) => drawRod(r, t));
    cells.forEach((c) => drawCell(c, t));
    bubbles.forEach((b) => drawBubble(b, t, dt));
    drawTextShade();
  }

  function loop(ts) {
    const dt = Math.min(0.05, (ts - lastTs) / 1000 || 0.016);
    lastTs = ts; t += dt;
    if (visible) draw(dt);
    raf = requestAnimationFrame(loop);
  }

  /* ---------- 이벤트 ---------- */
  window.addEventListener("resize", resize);
  canvas.parentElement.addEventListener("mousemove", (e) => {
    const r = canvas.getBoundingClientRect();
    mouse.tx = (e.clientX - r.left) / r.width; mouse.ty = (e.clientY - r.top) / r.height;
  });
  canvas.parentElement.addEventListener("mouseleave", () => { mouse.tx = 0.5; mouse.ty = 0.5; });
  if ("IntersectionObserver" in window) {
    new IntersectionObserver((en) => { visible = en[0].isIntersecting; }).observe(canvas);
  }
  document.addEventListener("visibilitychange", () => { visible = !document.hidden; });

  resize();
  if (!reduce) raf = requestAnimationFrame(loop);
};
