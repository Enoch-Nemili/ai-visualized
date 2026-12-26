import { $, chips, el, fit, INK, PAPER, still, SUN, whileVisible } from "./draw.js";
import { covers } from "./motifs.js";
import { LanguageModel, tokenize } from "./lm.js";
import { keywordSearch, meaningSearch, Vectors } from "./vectors.js";
import { Net, shape } from "./net.js";
import { Attention, LETTERS, TASKS } from "./attention.js";
import { check, DISGUISES } from "./guard.js";
import { ANALOGIES, NOTES, QUERIES } from "./content.js";

covers();
const FONT = '"Bricolage Grotesque", sans-serif', pct = x => (x > 0 && x < .01 ? "<1%" : Math.round(x * 100) + "%");

/* 1. next word */
async function guess() {
  const lm = new LanguageModel(await (await fetch("data/story.txt")).text());
  const START = "the little robot", box = $("#g-bars"), out = $("#g-text"), auto = $("#g-auto"), temp = $("#g-temp"); let words = tokenize(START), timer = 0;
  const rows = Array.from({ length: 7 }, () => { const b = el("button", { type: "button" }, el("span"), el("i"), el("span")); b.onclick = () => { stop(); add(b.dataset.w); }; box.append(b); return b; });
  const join = w => w.map((x, i) => (/[.,]/.test(x) ? "" : i ? " " : "") + (i === 0 || w[i - 1] === "." ? x[0].toUpperCase() + x.slice(1) : x)).join("");
  function show() {
    const all = join(words), last = words[words.length - 1], span = el("span"); span.append(all.slice(0, all.length - last.length), el("u", { textContent: all.slice(-last.length) })); out.replaceChildren(span);
    $("#g-temp-out").textContent = (+temp.value).toFixed(1); const d = lm.next(words, +temp.value);
    rows.forEach((b, i) => { const o = d[i]; b.style.visibility = o ? "" : "hidden"; b.classList.remove("picked"); if (!o) return; b.dataset.w = o.word; b.children[0].textContent = { ".": "period", ",": "comma" }[o.word] || o.word; b.children[1].style.width = o.p * 100 + "%"; b.children[2].textContent = pct(o.p); });
  }
  function add(w) { words.push(w); if (words.length > 60) words = words.slice(-40); show(); }
  function turn() { const w = lm.sample(words, +temp.value); rows.find(b => b.dataset.w === w && b.style.visibility !== "hidden")?.classList.add("picked"); timer = setTimeout(() => { add(w); timer = setTimeout(turn, 420); }, 330); }
  function stop() { clearTimeout(timer); timer = 0; auto.textContent = "Write by itself"; }
  auto.onclick = () => { if (timer) { stop(); show(); } else { auto.textContent = "Pause"; turn(); } };
  $("#g-clear").onclick = () => { stop(); words = tokenize(START); show(); }; temp.oninput = show; show();
  new IntersectionObserver(e => { if (!e[0].isIntersecting && timer) stop(); }).observe($("#guess"));
}

/* 2 and 3. word map and search share the same vectors */
async function meaning() {
  const [words, bytes, map] = await Promise.all([fetch("data/words.txt").then(r => r.text()), fetch("data/vectors.bin").then(r => r.arrayBuffer()), fetch("data/map.json").then(r => r.json())]);
  const V = new Vectors(words.split("\n"), new Int8Array(bytes)); wordMap(V, map); search(V);
}

function wordMap(V, map) {
  let pool = map.map(m => m[0]); const c = $("#m-canvas"), hint = $("#m-hint"), at = new Map(map.map(m => [m[0], m])); let focus = "apple", near = [], grow = 1, W = 0, H = 0, spots = [], pos = new Map(), laid = 0, shown = map;
  const g0 = c.getContext("2d"), place = m => pos.get(m[0]), KEEP = ["apple", "king", "queen", "laptop", "computer", "fruit", "lemon", "dog", "paris", "doctor", "money"];
  /** Start every word at its true spot, then push overlapping labels apart just enough to read them. */
  function layout(size) {
    laid = W; shown = W < 560 ? map.filter((m, i) => i % 5 < 2 || KEEP.includes(m[0])) : map; pool = shown.map(m => m[0]);
    if (!pool.includes(focus)) { focus = "apple"; } near = near.filter(n => pool.includes(n.word));
    g0.font = `500 ${size}px ${FONT}`; const b = shown.map(m => { const w = g0.measureText(m[0]).width + size * .55, x = W * .04 + m[2] * W * .92, y = H * .03 + (1 - m[3]) * H * .94; return { m, w, x, y, ax: x, ay: y }; }), hh = size * 1.22;
    for (let k = 0; k < 420; k++) {
      const pull = k < 330 ? .012 : 0;
      for (let i = 0; i < b.length; i++) for (let j = i + 1; j < b.length; j++) { const p = b[i], q = b[j], ox = (p.w + q.w) / 2 - Math.abs(p.x - q.x), oy = hh - Math.abs(p.y - q.y); if (ox <= 0 || oy <= 0) continue; if (ox * .45 < oy) { const s = (p.x < q.x ? -1 : 1) * ox * .27; p.x += s; q.x -= s; } else { const s = (p.y < q.y ? -1 : 1) * oy * .27; p.y += s; q.y -= s; } }
      for (const p of b) { p.x += (p.ax - p.x) * pull; p.y += (p.ay - p.y) * pull; p.x = Math.max(p.w / 2, Math.min(W - p.w / 2, p.x)); p.y = Math.max(hh / 2, Math.min(H - hh / 2, p.y)); }
    }
    pos = new Map(b.map(p => [p.m[0], [p.x, p.y]])); near = V.nearest(V.get(focus), 5, [focus], pool);
  }
  function draw() {
    const f = fit(c, w => Math.max(400, Math.min(innerHeight * .8, w * .84))), g = f.g; W = f.w; H = f.h; g.clearRect(0, 0, W, H); const size = Math.max(12, Math.min(17, W / 54)); if (laid !== W) layout(size); g.textBaseline = "middle"; g.textAlign = "center"; spots = [];
    const [fx, fy] = place(at.get(focus)), lit = new Set(near.map(n => n.word)); g.strokeStyle = SUN; g.lineWidth = 3;
    for (const n of near) { const [x, y] = place(at.get(n.word)); g.beginPath(); g.moveTo(fx, fy); g.lineTo(fx + (x - fx) * grow, fy + (y - fy) * grow); g.stroke(); }
    for (const m of shown) { const [x, y] = place(m); spots.push([x, y, m[0]]); if (m[0] === focus || lit.has(m[0])) continue; g.font = `500 ${size}px ${FONT}`; g.fillStyle = "rgba(255,255,255,.78)"; g.fillText(m[0], x, y); }
    for (const w of [...lit, focus]) { const [x0, y] = place(at.get(w)), big = w === focus, s = big ? size * 1.4 : size * 1.18; g.font = `700 ${s}px ${FONT}`; const tw = g.measureText(w).width + s * .5, x = Math.max(tw / 2, Math.min(W - tw / 2, x0)); g.fillStyle = big ? SUN : PAPER; g.fillRect(x - tw / 2, y - s * .64, tw, s * 1.28); g.fillStyle = INK; g.fillText(w, x, y + s * .04); }
  }
  function choose(w) { if (w === focus && near.length) return; focus = w; near = V.nearest(V.get(w), 5, [w], pool); hint.textContent = `Closest to ${w}: ${near.map(n => n.word).join(", ")}.${w === "apple" ? " In the text it learned from, Apple is usually the company." : ""}`; grow = still ? 1 : 0; const t0 = performance.now(), id = w; const run = now => { if (focus !== id) return; grow = Math.min(1, (now - t0) / 240); draw(); if (grow < 1) requestAnimationFrame(run); }; still ? draw() : requestAnimationFrame(run); }
  const pick = e => { const b = c.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top; let best = [1e9]; for (const s of spots) { const d = Math.hypot((s[0] - x) * .6, s[1] - y); if (d < best[0]) best = [d, s[2]]; } if (best[0] < 34) choose(best[1]); };
  c.style.touchAction = "pan-y"; c.addEventListener("pointermove", pick); c.addEventListener("pointerdown", pick);
  const sum = ([a, b, d]) => { const r = V.analogy(a, b, d)[0]; $("#m-sum").replaceChildren(`${a} − ${b} + ${d} = `, el("mark", { textContent: r.word })); };
  chips($("#m-chips"), ANALOGIES.map(a => [`${a[0]} − ${a[1]} + ${a[2]}`, a]), sum, ANALOGIES[0]); sum(ANALOGIES[0]); choose("apple"); new ResizeObserver(draw).observe(c.parentElement); document.fonts.ready.then(() => { laid = 0; draw(); choose("apple"); });
}

function search(V) {
  const list = $("#s-list"), q = $("#s-q"), say = $("#s-say"), items = NOTES.map(n => { const li = el("li", {}, el("i"), el("span", { textContent: n }), el("small")); list.append(li); return li; });
  function run() {
    const r = meaningSearch(V, q.value, NOTES), k = keywordSearch(V, q.value, NOTES), order = [...r].sort((a, b) => b.score - a.score), step = items[0].offsetHeight + 8, hits = k.filter(x => x.score > 0).length, best = order[0], any = best.score > 0;
    list.style.height = step * NOTES.length + "px";
    order.forEach((o, pos) => { const li = items[o.i], p = o.pairs[0]; li.style.transform = `translateY(${pos * step}px)`; li.classList.toggle("top", any && pos === 0); li.children[0].style.transform = `scaleX(${any ? Math.max(0, o.score) : 0})`; li.children[2].textContent = any && pos < 3 && p && p.to && p.score > .5 ? `${p.from} ≈ ${p.to}` : ""; });
    const typed = V.content(q.value); say.textContent = !typed.length ? "Type a word or two to search." : !any ? "This small model doesn't know those words. Try simpler ones." : hits ? `Exact-word search finds ${hits === 1 ? "one note" : hits + " notes"} too. Try words that aren't in any note.` : "Exact-word search finds nothing. Searching by meaning still works.";
  }
  const mark = chips($("#s-chips"), QUERIES.map(([t]) => [t, t]), t => { q.value = t; run(); }, "stolen purse"); q.oninput = () => { mark(q.value); run(); }; run(); new ResizeObserver(run).observe(list.parentElement);
}

/* 4. learning */
function learn() {
  const c = $("#n-canvas"), N = 72, img = document.createElement("canvas"); img.width = img.height = N; const ig = img.getContext("2d"), px = ig.createImageData(N, N);
  let seed = 1, net = new Net(undefined, seed), pts = shape("ring"), steps = 0, kind = 1, play = !still, res = { accuracy: .5 }, S = 0;
  const side = w => Math.min(w, Math.max(320, innerHeight * .78));
  function draw() {
    const f = fit(c, side), g = f.g; S = f.h; const ox = 0; g.clearRect(0, 0, f.w, f.h);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const v = net.forward((x + .5) / N * 2 - 1, (y + .5) / N * 2 - 1), k = Math.round(v * 9) / 9, i = (y * N + x) * 4; px.data[i] = 226 + (21 - 226) * k; px.data[i + 1] = 255 + (18 - 255) * k; px.data[i + 2] = 243 + (15 - 243) * k; px.data[i + 3] = 255; }
    ig.putImageData(px, 0, 0); g.imageSmoothingEnabled = true; g.drawImage(img, ox, 0, S, S);
    for (const p of pts) { g.beginPath(); g.arc(ox + (p.x + 1) / 2 * S, (p.y + 1) / 2 * S, Math.max(5, S / 85), 0, 7); g.fillStyle = p.k ? INK : PAPER; g.fill(); g.lineWidth = 2.5; g.strokeStyle = p.k ? PAPER : INK; g.stroke(); }
    $("#n-acc").textContent = pts.length ? pct(res.accuracy) : "–"; $("#n-step").textContent = steps.toLocaleString("en-US");
  }
  const reset = () => { net = new Net(undefined, ++seed); steps = 0; res = pts.length ? net.step(pts, 0) : { accuracy: 0 }; draw(); }, setPlay = v => { play = v; $("#n-play").textContent = v ? "Pause" : "Train"; };
  const mark = chips($("#n-shapes"), [["Ring", "ring"], ["Moons", "moons"], ["Corners", "corners"], ["Spiral", "spiral"]], s => { pts = shape(s); reset(); setPlay(true); }, "ring");
  $("#n-play").onclick = () => setPlay(!play); $("#n-reset").onclick = reset; $("#n-wipe").onclick = () => { pts = []; mark(null); reset(); };
  const pen = v => { kind = v; $("#n-dark").setAttribute("aria-pressed", !!v); $("#n-light").setAttribute("aria-pressed", !v); }; $("#n-dark").onclick = () => pen(1); $("#n-light").onclick = () => pen(0);
  let down = false, lx = 9, ly = 9; const put = e => { const b = c.getBoundingClientRect(), x = (e.clientX - b.left) / S * 2 - 1, y = (e.clientY - b.top) / S * 2 - 1; if (Math.abs(x) > 1 || Math.abs(y) > 1 || Math.hypot(x - lx, y - ly) < .07) return; lx = x; ly = y; pts.push({ x, y, k: kind }); if (pts.length > 260) pts.shift(); mark(null); if (!play) draw(); };
  c.addEventListener("pointerdown", e => { down = true; lx = 9; c.setPointerCapture(e.pointerId); put(e); }); c.addEventListener("pointermove", e => down && put(e)); for (const n of ["pointerup", "pointercancel"]) c.addEventListener(n, () => { down = false; });
  setPlay(play); whileVisible(c, () => { if (play && pts.length) { for (let i = 0; i < 4; i++) { res = net.step(pts, .015); steps++; } draw(); } }); new ResizeObserver(draw).observe(c.parentElement);
}

/* 5. attention */
function attend() {
  const c = $("#a-canvas"), n = 8, input = $("#a-word"); let task = "backwards", seed = 2, net = new Attention(n, 12, seed), steps = 0, play = !still, acc = 0, hold = 0, word = "notebook";
  function draw() {
    const f = fit(c, w => Math.min(w, Math.max(330, innerHeight * .78))), g = f.g, s = f.h / (n + 1.15), ox = s * 1.05, oy = s * 1.05, out = net.run(word); g.clearRect(0, 0, f.w, f.h); g.textAlign = "center"; g.textBaseline = "middle"; g.font = `800 ${s * .68}px ${FONT}`;
    for (let j = 0; j < n; j++) { g.fillStyle = INK; g.fillText(word[j], ox + (j + .5) * s, s * .5); }
    for (let i = 0; i < n; i++) { const right = out[i] === word[TASKS[task](n, i)]; g.fillStyle = right ? INK : PAPER; g.fillRect(0, oy + i * s + 2, s * .92, s - 4); g.fillStyle = right ? PAPER : INK; g.fillText(out[i], s * .46, oy + (i + .53) * s);
      for (let j = 0; j < n; j++) { const v = net.A[i][j], z = (s - 5) * Math.sqrt(v), x = ox + (j + .5) * s, y = oy + (i + .5) * s; g.fillStyle = "rgba(255,255,255,.42)"; g.fillRect(x - s / 2 + 2, y - s / 2 + 2, s - 4, s - 4); g.fillStyle = INK; g.fillRect(x - z / 2, y - z / 2, z, z); } }
    $("#a-acc").textContent = pct(acc); $("#a-step").textContent = steps;
  }
  const reset = () => { net = new Attention(n, 12, ++seed); steps = 0; acc = 0; hold = 24; draw(); }, setPlay = v => { play = v; $("#a-play").textContent = v ? "Pause" : "Train"; };
  chips($("#a-tasks"), [["Spell backwards", "backwards"], ["Copy", "copy"], ["Shift by one", "shift"], ["Swap neighbors", "swap"]], t => { task = t; reset(); setPlay(true); }, task);
  $("#a-play").onclick = () => setPlay(!play); $("#a-reset").onclick = () => { reset(); setPlay(true); };
  input.oninput = () => { const w = [...input.value.toLowerCase()].filter(x => LETTERS.includes(x)).join(""); word = (w + "notebook".slice(w.length)).slice(0, n); draw(); };
  let tick = 0; setPlay(play); whileVisible(c, () => { if (hold > 0) { hold--; return; } if (play && steps < 600 && tick++ % 2 === 0) { acc = net.step(task, 16, .035).accuracy; steps++; draw(); } }); new ResizeObserver(draw).observe(c.parentElement); document.fonts.ready.then(draw);
}

/* 6. defending */
function guard() {
  const input = $("#d-in"); let how = "leet";
  function run() {
    const text = DISGUISES[how].hide(input.value.replace(/[^\x20-\x7e]/g, "")), r = check(text); $("#d-raw").textContent = text || " ";
    for (const [id, stop, why] of [["#d-simple", r.simple], ["#d-smart", r.blocked]]) { const b = $(id); b.classList.toggle("stop", stop); b.children[1].textContent = stop ? "Blocked" : "Let through"; }
    $("#d-reads").replaceChildren(...r.readings.slice(0, 7).map(x => el("li", { className: x === r.hit ? "hit" : "" }, el("b", { textContent: x.label }), el("span", { textContent: x === r.hit ? `${x.text} (${x.rule})` : x.text, title: x.text }))));
  }
  chips($("#d-chips"), Object.entries(DISGUISES).map(([k, d]) => [d.label, k]), k => { how = k; run(); }, how); input.oninput = run; run();
}

guess(); meaning().catch(() => { $("#m-hint").textContent = "The word data couldn't load. Refresh to try again."; }); learn(); attend(); guard();
