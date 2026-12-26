// One attention head learning a word trick (for example, spelling backwards) from examples alone.
import { rng } from "./net.js";
export const LETTERS = "abcdefghijklmnopqrstuvwxyz";
export const TASKS = {
  backwards: (n, i) => n - 1 - i,
  copy: (n, i) => i,
  shift: (n, i) => (i + 1) % n,
  swap: (n, i) => (i % 2 ? i - 1 : Math.min(i + 1, n - 1)),
};

export class Attention {
  /** Every output position holds a question (Q); every input position holds a key (K). Matching pairs get attention. */
  constructor(length = 8, dims = 12, seed = 2) {
    const r = rng(seed), init = (n, s) => Float64Array.from({ length: n }, () => (r() * 2 - 1) * s);
    Object.assign(this, { n: length, d: dims, V: 26, t: 0, random: r });
    this.Q = init(length * dims, .5); this.K = init(length * dims, .5); this.W = init(26 * 26, .1);
    this.opt = [this.Q, this.K, this.W].map(p => ({ p, m: new Float64Array(p.length), v: new Float64Array(p.length), g: new Float64Array(p.length) }));
    this.A = this.attend();
  }
  attend() {
    const { n, d, Q, K } = this, A = [];
    for (let i = 0; i < n; i++) {
      const row = new Float64Array(n); let max = -Infinity, z = 0;
      for (let j = 0; j < n; j++) { let s = 0; for (let k = 0; k < d; k++) s += Q[i * d + k] * K[j * d + k]; row[j] = s; max = Math.max(max, s); }
      for (let j = 0; j < n; j++) z += row[j] = Math.exp(row[j] - max);
      for (let j = 0; j < n; j++) row[j] /= z; A.push(row);
    }
    return A;
  }
  output(tokens, i) {
    const p = new Float64Array(26); let max = -Infinity, z = 0;
    for (let j = 0; j < this.n; j++) for (let c = 0; c < 26; c++) p[c] += this.A[i][j] * this.W[tokens[j] * 26 + c];
    for (const x of p) max = Math.max(max, x); for (let c = 0; c < 26; c++) z += p[c] = Math.exp(p[c] - max); for (let c = 0; c < 26; c++) p[c] /= z; return p;
  }
  step(task, batch = 24, lr = .05) {
    const { n, d } = this; for (const o of this.opt) o.g.fill(0); const [gQ, gK, gW] = this.opt.map(o => o.g); let loss = 0, right = 0; this.A = this.attend();
    for (let b = 0; b < batch; b++) {
      const x = Array.from({ length: n }, () => Math.floor(this.random() * 26));
      for (let i = 0; i < n; i++) {
        const y = x[TASKS[task](n, i)], p = this.output(x, i); loss -= Math.log(p[y] + 1e-12); right += p.indexOf(Math.max(...p)) === y; p[y] -= 1;
        const ds = new Float64Array(n); let mean = 0;
        for (let j = 0; j < n; j++) { let s = 0; for (let c = 0; c < 26; c++) { s += p[c] * this.W[x[j] * 26 + c]; gW[x[j] * 26 + c] += p[c] * this.A[i][j]; } ds[j] = s; mean += s * this.A[i][j]; }
        for (let j = 0; j < n; j++) { const g = this.A[i][j] * (ds[j] - mean); for (let k = 0; k < d; k++) { gQ[i * d + k] += g * this.K[j * d + k]; gK[j * d + k] += g * this.Q[i * d + k]; } }
      }
    }
    const m = batch * n, k1 = 1 - .9 ** ++this.t, k2 = 1 - .999 ** this.t;
    for (const o of this.opt) for (let i = 0; i < o.p.length; i++) { const g = o.g[i] / m; o.m[i] = .9 * o.m[i] + .1 * g; o.v[i] = .999 * o.v[i] + .001 * g * g; o.p[i] -= lr * (o.m[i] / k1) / (Math.sqrt(o.v[i] / k2) + 1e-8); }
    this.A = this.attend(); return { loss: loss / m, accuracy: right / m };
  }
  run(word) { const x = [...word].map(c => LETTERS.indexOf(c)); return x.map((_, i) => { const p = this.output(x, i); return LETTERS[p.indexOf(Math.max(...p))]; }).join(""); }
}
