// The page is water: a small height-field simulation drawn as light and shadow over the page.
// It replaces the jQuery ripples plugin the 2018 site used. No libraries, no WebGL.

const CELL = 4; // one simulation cell per 4 CSS pixels; the browser smooths the upscale
const SPEED = 0.15; // wave speed squared, in cells per step. 0.5 is the fastest the grid allows; this is about half that speed
const DAMPING = 0.976; // slower rings need longer to travel, so they fade over a couple of seconds
const STEP_MS = 1000 / 60; // the water moves at the same speed on a 60Hz and a 120Hz screen

export type Water = {
  drop(x: number, y: number, radius?: number, strength?: number): void;
  sweep(): void;
  rain(ms: number): void;
};

export function startWater(canvas: HTMLCanvasElement): Water {
  const ctx = canvas.getContext("2d")!;
  let w = 0, h = 0;
  let cur = new Float32Array(0), prev = new Float32Array(0);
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
    cur = new Float32Array(w * h); prev = new Float32Array(w * h);
    image = ctx.createImageData(w, h);
  };

  const drop = (x: number, y: number, radius = 5, strength = 1) => {
    const cx = Math.round(x / CELL), cy = Math.round(y / CELL);
    for (let j = -radius; j <= radius; j++) {
      for (let i = -radius; i <= radius; i++) {
        const px = cx + i, py = cy + j;
        if (px < 1 || py < 1 || px >= w - 1 || py >= h - 1) continue;
        const d = Math.sqrt(i * i + j * j) / radius;
        if (d < 1) cur[py * w + px] -= strength * (Math.cos(d * Math.PI) + 1) * 0.5;
      }
    }
    wake();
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

  const draw = () => {
    const px = image.data;
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const i = y * w + x;
        // Light comes from the top left: slopes facing it brighten, slopes facing away darken.
        const s = (cur[i - 1] - cur[i + 1]) + (cur[i - w] - cur[i + w]);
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
      if (now < rainUntil && Math.random() < 0.35) drop(Math.random() * innerWidth, Math.random() * innerHeight, 3 + Math.random() * 3, 0.5 + Math.random());
      energy = step();
    }
    draw();
    // Still water costs nothing: stop until the next drop.
    if (energy < 2 && now >= rainUntil) { running = false; ctx.clearRect(0, 0, w, h); return; }
    requestAnimationFrame(frame);
  };
  const wake = () => { if (!running && !document.hidden) { running = true; last = 0; acc = STEP_MS; energy = 99; requestAnimationFrame(frame); } };

  resize(); readColors();
  addEventListener("resize", resize);

  let lastX = -99, lastY = -99;
  addEventListener("pointermove", (e) => {
    if (Math.hypot(e.clientX - lastX, e.clientY - lastY) < 36) return; // a light trail, not a wake
    lastX = e.clientX; lastY = e.clientY;
    drop(e.clientX, e.clientY, 3, 0.1);
  }, { passive: true });
  addEventListener("pointerdown", (e) => drop(e.clientX, e.clientY, 6, 1), { passive: true });

  return {
    drop,
    sweep() { for (let y = 1; y < h - 1; y++) for (let x = 1; x < 7; x++) cur[y * w + x] -= 3.2; wake(); },
    rain(ms) { rainUntil = performance.now() + ms; wake(); },
  };
}
