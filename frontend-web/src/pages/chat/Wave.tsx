import { useEffect, useRef } from 'react';

export function Wave({ reading }: { reading: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const parent = canvas.parentElement!;
    let frame = 0,
      w = 0,
      h = 0,
      last = 0,
      x = 0,
      y = 0,
      px = 0,
      py = 0;
    const dust = Array.from({ length: 100 }, () => [
      Math.random(),
      Math.random(),
      Math.random(),
    ]);
    const move = (e: PointerEvent) => {
      const box = canvas.getBoundingClientRect();
      px = (e.clientX - box.left) / w - 0.5;
      py = (e.clientY - box.top) / h - 0.5;
    };
    function draw(ms: number) {
      if (!ctx || !w || !h) return;
      const t = ms * 0.00032;
      x += (px - x) * 0.045;
      y += (py - y) * 0.045;
      ctx.clearRect(0, 0, w, h);
      const light = !document.documentElement.classList.contains('dark');
      ctx.globalCompositeOperation = light ? 'source-over' : 'lighter';
      const stops = ['#496aff', '#8162ff', '#c094ff', '#d884e8', '#ffa684'];
      const stroke = ctx.createLinearGradient(0, 0, w, 0);
      stops.forEach((c, i) => stroke.addColorStop(i / 4, c));
      ctx.save();
      ctx.translate(x * 18, y * 12);
      ctx.strokeStyle = stroke;
      // Opposing fans of Bezier curves narrow into a crossing behind the greeting.
      for (let layer = 0; layer < 4; layer++) {
        const phase = t * (0.65 + 0.1 * layer) + layer * 1.8;
        const count = w < 560 ? 32 : 61;
        const sign = layer % 2 ? -1 : 1;
        for (let j = 0; j < count; j++) {
          const u = j / (count - 1),
            v = u - 0.5;
          const a = phase + u * 1.65;
          const left = 0.41 + sign * 0.22 + 0.16 * Math.sin(a) + v * 0.32;
          const right = 0.41 - sign * 0.19 + 0.15 * Math.cos(a) + v * 0.4;
          const mid = 0.43 + 0.07 * Math.cos(phase) + v * 0.09;
          const slope = 0.19 * Math.sin(a + layer) + sign * 0.19;
          ctx.beginPath();
          ctx.moveTo(-0.08 * w, left * h);
          ctx.bezierCurveTo(
            w * 0.13,
            h * (0.33 + sign * 0.43 * Math.cos(a) + v * 0.38),
            w * 0.32,
            h * (mid - slope),
            w * 0.51,
            mid * h,
          );
          ctx.bezierCurveTo(
            w * 0.7,
            h * (mid + slope),
            w * 0.82,
            h * (0.42 + sign * 0.43 * Math.sin(a) + v * 0.34),
            w * 1.08,
            right * h,
          );
          ctx.lineWidth = j === 0 ? 1.15 : 0.65;
          ctx.globalAlpha =
            (light ? 0.63 : 1) * (j === 0 ? 0.44 : 0.045 + 0.15 * (1 - u) ** 2);
          ctx.stroke();
        }
      }
      ctx.fillStyle = stroke;
      dust.forEach(([a, b, c], i) => {
        ctx.globalAlpha = 0.24 + 0.2 * Math.sin(t * 3 + i);
        ctx.fillRect(
          w * a + Math.sin(t + i) * 13,
          b * h + Math.cos(t + c * 9) * 15,
          1 + c,
          1 + c,
        );
      });
      ctx.restore();
    }
    function tick(time: number) {
      if (time - last >= (reading ? 64 : w < 600 ? 32 : 15)) {
        draw(time);
        last = time;
      }
      frame = requestAnimationFrame(tick);
    }
    function reset() {
      cancelAnimationFrame(frame);
      if (document.hidden) return;
      draw(motion.matches ? 0 : performance.now());
      if (!motion.matches) frame = requestAnimationFrame(tick);
    }
    const observer = new ResizeObserver(() => {
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      const scale = Math.min(devicePixelRatio, w < 600 ? 1.5 : 2);
      canvas.width = w * scale;
      canvas.height = h * scale;
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      reset();
    });
    observer.observe(canvas);
    const theme = new MutationObserver(reset);
    theme.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    });
    parent.addEventListener('pointermove', move);
    motion.addEventListener('change', reset);
    document.addEventListener('visibilitychange', reset);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      theme.disconnect();
      parent.removeEventListener('pointermove', move);
      motion.removeEventListener('change', reset);
      document.removeEventListener('visibilitychange', reset);
    };
  }, [reading]);
  return <canvas className="cs-wave" aria-hidden="true" ref={ref} />;
}
