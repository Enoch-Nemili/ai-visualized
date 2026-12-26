// A small neural network (2 -> 16 -> 16 -> 1) that learns to separate two groups of dots.
export function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export class Net {
  constructor(sizes = [2, 16, 16, 1], seed = 1) {
    const r = rng(seed); this.sizes = sizes; this.t = 0; this.layers = [];
    for (let l = 1; l < sizes.length; l++) {
      const a = sizes[l - 1], b = sizes[l], w = Float64Array.from({ length: a * b }, () => (r() * 2 - 1) * Math.sqrt(6 / (a + b)) * (l === 1 ? 1.6 : 1));
      const z = n => new Float64Array(n);
      this.layers.push({ a, b, w, c: z(b), gw: z(a * b), gc: z(b), mw: z(a * b), vw: z(a * b), mc: z(b), vc: z(b), out: z(b), d: z(b) });
    }
  }
  forward(x, y) {
    let v = [x, y];
    this.layers.forEach((L, n) => {
      const end = n === this.layers.length - 1;
      for (let j = 0; j < L.b; j++) { let s = L.c[j]; for (let i = 0; i < L.a; i++) s += L.w[j * L.a + i] * v[i]; L.out[j] = end ? 1 / (1 + Math.exp(-s)) : Math.tanh(s); }
      v = L.out;
    });
    return v[0];
  }
  /** One step: look at every dot, measure the error, nudge every weight a little to shrink it. */
  step(points, lr = .02) {
    if (!points.length) return { loss: 0, accuracy: 1 };
    let loss = 0, right = 0; for (const L of this.layers) { L.gw.fill(0); L.gc.fill(0); }
    for (const p of points) {
      const o = this.forward(p.x, p.y), e = o - p.k; loss -= Math.log(Math.max(1e-9, p.k ? o : 1 - o)); right += (o > .5) == p.k;
      for (let n = this.layers.length - 1; n >= 0; n--) {
        const L = this.layers[n], prev = n ? this.layers[n - 1].out : [p.x, p.y], up = this.layers[n + 1];
        for (let j = 0; j < L.b; j++) {
          let d = e; if (up) { d = 0; for (let q = 0; q < up.b; q++) d += up.w[q * up.a + j] * up.d[q]; d *= 1 - L.out[j] ** 2; }
          L.d[j] = d; L.gc[j] += d; for (let i = 0; i < L.a; i++) L.gw[j * L.a + i] += d * prev[i];
        }
      }
    }
    const m = points.length, k1 = 1 - .9 ** ++this.t, k2 = 1 - .999 ** this.t;
    const adam = (w, g, mo, ve) => { for (let i = 0; i < w.length; i++) { const x = g[i] / m; mo[i] = .9 * mo[i] + .1 * x; ve[i] = .999 * ve[i] + .001 * x * x; w[i] -= lr * (mo[i] / k1) / (Math.sqrt(ve[i] / k2) + 1e-8); } };
    for (const L of this.layers) { adam(L.w, L.gw, L.mw, L.vw); adam(L.c, L.gc, L.mc, L.vc); }
    return { loss: loss / m, accuracy: right / m };
  }
}

export function shape(name, n = 90, seed = 3) {
  const r = rng(seed), pts = [];
  for (let i = 0; i < n; i++) {
    const k = i % 2; let x, y;
    if (name === "ring") { const a = r() * 6.283, d = k ? r() * .32 : .62 + r() * .22; x = Math.cos(a) * d; y = Math.sin(a) * d; }
    else if (name === "moons") { const a = r() * 3.1416; x = k ? Math.cos(a) * .55 - .25 : .25 - Math.cos(a) * .55; y = k ? Math.sin(a) * .6 - .15 : .15 - Math.sin(a) * .6; x += (r() - .5) * .14; y += (r() - .5) * .14; }
    else if (name === "spiral") { const q = i / n, a = q * 7.2 + k * 3.1416, d = .1 + q * .78; x = Math.cos(a) * d + (r() - .5) * .05; y = Math.sin(a) * d + (r() - .5) * .05; }
    else { const cx = r() * 1.7 - .85, cy = r() * 1.7 - .85; x = cx; y = cy; pts.push({ x, y, k: +(cx * cy > 0) }); continue; }
    pts.push({ x, y, k });
  }
  return pts;
}
