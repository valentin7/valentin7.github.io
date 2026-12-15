// The page is water, drawn as light and shadow over the page.
//  - a click makes exactly one ring. It is drawn from a formula, because a simulated drop always breaks into a
//    train of rings. Bounces are drawn the same way: one mirrored ring per wall it meets.
//  - the pointer drags a wake through a small height-field simulation
//  - the frame of the photo is a wall on both sides: a ring that starts inside stays inside and bounces off the
//    frame; a ring that starts on the page bounces off the frame and the edges of the window
// It replaces the jQuery ripples plugin the 2018 site used. No libraries, no WebGL.

const CELL = 4; // one simulation cell per 4 CSS pixels; the browser smooths the upscale
const SPEED = 0.15; // wave speed squared, in cells per step. 0.5 is the fastest the grid allows; this is about half that speed
const DAMPING = 0.976; // the wake fades over a couple of seconds
const RING_MS = 3200; // how long a ring lives
const RING_SPEED = 24 / 1000; // cells per millisecond, about 95px a second
const STEP_MS = 1000 / 60; // the water moves at the same speed on a 60Hz and a 120Hz screen
const SOLID = ".portrait"; // the photo is a pool of its own

export type Water = {
  drop(x: number, y: number, strength?: number): void;
  sweep(): void;
  rain(ms: number): void;
  tint(lo: [number, number, number], hi?: [number, number, number], maxLoAlpha?: number): void;
  resetTint(): void;
};

type Rect = { x0: number; y0: number; x1: number; y1: number };
// One circle to draw: the ring itself, or its mirror image in a wall. A `gate` marks a bounce off one side of a
// frame: that circle is only drawn where the line back to the mirror image passes through that side.
type Source = { x: number; y: number; gain: number; gate?: { vertical: boolean; at: number; from: number; to: number } };
type Ring = { born: number; strength: number; pool: number; sources: Source[] };

export function startWater(canvas: HTMLCanvasElement): Water {
  const ctx = canvas.getContext("2d")!;
  let w = 0, h = 0;
  let cur = new Float32Array(0), prev = new Float32Array(0), surface = new Float32Array(0);
  let wall = new Uint8Array(0); // 1 along the frame of the photo
  let wallsStale = true;
  let pools: Rect[] = []; // each frame, in cells
  let poolKey = "";
  let rings: Ring[] = [];
  let image: ImageData;
  let hi = [255, 255, 255], lo = [0, 0, 0];
  let defaultHi = [255, 255, 255], defaultLo = [0, 0, 0];
  let targetHi = [255, 255, 255], targetLo = [0, 0, 0];
  let maxLo = 26, targetMaxLo = 26;
  let running = false;
  let rainUntil = 0;
  let last = 0, acc = 0, energy = 99;

  const readColors = () => {
    const s = getComputedStyle(document.documentElement);
    const parse = (v: string, d: number[]) => { const p = v.split(",").map(Number); return p.length === 3 && p.every(Number.isFinite) ? p : d; };
    hi = parse(s.getPropertyValue("--ripple-hi"), hi);
    lo = parse(s.getPropertyValue("--ripple-lo"), lo);
    defaultHi = [...hi];
    defaultLo = [...lo];
    targetHi = [...hi];
    targetLo = [...lo];
  };

  const resize = () => {
    w = Math.max(8, Math.ceil(innerWidth / CELL));
    h = Math.max(8, Math.ceil(innerHeight / CELL));
    canvas.width = w; canvas.height = h;
    cur = new Float32Array(w * h); prev = new Float32Array(w * h); surface = new Float32Array(w * h); wall = new Uint8Array(w * h);
    image = ctx.createImageData(w, h);
    wallsStale = true;
  };

  // Mark the cells along the edge of the photo. Done when the water wakes and when the page scrolls or changes.
  const readWalls = () => {
    wallsStale = false;
    wall.fill(0);
    pools = [];
    for (const el of document.querySelectorAll(SOLID)) {
      const r = el.getBoundingClientRect();
      if (r.width < 2 || r.height < 2 || r.bottom < 0 || r.top > innerHeight) continue;
      const x0 = Math.max(0, Math.floor(r.left / CELL)), x1 = Math.min(w - 1, Math.ceil(r.right / CELL) - 1);
      const y0 = Math.max(0, Math.floor(r.top / CELL)), y1 = Math.min(h - 1, Math.ceil(r.bottom / CELL) - 1);
      if (x1 - x0 < 4 || y1 - y0 < 4) continue;
      if (r.top >= 0) wall.fill(1, y0 * w + x0, y0 * w + x1 + 1);
      if (r.bottom <= innerHeight) wall.fill(1, y1 * w + x0, y1 * w + x1 + 1);
      for (let y = y0; y <= y1; y++) { wall[y * w + x0] = 1; wall[y * w + x1] = 1; }
      pools.push({ x0, y0, x1, y1 });
    }
    // If the frame moved (the page scrolled or was resized) the water is no longer in the right place: start still.
    const key = pools.map((p) => `${p.x0},${p.y0},${p.x1},${p.y1}`).join(";");
    if (key !== poolKey) { poolKey = key; cur.fill(0); prev.fill(0); rings = []; }
  };

  // Which body of water a cell belongs to: the inside of a frame, or -1 for the open page.
  // Anything that touches the water only touches the body it landed in, so nothing spills over a frame.
  const poolAt = (px: number, py: number) => pools.findIndex((p) => px > p.x0 && px < p.x1 && py > p.y0 && py < p.y1);

  const drop = (x: number, y: number, strength = 1) => {
    if (wallsStale) readWalls();
    const cx = x / CELL, cy = y / CELL;
    const pool = poolAt(Math.round(cx), Math.round(cy));
    const sources: Source[] = [{ x: cx, y: cy, gain: 1 }];
    if (pool >= 0) {
      // Inside the frame: one mirror image per wall, and one per corner for the ring that bounces twice.
      const p = pools[pool];
      const mx = [2 * p.x0 - cx, 2 * p.x1 - cx], my = [2 * p.y0 - cy, 2 * p.y1 - cy];
      for (const ix of mx) sources.push({ x: ix, y: cy, gain: 0.8 });
      for (const iy of my) sources.push({ x: cx, y: iy, gain: 0.8 });
      for (const ix of mx) for (const iy of my) sources.push({ x: ix, y: iy, gain: 0.6 });
    } else {
      // On the page: the edges of the window, and whichever sides of a frame face the drop.
      sources.push({ x: -cx, y: cy, gain: 0.7 }, { x: 2 * (w - 1) - cx, y: cy, gain: 0.7 }, { x: cx, y: -cy, gain: 0.7 }, { x: cx, y: 2 * (h - 1) - cy, gain: 0.7 });
      for (const p of pools) {
        if (cx < p.x0) sources.push({ x: 2 * p.x0 - cx, y: cy, gain: 0.8, gate: { vertical: true, at: p.x0, from: p.y0, to: p.y1 } });
        if (cx > p.x1) sources.push({ x: 2 * p.x1 - cx, y: cy, gain: 0.8, gate: { vertical: true, at: p.x1, from: p.y0, to: p.y1 } });
        if (cy < p.y0) sources.push({ x: cx, y: 2 * p.y0 - cy, gain: 0.8, gate: { vertical: false, at: p.y0, from: p.x0, to: p.x1 } });
        if (cy > p.y1) sources.push({ x: cx, y: 2 * p.y1 - cy, gain: 0.8, gate: { vertical: false, at: p.y1, from: p.x0, to: p.x1 } });
      }
    }
    rings.push({ born: performance.now(), strength, pool, sources });
    wake();
  };

  // Does the straight line from a to b pass through the rectangle? Used so a frame casts a shadow in a ring.
  const blocked = (ax: number, ay: number, bx: number, by: number, r: Rect) => {
    let t0 = 0, t1 = 1;
    const dx = bx - ax, dy = by - ay;
    const edges = [-dx, ax - r.x0, dx, r.x1 - ax, -dy, ay - r.y0, dy, r.y1 - ay];
    for (let e = 0; e < 8; e += 2) {
      const p = edges[e], q = edges[e + 1];
      if (p === 0) { if (q < 0) return false; continue; }
      const t = q / p;
      if (p < 0) { if (t > t1) return false; if (t > t0) t0 = t; } else { if (t < t0) return false; if (t < t1) t1 = t; }
    }
    return t1 - t0 > 1e-6;
  };

  // Add each living ring to the surface: one smooth ridge at its current radius, widening and fading as it travels.
  const addRings = (now: number) => {
    rings = rings.filter((r) => now - r.born < RING_MS);
    for (const ring of rings) {
      const age = now - ring.born, u = age / RING_MS;
      const radius = age * RING_SPEED;
      const sigma = 2.2 + 3 * u;
      const amp = ring.strength * 1.3 * Math.pow(1 - u, 1.5) * Math.min(1, age / 120);
      const reach = radius + sigma * 3;
      const inner = radius - sigma * 3;
      const home = ring.pool >= 0 ? pools[ring.pool] : null;
      if (ring.pool >= 0 && !home) continue;
      for (const src of ring.sources) {
        // The part of the grid this circle can touch, cut down to the pool when the ring lives in one.
        let x0 = Math.max(1, Math.floor(src.x - reach)), x1 = Math.min(w - 2, Math.ceil(src.x + reach));
        let y0 = Math.max(1, Math.floor(src.y - reach)), y1 = Math.min(h - 2, Math.ceil(src.y + reach));
        if (home) { x0 = Math.max(x0, home.x0 + 1); x1 = Math.min(x1, home.x1 - 1); y0 = Math.max(y0, home.y0 + 1); y1 = Math.min(y1, home.y1 - 1); }
        const g = src.gate;
        for (let y = y0; y <= y1; y++) {
          for (let x = x0; x <= x1; x++) {
            const dist = Math.hypot(x - src.x, y - src.y);
            if (dist > reach || dist < inner) continue;
            if (!home) {
              if (wall[y * w + x] || poolAt(x, y) >= 0) continue;
              if (g) {
                // Only on the drop's side of that wall, and only where the line back to the mirror image
                // actually passes through the wall.
                const px = g.vertical ? x : y, sx = g.vertical ? src.x : src.y, py = g.vertical ? y : x, sy = g.vertical ? src.y : src.x;
                if ((px - g.at) * (sx - g.at) >= 0) continue;
                const cross = sy + ((py - sy) * (g.at - sx)) / (px - sx);
                if (cross < g.from || cross > g.to) continue;
              } else {
                let hidden = false;
                for (const p of pools) if (blocked(src.x, src.y, x, y, p)) { hidden = true; break; }
                if (hidden) continue;
              }
            }
            const d = dist - radius;
            surface[y * w + x] -= amp * src.gain * Math.exp(-(d * d) / (2 * sigma * sigma));
          }
        }
      }
    }
  };

  const step = () => {
    let energy = 0;
    for (let y = 1; y < h - 1; y++) {
      for (let i = y * w + 1, end = y * w + w - 1; i < end; i++) {
        if (wall[i]) continue;
        const c = cur[i];
        // A solid neighbour pushes back with the water's own height, which is what makes the wake bounce off it.
        const n = (wall[i - 1] ? c : cur[i - 1]) + (wall[i + 1] ? c : cur[i + 1]) + (wall[i - w] ? c : cur[i - w]) + (wall[i + w] ? c : cur[i + w]);
        const v = (2 * c + SPEED * (n - 4 * c) - prev[i]) * DAMPING;
        prev[i] = v;
        energy += v < 0 ? -v : v;
      }
    }
    const t = cur; cur = prev; prev = t;
    return energy;
  };

  const draw = (now: number) => {
    for (let k = 0; k < 3; k++) {
      lo[k] += (targetLo[k] - lo[k]) * 0.14;
      hi[k] += (targetHi[k] - hi[k]) * 0.14;
    }
    maxLo += (targetMaxLo - maxLo) * 0.14;
    const px = image.data;
    surface.set(cur);
    addRings(now);
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const i = y * w + x;
        const o = i * 4;
        if (wall[i]) { px[o + 3] = 0; continue; }
        // Light comes from the top left: slopes facing it brighten, slopes facing away darken.
        const c0 = surface[i];
        const s = ((wall[i - 1] ? c0 : surface[i - 1]) - (wall[i + 1] ? c0 : surface[i + 1])) + ((wall[i - w] ? c0 : surface[i - w]) - (wall[i + w] ? c0 : surface[i + w]));
        const c = s > 0 ? hi : lo;
        const a = Math.min(Math.abs(s) * (c === hi ? 110 : 140), c === hi ? 90 : maxLo);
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
      if (wallsStale) readWalls();
      energy = step();
    }
    draw(now);
    // Still water costs nothing: stop until the next drop.
    if (energy < 2 && rings.length === 0 && now >= rainUntil) { running = false; ctx.clearRect(0, 0, w, h); return; }
    requestAnimationFrame(frame);
  };
  const wake = () => { if (!running && !document.hidden) { running = true; wallsStale = true; last = 0; acc = STEP_MS; energy = 99; requestAnimationFrame(frame); } };

  resize(); readColors();
  addEventListener("resize", resize);
  const stale = () => { wallsStale = true; };
  addEventListener("scroll", stale, { passive: true });
  addEventListener("load", stale);
  document.addEventListener("astro:page-load", stale);

  // A moving pointer is a fingertip drawn through the water: it holds the surface down a little all
  // along its path, which leaves one smooth wake. Rings come only from clicks.
  const press = (x: number, y: number) => {
    const R = 3, DEPTH = 0.16;
    const cx = Math.round(x / CELL), cy = Math.round(y / CELL);
    if (wallsStale) readWalls();
    const home = poolAt(cx, cy);
    for (let j = -R; j <= R; j++) {
      for (let i = -R; i <= R; i++) {
        const px = cx + i, py = cy + j;
        if (px < 1 || py < 1 || px >= w - 1 || py >= h - 1) continue;
        const d = Math.sqrt(i * i + j * j) / R;
        if (d >= 1) continue;
        const to = -DEPTH * (Math.cos(d * Math.PI) + 1) * 0.5;
        const k = py * w + px;
        if (wall[k] || poolAt(px, py) !== home) continue;
        if (cur[k] > to) { cur[k] = to; prev[k] = Math.min(prev[k], to); }
      }
    }
  };
  let lastX = NaN, lastY = NaN, lastAt = 0;
  addEventListener("pointermove", (e) => {
    if (document.body.classList.contains("reading-focus")) { lastX = NaN; lastY = NaN; return; }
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
  addEventListener("pointerdown", (e) => {
    if (document.body.classList.contains("reading-focus")) return;
    drop(e.clientX, e.clientY);
  }, { passive: true });

  return {
    drop,
    sweep() { for (let y = 1; y < h - 1; y++) for (let x = 1; x < 7; x++) if (!wall[y * w + x]) cur[y * w + x] -= 3.2; wake(); },
    rain(ms) { rainUntil = performance.now() + ms; wake(); },
    tint(nextLo, nextHi, nextMaxLo = 44) {
      targetLo = [...nextLo];
      if (nextHi) targetHi = [...nextHi];
      targetMaxLo = nextMaxLo;
      wake();
    },
    resetTint() {
      targetLo = [...defaultLo];
      targetHi = [...defaultHi];
      targetMaxLo = 26;
      wake();
    },
  };
}
