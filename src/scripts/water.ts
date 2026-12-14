// The page is water, drawn as light and shadow over the page. Two things move it:
//  - a click makes exactly one ring, drawn from a formula (a simulated drop always trails extra rings behind it)
//  - the pointer drags a wake through a small height-field simulation
// It replaces the jQuery ripples plugin the 2018 site used. No libraries, no WebGL.

const CELL = 4; // one simulation cell per 4 CSS pixels; the browser smooths the upscale
const SPEED = 0.15; // wave speed squared, in cells per step. 0.5 is the fastest the grid allows; this is about half that speed
const DAMPING = 0.976; // slower rings need longer to travel, so they fade over a couple of seconds
const RING_MS = 2400; // how long a ring lives
const RING_SPEED = 24 / 1000; // cells per millisecond, about 95px a second
const STEP_MS = 1000 / 60; // the water moves at the same speed on a 60Hz and a 120Hz screen

export type Water = {
  drop(x: number, y: number, strength?: number): void;
  sweep(): void;
  rain(ms: number): void;
};

export function startWater(canvas: HTMLCanvasElement): Water {
  const ctx = canvas.getContext("2d")!;
  let w = 0, h = 0;
  let cur = new Float32Array(0), prev = new Float32Array(0), surface = new Float32Array(0);
  let rings: { x: number; y: number; born: number; strength: number }[] = [];
  let image: ImageData;
  let hi = [255, 255, 255], lo = [0, 0, 0];
  let running = false;
  let rainUntil = 0;
  let last = 0, acc = 0, energy = 99;

  const readColors = () => {
    const s = getComputedStyle(document.documentElement);
    const parse = (v: string, d: number[]) => { const p = v.split(",").map(Number); return p.length === 3 && p.every(Number.isFinite) ? p : d; };
    hi = parse(s.getPropertyValue("--ripple-hi"), hi);
    lo = parse(s.getPropertyValue("--ripple-lo"), lo);
  };

  const resize = () => {
    w = Math.max(8, Math.ceil(innerWidth / CELL));
    h = Math.max(8, Math.ceil(innerHeight / CELL));
    canvas.width = w; canvas.height = h;
    cur = new Float32Array(w * h); prev = new Float32Array(w * h); surface = new Float32Array(w * h);
    image = ctx.createImageData(w, h);
  };

  const drop = (x: number, y: number, strength = 1) => {
    rings.push({ x: x / CELL, y: y / CELL, born: performance.now(), strength });
    wake();
  };

  // Add each living ring to the surface: one smooth ridge at its current radius, widening and fading as it travels.
  const addRings = (now: number) => {
    rings = rings.filter((r) => now - r.born < RING_MS);
    for (const ring of rings) {
      const age = now - ring.born, u = age / RING_MS;
      const radius = age * RING_SPEED;
      const sigma = 2.2 + 3 * u;
      const amp = ring.strength * 1.3 * (1 - u) * (1 - u) * Math.min(1, age / 120);
      const reach = radius + sigma * 3;
      const x0 = Math.max(1, Math.floor(ring.x - reach)), x1 = Math.min(w - 2, Math.ceil(ring.x + reach));
      const y0 = Math.max(1, Math.floor(ring.y - reach)), y1 = Math.min(h - 2, Math.ceil(ring.y + reach));
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          const d = Math.hypot(x - ring.x, y - ring.y) - radius;
          if (d > sigma * 3 || d < -sigma * 3) continue;
          surface[y * w + x] -= amp * Math.exp(-(d * d) / (2 * sigma * sigma));
        }
      }
    }
  };

  const step = () => {
    let energy = 0;
    for (let y = 1; y < h - 1; y++) {
      for (let i = y * w + 1, end = y * w + w - 1; i < end; i++) {
        const c = cur[i];
        const v = (2 * c + SPEED * (cur[i - 1] + cur[i + 1] + cur[i - w] + cur[i + w] - 4 * c) - prev[i]) * DAMPING;
        prev[i] = v;
        energy += v < 0 ? -v : v;
      }
    }
    const t = cur; cur = prev; prev = t;
    return energy;
  };

  const draw = (now: number) => {
    const px = image.data;
    surface.set(cur);
    addRings(now);
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const i = y * w + x;
        // Light comes from the top left: slopes facing it brighten, slopes facing away darken.
        const s = (surface[i - 1] - surface[i + 1]) + (surface[i - w] - surface[i + w]);
        const c = s > 0 ? hi : lo;
        const a = Math.min(Math.abs(s) * 110, c === hi ? 90 : 26);
        const o = i * 4;
        px[o] = c[0]; px[o + 1] = c[1]; px[o + 2] = c[2]; px[o + 3] = a;
      }
    }
    ctx.putImageData(image, 0, 0);
  };

  const frame = (now: number) => {
    if (!last) last = now;
    acc += Math.min(now - last, 50);
    last = now;
    while (acc >= STEP_MS) {
      acc -= STEP_MS;
      if (now < rainUntil && Math.random() < 0.35) drop(Math.random() * innerWidth, Math.random() * innerHeight, 0.35 + Math.random() * 0.5);
      energy = step();
    }
    draw(now);
    // Still water costs nothing: stop until the next drop.
    if (energy < 2 && rings.length === 0 && now >= rainUntil) { running = false; ctx.clearRect(0, 0, w, h); return; }
    requestAnimationFrame(frame);
  };
  const wake = () => { if (!running && !document.hidden) { running = true; last = 0; acc = STEP_MS; energy = 99; requestAnimationFrame(frame); } };

  resize(); readColors();
  addEventListener("resize", resize);

  // A moving pointer is a fingertip drawn through the water: it holds the surface down a little all
  // along its path, which leaves one smooth wake. Rings come only from clicks.
  const press = (x: number, y: number) => {
    const R = 3, DEPTH = 0.16;
    const cx = Math.round(x / CELL), cy = Math.round(y / CELL);
    for (let j = -R; j <= R; j++) {
      for (let i = -R; i <= R; i++) {
        const px = cx + i, py = cy + j;
        if (px < 1 || py < 1 || px >= w - 1 || py >= h - 1) continue;
        const d = Math.sqrt(i * i + j * j) / R;
        if (d >= 1) continue;
        const to = -DEPTH * (Math.cos(d * Math.PI) + 1) * 0.5;
        const k = py * w + px;
        if (cur[k] > to) { cur[k] = to; prev[k] = Math.min(prev[k], to); }
      }
    }
  };
  let lastX = NaN, lastY = NaN, lastAt = 0;
  addEventListener("pointermove", (e) => {
    const now = performance.now();
    const dist = Math.hypot(e.clientX - lastX, e.clientY - lastY);
    // After a pause or a jump (the pointer left and came back) start a new stroke instead of a long line.
    if (!(dist < 240) || now - lastAt > 120) { lastX = e.clientX; lastY = e.clientY; lastAt = now; return; }
    if (dist < CELL) return;
    const steps = Math.ceil(dist / CELL);
    for (let n = 1; n <= steps; n++) press(lastX + ((e.clientX - lastX) * n) / steps, lastY + ((e.clientY - lastY) * n) / steps);
    lastX = e.clientX; lastY = e.clientY; lastAt = now;
    wake();
  }, { passive: true });
  addEventListener("pointerdown", (e) => drop(e.clientX, e.clientY), { passive: true });

  return {
    drop,
    sweep() { for (let y = 1; y < h - 1; y++) for (let x = 1; x < 7; x++) cur[y * w + x] -= 3.2; wake(); },
    rain(ms) { rainUntil = performance.now() + ms; wake(); },
  };
}
