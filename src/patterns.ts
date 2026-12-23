// Patterns for CellField. Each takes the grid size and time in seconds, and returns the level of a
// cell: 0 = resting dot, 1 = full square, negative = same size in the accent colour.
type Level = (c: number, r: number) => number;
type Pattern = (cols: number, rows: number, t: number) => Level;

const hash = (a: number, b = 0) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
const bump = (d: number, width: number) => Math.exp(-(d * d) / (width * width));

// Speech as turn-taking: a caller and an agent alternate, with a short pause in between
const TURN = 26;
const speech = (x: number) => {
  const turn = Math.floor(x / TURN), p = (x - turn * TURN) / TURN;
  const loud = p < 0.84 ? Math.sin((p / 0.84) * Math.PI) ** 0.5 * (0.12 + 0.88 * hash(x)) : 0;
  return { loud, sign: turn % 2 ? -1 : 1 };
};

// Waveform of a conversation, newest sound on the right
const conversation: Pattern = (_cols, rows, t) => (c, r) => {
  const { loud, sign } = speech(Math.floor(c + t * 7));
  const reach = loud * rows * 0.42, d = Math.abs(r - (rows - 1) / 2);
  return d <= reach ? sign : d < 0.6 ? 0.2 : 0;
};

// The same speech as a spectrogram: low, middle and high bands that drift
const voice: Pattern = (_cols, rows, t) => (c, r) => {
  const x = Math.floor(c + t * 7), { loud, sign } = speech(x), f = 1 - r / (rows - 1);
  const bands = bump(f - 0.14, 0.09) + 0.85 * bump(f - 0.42 - 0.12 * Math.sin(x * 0.33), 0.08) + 0.6 * bump(f - 0.76 - 0.07 * Math.sin(x * 0.21 + 2), 0.07);
  const v = loud * bands * 1.25;
  return v < 0.12 ? 0 : v * sign;
};

// Retrieval: a query lands among documents, looks outwards and connects to the closest ones
const agents: Pattern = (cols, rows, t) => {
  const STEP = 3.6, n = Math.floor(t / STEP), p = (t % STEP) / STEP;
  const qc = Math.round(cols * (0.25 + 0.5 * hash(n, 3))), qr = Math.round(rows * (0.3 + 0.4 * hash(n, 7)));
  const docs: { c: number; r: number; d: number }[] = [];
  for (let r = 1; r < rows - 1; r++) for (let c = 1; c < cols - 1; c++) {
    const d = Math.hypot(c - qc, r - qr);
    if (hash(c, r) < 0.075 && d > 2.5) docs.push({ c, r, d });
  }
  const near = [...docs].sort((a, b) => a.d - b.d).slice(0, 5);
  const levels = new Map<number, number>();
  docs.forEach((d) => levels.set(d.r * cols + d.c, 0.5));
  const radius = p * 2.6 * (near.at(-1)?.d ?? 0);
  near.filter((d) => d.d < radius).forEach((d) => {
    const steps = Math.max(Math.abs(d.c - qc), Math.abs(d.r - qr));
    for (let s = 1; s < steps; s++) levels.set(Math.round(qr + ((d.r - qr) * s) / steps) * cols + Math.round(qc + ((d.c - qc) * s) / steps), -0.5);
    levels.set(d.r * cols + d.c, -1);
  });
  return (c, r) => {
    const d = Math.hypot(c - qc, r - qr);
    if (d < 1.1) return 1;
    return levels.get(r * cols + c) ?? (p < 0.5 && Math.abs(d - radius) < 0.6 ? 0.22 : 0);
  };
};

// Pipeline: builds travel along lanes, fill up at each gate and turn accent once they are live
const backend: Pattern = (cols, rows, t) => {
  const gates = [0.25, 0.5, 0.75].map((g) => Math.round(cols * g));
  return (c, r) => {
    const lane = Math.floor(r / 4), inLane = r % 4;
    if (gates.includes(c)) return inLane === 3 ? 0.55 : 0.18;
    if (inLane === 3 || (lane + 1) * 4 > rows + 1) return 0;
    const gap = 15, x = c - t * (3 + 2.5 * hash(lane, 5)) + hash(lane) * 40;
    if (((x % gap) + gap) % gap >= 5) return 0;
    const passed = gates.filter((g) => c > g).length;
    return passed === 3 ? -1 : [0.3, 0.55, 0.85][passed];
  };
};

// Interface: the same page reflowing between desktop, tablet and phone
type Box = [x: number, y: number, w: number, h: number, level: number];
const frontend: Pattern = (cols, rows, t) => {
  const width = [Math.min(cols - 4, 34), Math.min(cols - 6, 20), 11][Math.floor(t / 2.8) % 3];
  const h = rows - 4, x0 = Math.floor((cols - width) / 2), y0 = 2, inner = width - 4;
  const per = width > 24 ? 3 : width > 14 ? 2 : 1, card = Math.floor((inner - (per - 1)) / per);
  const top = y0 + Math.max(10, Math.floor(h * 0.55)), cardH = y0 + h - 2 - top;
  const boxes: Box[] = [
    [x0 + 2, y0 + 2, 3, 1, 1], [x0 + width - 5, y0 + 2, 3, 1, 0.5],
    [x0 + 2, y0 + 5, Math.ceil(inner * 0.8), 2, 1],
    [x0 + 2, y0 + 8, 5, 1, -1],
    ...Array.from({ length: per }, (_, i): Box => [x0 + 2 + i * (card + 1), top, card, cardH, 0.5]),
  ];
  return (c, r) => {
    const box = boxes.find(([x, y, w, bh]) => c >= x && c < x + w && r >= y && r < y + bh);
    if (box) return box[4];
    const inside = c >= x0 && c < x0 + width && r >= y0 && r < y0 + h;
    return inside && (c === x0 || c === x0 + width - 1 || r === y0 || r === y0 + h - 1) ? 0.3 : 0;
  };
};

export const patterns = { conversation, voice, agents, backend, frontend };
export type PatternName = keyof typeof patterns;
