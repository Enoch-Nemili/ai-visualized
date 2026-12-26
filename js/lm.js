// A tiny language model: counts which word follows the last one or two words, then guesses.
export const tokenize = t => t.toLowerCase().match(/[a-z']+|[.,]/g) || [];

export class LanguageModel {
  constructor(text) {
    const w = (this.tokens = tokenize(text));
    this.uni = new Map(); this.bi = new Map(); this.tri = new Map(); this.total = w.length;
    const add = (m, k, v) => { if (!m.has(k)) m.set(k, new Map()); const c = m.get(k); c.set(v, (c.get(v) || 0) + 1); };
    w.forEach((x, i) => {
      this.uni.set(x, (this.uni.get(x) || 0) + 1);
      if (i > 0) add(this.bi, w[i - 1], x);
      if (i > 1) add(this.tri, w[i - 2] + " " + w[i - 1], x);
    });
  }
  /** Probability of every possible next word, most likely first. Low temperature = safe, high = wild. */
  next(context, temperature = 1) {
    const n = context.length, parts = [[this.uni, .04]];
    const b = this.bi.get(context[n - 1]), t = this.tri.get(context[n - 2] + " " + context[n - 1]);
    if (b) parts.push([b, t ? .22 : .96]);
    if (t) parts.push([t, .74]);
    const p = new Map(); let weight = 0;
    for (const [counts, w] of parts) {
      const sum = [...counts.values()].reduce((a, c) => a + c, 0); weight += w;
      for (const [word, c] of counts) p.set(word, (p.get(word) || 0) + w * c / sum);
    }
    const last = context[n - 1], heat = Math.max(.05, temperature);
    let z = 0; const out = [];
    for (const [word, v] of p) { if (/[.,]/.test(word) && (!last || /[.,]/.test(last))) continue; const q = Math.pow(v / weight, 1 / heat); z += q; out.push([word, q]); }
    return out.map(([word, q]) => ({ word, p: q / z })).sort((a, b2) => b2.p - a.p);
  }
  sample(context, temperature, random = Math.random) {
    let r = random(); const d = this.next(context, temperature);
    for (const o of d) if ((r -= o.p) <= 0) return o.word;
    return d[d.length - 1].word;
  }
}
