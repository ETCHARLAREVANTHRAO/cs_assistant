export function mountOrbit(cta, signal, reduced) {
  const canvas = cta.querySelector("canvas");
  const ctx = canvas.getContext("2d");
  let visible = false, frame, previous, time = 0;
  let tx = 0, ty = 0, x = 0, y = 0;
  let w, h, gradient;

  function resize() {
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    const scale = Math.min(devicePixelRatio, w < 600 ? 1.5 : 2);
    canvas.width = Math.round(w * scale);
    canvas.height = Math.round(h * scale);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    gradient = ctx.createLinearGradient(0, h, 0, h * .14);
    gradient.addColorStop(0, "#0f766e");
    gradient.addColorStop(.36, "#10b981");
    gradient.addColorStop(.69, "#99f6e4");
    gradient.addColorStop(1, "#0f766e");
    refresh();
  }

  function draw(now) {
    const fixed = reduced();
    const dt = previous ? Math.min(.05, (now - previous) / 1000) : 0;
    previous = now;
    time += dt;
    x = fixed ? 0 : x + (tx - x) * dt * 4;
    y = fixed ? 0 : y + (ty - y) * dt * 4;
    ctx.clearRect(0, 0, w, h);
    const mobile = w < 640;
    const count = mobile ? 23 : 36;
    ctx.strokeStyle = gradient;
    ctx.lineWidth = mobile ? .65 : .8;

    // Mirror two fans of tilted ellipses, with independent phase and depth.
    for (const side of [-1, 1]) {
      const phase = time * .27 + side * .75;
      for (let i = 0; i < count; i++) {
        const u = i / (count - 1);
        const twist = phase + u * 3.8;
        const depth = Math.sin(twist);
        const cx = w * (.5 + side * (.41 - .16 * u)) + x * (16 + depth * 9);
        const cy = h * (.68 + .23 * u + .055 * depth) + y * (14 + 9 * u);
        const rx = w * (.39 + .12 * u + .025 * Math.cos(twist));
        const ry = h * (.12 + .22 * u + .055 * Math.cos(twist));
        const tilt = side * Math.atan(h / w * (1.08 - 1.9 * u + .24 * depth));
        ctx.globalAlpha = .18 + .15 * u + .065 * depth;
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx, ry, tilt, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.fillStyle = "#ccfbf1";
    for (let i = 1; i <= (mobile ? 24 : 68); i++) {
      const px = (i * .618 % 1) * w + 9 * Math.sin(time * .21 + i) + x * 18;
      const py = (i * .373 % 1) * h + 14 * Math.cos(time * .32 + i) + y * 12;
      ctx.globalAlpha = .38 + .24 * Math.sin(i + time * .68);
      ctx.beginPath();
      ctx.arc(px, py, .5 + (i % 5) * .2, 0, Math.PI * 2);
      ctx.fill();
    }
    if (!fixed) frame = requestAnimationFrame(draw);
  }

  function refresh() {
    cancelAnimationFrame(frame);
    previous = 0;
    if (visible && !document.hidden && w && h) draw(performance.now());
  }
  const viewport = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) cta.parentElement.classList.add("revealed");
    refresh();
  });
  const size = new ResizeObserver(resize);
  size.observe(cta);
  viewport.observe(cta);
  document.addEventListener("visibilitychange", refresh, { signal });
  cta.addEventListener("pointermove", (event) => {
    if (event.pointerType !== "mouse" || reduced()) return;
    const rect = cta.getBoundingClientRect();
    tx = (event.clientX - rect.left) / rect.width * 2 - 1;
    ty = (event.clientY - rect.top) / rect.height * 2 - 1;
  }, { signal });
  cta.addEventListener("pointerleave", () => { tx = ty = 0; }, { signal });
  signal.addEventListener("abort", () => {
    cancelAnimationFrame(frame);
    size.disconnect();
    viewport.disconnect();
  });
  return refresh;
}
