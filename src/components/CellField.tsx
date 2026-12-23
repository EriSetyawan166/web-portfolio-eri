import { useEffect, useRef } from 'react';
import { patterns } from '../patterns';
import type { PatternName } from '../patterns';

const CELL = 16, MAX = 12, MIN = 1.5;

// A grid of squares that acts out one pattern; changing `pattern` lets every square ease into the next
const CellField = ({ pattern }: { pattern: PatternName }) => {
  const canvas = useRef<HTMLCanvasElement>(null);
  const current = useRef(pattern);
  const redraw = useRef<() => void>(() => {});

  useEffect(() => { current.current = pattern; redraw.current(); }, [pattern]);

  useEffect(() => {
    const el = canvas.current, ctx = el?.getContext('2d');
    if (!el || !ctx) return;
    const css = getComputedStyle(document.documentElement);
    const paper = css.getPropertyValue('--bg').trim(), accent = css.getPropertyValue('--accent').trim();
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let cols = 0, rows = 0, ox = 0, oy = 0, frame = 0, last = 0, clock = 0;
    let size = new Float32Array(0), blue = new Uint8Array(0);

    const draw = (ease: number) => {
      const at = patterns[current.current](cols, rows, still ? 1.6 : clock);
      ctx.clearRect(0, 0, el.clientWidth, el.clientHeight);
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const i = r * cols + c, v = at(c, r);
        size[i] += (Math.min(1, Math.abs(v)) - size[i]) * ease;
        const s = MIN + size[i] * (MAX - MIN);
        if (v) blue[i] = v < 0 ? 1 : 0; // negative level = accent colour; a fading square keeps its colour
        ctx.fillStyle = blue[i] ? accent : paper;
        ctx.globalAlpha = 0.25 + 0.75 * size[i];
        ctx.fillRect(ox + c * CELL + (CELL - s) / 2, oy + r * CELL + (CELL - s) / 2, s, s);
      }
    };
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now; clock += dt;
      draw(1 - Math.exp(-dt * 11));
      frame = requestAnimationFrame(loop);
    };
    redraw.current = () => { if (still) draw(1); };

    const resize = new ResizeObserver(() => {
      const w = el.clientWidth, h = el.clientHeight, dpr = Math.min(2, devicePixelRatio);
      el.width = w * dpr; el.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cols = Math.floor(w / CELL); rows = Math.floor(h / CELL);
      ox = (w - cols * CELL) / 2; oy = (h - rows * CELL) / 2;
      size = new Float32Array(cols * rows); blue = new Uint8Array(cols * rows);
      draw(1);
    });
    resize.observe(el);
    // Only runs while it is on screen
    const visible = new IntersectionObserver(([e]) => {
      cancelAnimationFrame(frame);
      if (e.isIntersecting && !still) { last = performance.now(); frame = requestAnimationFrame(loop); }
    });
    visible.observe(el);
    return () => { cancelAnimationFrame(frame); resize.disconnect(); visible.disconnect(); };
  }, []);

  return <canvas ref={canvas} className="cells" aria-hidden="true" />;
};

export default CellField;
