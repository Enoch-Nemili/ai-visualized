// Words as lists of 100 numbers (GloVe). Words used in similar ways have similar lists.
const STOP = new Set("the a an of to and in on for at my your i you with that this will not how after is are was it who by from should do does can could would be me we our what when where bring get go want need have has some any about there their them they he she his her".split(" "));

export class Vectors {
  constructor(words, bytes, dims = 100) {
    this.words = words; this.dims = dims; this.index = new Map(words.map((w, i) => [w, i]));
    this.data = new Float32Array(bytes.length);
    for (let i = 0; i < words.length; i++) {
      let s = 0; for (let k = 0; k < dims; k++) s += bytes[i * dims + k] ** 2;
      s = Math.sqrt(s) || 1; for (let k = 0; k < dims; k++) this.data[i * dims + k] = bytes[i * dims + k] / s;
    }
  }
  has(w) { return this.index.has(w); }
  get(w) { const i = this.index.get(w); return i === undefined ? null : this.data.subarray(i * this.dims, (i + 1) * this.dims); }
  dot(a, b) { let s = 0; for (let k = 0; k < this.dims; k++) s += a[k] * b[k]; return s; }
  similarity(a, b) { const x = this.get(a), y = this.get(b); return x && y ? this.dot(x, y) : 0; }
  nearest(vec, n = 5, skip = [], pool = this.words) {
    const no = new Set(skip), out = [];
    for (const w of pool) if (!no.has(w)) out.push({ word: w, score: this.dot(vec, this.get(w)) });
    return out.sort((a, b) => b.score - a.score).slice(0, n);
  }
  /** a - b + c, for example king - man + woman. */
  analogy(a, b, c, n = 3) {
    const [x, y, z] = [a, b, c].map(w => this.get(w)); if (!x || !y || !z) return [];
    const v = new Float32Array(this.dims); let s = 0;
    for (let k = 0; k < this.dims; k++) { v[k] = x[k] - y[k] + z[k]; s += v[k] ** 2; }
    s = Math.sqrt(s); for (let k = 0; k < this.dims; k++) v[k] /= s;
    return this.nearest(v, n, [a, b, c]);
  }
  /** The words that carry meaning, weighted so rare words count more than common ones. */
  content(text) {
    return [...new Set(text.toLowerCase().match(/[a-z]+/g) || [])].filter(w => !STOP.has(w))
      .map(w => ({ word: w, known: this.has(w), weight: this.has(w) ? Math.log(2 + this.index.get(w)) : 9 }));
  }
}

/** Old search: how many of the exact words appear. */
export function keywordSearch(vectors, query, docs) {
  const q = vectors.content(query).map(o => o.word);
  return docs.map((d, i) => { const w = new Set(d.toLowerCase().match(/[a-z]+/g)); const hits = q.filter(x => w.has(x)); return { i, score: q.length ? hits.length / q.length : 0, hits }; });
}

/** Meaning search: match every query word to its closest word in the document. */
export function meaningSearch(vectors, query, docs) {
  const q = vectors.content(query).filter(o => o.known), total = q.reduce((s, o) => s + o.weight, 0);
  return docs.map((d, i) => {
    const dw = vectors.content(d).filter(o => o.known), pairs = [];
    let score = 0;
    for (const o of q) {
      let best = { word: "", s: 0 };
      for (const e of dw) { const s = vectors.similarity(o.word, e.word); if (s > best.s) best = { word: e.word, s }; }
      score += o.weight * best.s; pairs.push({ from: o.word, to: best.word, score: best.s });
    }
    return { i, score: total ? score / total : 0, pairs: pairs.sort((a, b) => b.score - a.score) };
  });
}
