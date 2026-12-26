export const INK = "#15120f", PAPER = "#ffffff", SUN = "#ffc820", MINT = "#1fc98f", LILAC = "#b9a2ff";
export const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
export const $ = s => document.querySelector(s);
export const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };

/** Size a canvas for sharp drawing; height can be a number or a function of width. */
export function fit(c, height) {
  const s = Math.min(devicePixelRatio || 1, 2), w = c.clientWidth || c.parentElement.clientWidth, h = height ? (typeof height === "function" ? height(w) : height) : c.clientHeight;
  if (height) c.style.height = h + "px";
  if (c.width !== Math.round(w * s) || c.height !== Math.round(h * s)) { c.width = Math.round(w * s); c.height = Math.round(h * s); }
  const g = c.getContext("2d"); g.setTransform(s, 0, 0, s, 0, 0); return { g, w, h };
}

/** Call tick(seconds) every frame, only while the element is on screen. */
export function whileVisible(node, tick, onStart) {
  let on = false, raf = 0, t0 = performance.now();
  const loop = now => { raf = 0; tick((now - t0) / 1000); if (on && !document.hidden) raf = requestAnimationFrame(loop); };
  const wake = () => { if (on && !raf && !document.hidden) raf = requestAnimationFrame(loop); };
  new IntersectionObserver(es => { const was = on; on = es[es.length - 1].isIntersecting; if (on && !was) { onStart?.(); wake(); } }, { rootMargin: "60px" }).observe(node);
  document.addEventListener("visibilitychange", wake);
}
export function chips(box, items, onPick, active) {
  const btns = items.map(([label, value]) => el("button", { type: "button", textContent: label, onclick: () => { mark(value); onPick(value); } })); box.append(...btns);
  const mark = v => btns.forEach((b, i) => b.setAttribute("aria-pressed", items[i][1] === v)); mark(active); return mark;
}
