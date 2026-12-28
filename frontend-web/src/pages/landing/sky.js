export function createSky(canvas, signal) {
  const g = canvas.getContext("2d");
  if (!g) return () => {};
  let frame,
    last = 0,
    still = true,
    flight = 0;
  // A static hero and network need only one draw each in reduced motion.
  let painted = false;
  function update(progress = flight, reduced = still) {
    const next = reduced ? Math.round(progress) : progress;
    if (reduced && still && painted && flight === next) return;
    flight = next;
    still = reduced;
    if (frame && !still && !canvas.hidden && !document.hidden) return;
    cancelAnimationFrame(frame);
    frame = 0;
    if (canvas.hidden || document.hidden) return;
    if (still) {
      x = y = 0;
      draw(0, true);
      painted = true;
    } else frame = requestAnimationFrame(draw);
  }
  signal.addEventListener("abort", () => cancelAnimationFrame(frame));
  document.addEventListener("visibilitychange", () => update(), { signal });
  let w,
    h,
    seed = 4789,
    x = 0,
    y = 0,
    dx = 0,
    dy = 0;
  const rand = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const dust = Array.from({ length: 16500 }, () => [
    rand(),
    rand(),
    rand() + rand() + rand() - 1.5,
    rand(),
    rand(),
  ]);
  function resize() {
    painted = false;
    let d = Math.min(devicePixelRatio, innerWidth < 620 ? 1.5 : 2);
    w = innerWidth;
    h = innerHeight;
    canvas.width = w * d;
    canvas.height = h * d;
    g.setTransform(d, 0, 0, d, 0, 0);
    update();
  }
  window.addEventListener("resize", resize, { signal });
  resize();
  window.addEventListener(
    "pointermove",
    (ev) => {
      dx = ev.clientX / w - 0.5;
      dy = ev.clientY / h - 0.5;
    },
    { signal },
  );
  function draw(ms, force = false) {
    if (!force) {
      frame = requestAnimationFrame(draw);
      if (
        canvas.hidden ||
        still ||
        document.hidden ||
        ms - last < (w < 620 ? 32 : 15)
      )
        return;
      last = ms;
    }
    x += ((still ? 0 : dx) - x) * 0.045;
    y += ((still ? 0 : dy) - y) * 0.045;
    let t = still ? 0 : ms * 0.00014,
      p = flight * 1.4,
      S = Math.sin;
    g.fillStyle = "#030408";
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#c8deff";
    for (let i = 0; i < 1250; i++) {
      let [a, b, z, q, l] = dust[i];
      g.globalAlpha = (0.3 + 0.18 * S(t * 5 + z * 14)) * q + 0.08;
      let n = 0.5 + l * l * 1.4;
      g.fillRect(
        (w * a + x * 25 * q + w) % w,
        (h * b + y * 20 * q - p * 26 * q + 10 * h) % h,
        n,
        n,
      );
    }
    g.save();
    g.translate(w * 0.5 + x * 38, h * (0.57 + 0.16 * S(p)) + y * 31);
    g.rotate(-0.34 + 0.15 * S(p + t * 0.33));
    let f = 1,
      r = Math.hypot(w, h) * 0.61;
    g.globalCompositeOperation = "lighter";
    for (let side of [-1, 1]) {
      let X = side * w * 0.43,
        Y = side * h * 0.12;
      let l = g.createRadialGradient(X, Y, 0, X, Y, r * 0.49);
      l.addColorStop(0, "#315bd678");
      l.addColorStop(0.42, "#153f9f40");
      l.addColorStop(1, "#020d3000");
      g.globalAlpha = 0.9;
      g.fillStyle = l;
      g.fillRect(X - r * 0.5, Y - r * 0.5, r, r);
    }
    for (let i = 0; i < (w < 620 ? 8500 : dust.length); i++) {
      let [a, b, z, q, k] = dust[i],
        j = Math.floor(b * 5),
        v = ((a + t * 0.018 + p * 0.034) % 1) * 2 - 1;
      let X = v * r,
        Y =
          h *
          (0.17 * S(4 * v + t * 0.66 + p + j * 0.18) +
            0.049 * S(v * 8 - t + j * 0.46) +
            0.036 * (j - 2) +
            z * (0.016 + 0.29 * k * k)),
        n = (0.48 + q * q * 1.23) * (w < 620 ? 0.79 : 1);
      g.globalAlpha =
        (0.19 + 0.68 * Math.min(1, Math.abs(v) * 2.8)) * (0.35 + 0.65 * q);
      g.fillStyle = q > 0.85 ? "#e7f2ff" : q > 0.5 ? "#86aeff" : "#416bef";
      g.fillRect(X, Y, n, n / f);
      if (q > 0.987) {
        g.globalAlpha *= 0.22;
        g.fillRect(X - 3, Y - 2, 8, 5 / f);
      }
    }
    g.restore();
    g.globalAlpha = 1;
    luminous(t * 3, flight);
    let shade = g.createRadialGradient(
      w * 0.5,
      h * 0.49,
      0,
      w * 0.5,
      h * 0.49,
      w * 0.57,
    );
    shade.addColorStop(0, "#02040dd9");
    shade.addColorStop(0.54, "#02040d77");
    shade.addColorStop(1, "#02040d00");
    g.fillStyle = shade;
    g.fillRect(0, 0, w, h);
  }
  function luminous(t, p) {
    const S = Math.sin,
      C = Math.cos,
      m = Math.min(w, h),
      mix = p * p * (3 - 2 * p);
    g.save();
    g.globalCompositeOperation = "lighter";
    for (let side of [-1, 1]) {
      const color = side < 0 ? "108,124,255" : "76,204,255";
      const grade = g.createLinearGradient(0, 0, w, 0);
      [0, 0.15, 0.34, 0.66, 0.85, 1].forEach((v, i) =>
        grade.addColorStop(
          v,
          "rgba(" +
            color +
            "," +
            [0.62, 0.48, 0.055, 0.055, 0.48, 0.62][i] +
            ")",
        ),
      );
      function curve(u, b) {
        let twist = 6.2 * u + side * t * 0.76 + side * 1.1 + b * 0.83;
        let z = 0.5 + 0.5 * C(twist);
        let X = w * (u * 1.32 - 0.16) + x * (32 + 52 * z);
        let Y =
          h *
            (0.52 +
              side * 0.26 +
              0.16 * S(6.8 * u + t * 0.53 + side * 2) +
              0.085 * S(twist * 1.8 + b * 0.3) +
              0.105 * b * S(twist)) +
          y * 60 * z;
        let rail =
          w *
            (0.5 +
              side *
                (0.43 + 0.067 * S(8 * u + t + side) + 0.055 * b * C(twist))) +
          x * 45 * z;
        let height = h * (u * 1.32 - 0.16) + y * 52 * z;
        return [X + (rail - X) * mix, Y + (height - Y) * mix, z];
      }
      g.strokeStyle = grade;
      for (let j = 0; j < 30; j++) {
        let b = j / 14.5 - 1;
        g.beginPath();
        for (let i = 0; i <= 104; i++) {
          let [X, Y] = curve(i / 104, b);
          g.lineTo(X, Y);
        }
        g.lineWidth = j % 7 === 0 ? 1.35 : 0.65;
        g.globalAlpha = j % 7 === 0 ? 0.76 : 0.46;
        g.stroke();
      }
      for (let a = 0; a < 17; a++) {
        let u = (a * 0.618 + t * (0.045 + 0.008 * (a % 4))) % 1,
          b = S(a * 23);
        let [X, Y, z] = curve(u, b);
        let bright =
          Math.min(1, Math.abs(X / w - 0.5) * 3.2) ** 2 * (0.4 + 0.6 * z);
        g.beginPath();
        for (let i = 0; i <= 10; i++) {
          let [px, py] = curve(u - 0.002 * i, b);
          g.lineTo(px, py);
        }
        g.globalAlpha = bright;
        g.lineWidth = 1.6;
        g.strokeStyle = "#b2e6ff";
        g.stroke();
        const glow = g.createRadialGradient(X, Y, 0, X, Y, m * 0.042);
        glow.addColorStop(0, "rgba(" + color + ",.92)");
        glow.addColorStop(0.18, "rgba(" + color + ",.3)");
        glow.addColorStop(1, "rgba(" + color + ",0)");
        g.fillStyle = glow;
        g.fillRect(X - m * 0.05, Y - m * 0.05, m * 0.1, m * 0.1);
        g.fillStyle = "white";
        g.fillRect(X - 1.6, Y - 1.6, 3.2, 3.2);
      }
      if (mix > 0.01) {
        let points = [];
        for (let i = 0; i < 48; i++) {
          const [a, b] = dust[100 + i],
            z = 0.5 + 0.5 * S(t + i);
          const X =
              w * (0.5 + side * (0.26 + 0.27 * a)) +
              m * 0.05 * S(i + t * 0.6) +
              x * 60 * z,
            Y = h * b + m * 0.057 * C(i * 4 + t * 0.51) + y * 50 * z;
          for (let [px, py] of points) {
            const d = Math.hypot(px - X, py - Y) / (m * 0.19);
            if (d < 1) {
              g.globalAlpha = (1 - d) * 0.65 * mix;
              g.strokeStyle = grade;
              g.lineWidth = 1;
              g.beginPath();
              g.moveTo(px, py);
              g.lineTo(X, Y);
              g.stroke();
            }
          }
          points.push([X, Y]);
          g.globalAlpha = mix * (0.35 + 0.65 * z);
          g.fillStyle = "#b6ddff";
          g.fillRect(X - 1, Y - 1, 1 + z * 2, 1 + z * 2);
        }
      }
    }
    g.restore();
  }

  return update;
}
