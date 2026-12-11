(() => {
"use strict";
try { const t = localStorage.getItem("theme"); if (t === "light" || t === "dark") document.documentElement.dataset.theme = t; } catch (e) {}
if (location.hash === "#card") document.documentElement.classList.add("card");
const D = JSON.parse(document.getElementById("data").textContent);
const $ = (s, r = document) => r.querySelector(s);
const SVGNS = "http://www.w3.org/2000/svg";

function h(tag, attrs, ...kids) {
  const e = document.createElement(tag);
  setAttrs(e, attrs);
  for (const k of kids.flat(9)) if (k != null && k !== false) e.append(k.nodeType ? k : String(k));
  return e;
}
function sv(tag, attrs, ...kids) {
  const e = document.createElementNS(SVGNS, tag);
  setAttrs(e, attrs);
  for (const k of kids.flat(9)) if (k != null && k !== false) e.append(k.nodeType ? k : String(k));
  return e;
}
function setAttrs(e, attrs) {
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else if (k === "html") e.innerHTML = v;
    else e.setAttribute(k, v);
  }
}
const esc = t => String(t).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const fmt = n => Math.round(n).toLocaleString("en-US");
const pct = (a, b) => !b ? "0%" : a && 100 * a / b < 0.1 ? "<0.1%" : (100 * a / b).toFixed(1) + "%";
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const ymd = d => [Math.floor(d / 10000), Math.floor(d / 100) % 100, d % 100];
const fmtDay = d => { const [y, m, dd] = ymd(d); return `${dd} ${MONTHS[m - 1]} ${y}`; };
const shortDay = d => { const [y, m, dd] = ymd(d); return `${dd} ${MONTHS[m - 1].slice(0, 3)} ${y}`; };
const utc = d => { const [y, m, dd] = ymd(d); return Date.UTC(y, m - 1, dd); };
const START = 19931225;
const toIdx = d => Math.round((utc(d) - utc(START)) / 864e5);
const fromIdx = i => { const t = new Date(utc(START) + i * 864e5); return t.getUTCFullYear() * 10000 + (t.getUTCMonth() + 1) * 100 + t.getUTCDate(); };
const nowDay = (() => { const t = new Date(); return t.getFullYear() * 10000 + (t.getMonth() + 1) * 100 + t.getDate(); })();
const debounce = (f, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => f(...a), ms); }; };
const norm = s => s.toLowerCase().replace(/ё/g, "е");

const CH_EN = { 0: "Preamble", 1: "Foundations of the constitutional system", 2: "Rights and freedoms of the person and citizen", 3: "Federal structure", 4: "The President", 5: "The Federal Assembly", 6: "The Government", 7: "Judicial power and the prosecution service", 8: "Local self-government", 9: "Amendments and revision of the Constitution", 10: "Final and transitional provisions" };
const CH_SHORT = n => n === 0 ? "Preamble" : n === 10 ? "Final" : "Ch. " + n;
const CH_TINY = n => n === 0 ? "Pr" : n === 10 ? "S2" : String(n);
const chName = n => n === 0 ? "Preamble" : n === 10 ? "Section Two" : "Chapter " + n;
const chRu = n => n === 10 ? D.section2 : (D.chapters[n] || {}).title;

const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const INK = "var(--ink)", INK2 = "var(--ink2)", MUTED = "var(--muted)", FAINT = "var(--faint)", LINE = "var(--line)", LINE2 = "var(--line2)", SOFT = "var(--soft)", PRESS = "var(--press)", BG = "var(--bg)";
const C1993 = "var(--c93)", C65 = "var(--c65)";
const HUES = ["--c1", "--c2", "--c3", "--c4", "--c5"];
const SHORT = { "2008-6fkz": "2008, longer terms", "2008-7fkz": "2008, Government reports", "2014-2fkz": "2014, one Supreme Court", "2014-11fkz": "2014, Federation Council", "2020-1fkz": "2020, public power" };
const WHAT = { "2008-6fkz": "Longer terms for the President and the Duma", "2008-7fkz": "Yearly Government reports to the Duma", "2014-2fkz": "One Supreme Court in place of two", "2014-11fkz": "Presidential appointees in the Federation Council", "2020-1fkz": "The organisation of public power" };
const lat = s => String(s || "").replace(/ФКЗ/g, "FKZ").replace(/№\s*/g, "").trim();
const L = D.laws.map((l, i) => ({ ...l, i }));
const amendments = L.filter(l => l.kind === "amendment");
amendments.forEach((l, k) => { l.v = HUES[Math.min(k, HUES.length - 1)]; });
for (const l of L) {
  const y = Math.floor((l.signed || l.inforce) / 10000);
  if (l.kind === "amendment") l.label = `${y} amendment (${lat(l.number)})`;
  else if (l.kind === "renaming") l.label = `${y} renaming decree (No ${lat(l.number)})`;
  else {
    const yi = Math.floor(l.inforce / 10000);
    l.label = yi !== y ? `${yi} admission law (${lat(l.number)} of ${y})` : `${y} admission law (${lat(l.number)})`;
  }
  l.a65 = l.kind !== "amendment";
  l.v = l.v || "--c65";
  l.color = `var(${l.v})`;
  l.short = SHORT[l.id] || l.label;
}
const PALV = ["--c93", ...L.map(l => l.v)];
let PAL = PALV.map(css);
const leanLaw = id => "law" + id.replace(/[^0-9a-zA-Z]/g, "_");
const leanId = u => u === "preamble" ? "preamble" : u[0] === "h" ? "title" + u.slice(1) : u.startsWith("s2.") ? "t" + u.slice(3) : "a" + u.replace(".", "_");
const lstr = s => '"' + s.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\n/g, "\\n") + '"';

function unitTitle(id) {
  if (id === "preamble") return "Preamble";
  if (id[0] === "h") return "Heading of chapter " + id.slice(1);
  if (id.startsWith("s2.")) return "Section Two, point " + id.slice(3);
  return "Article " + id;
}
function unitShort(id) {
  if (id === "preamble") return "Preamble";
  if (id[0] === "h") return "Chapter heading";
  if (id.startsWith("s2.")) return "Point " + id.slice(3);
  return "Article " + id;
}

const WORD = /[\p{L}\p{N}_]+/gu;
const tok = t => t.match(/[\p{L}\p{N}_]+|[^\p{L}\p{N}_]+/gu) || [];
const wtok = t => t.match(/\S+\s*|\s+/g) || [];
function lcs(a, b) {
  let p = 0, n = a.length, m = b.length;
  while (p < n && p < m && a[p] === b[p]) p++;
  let s = 0;
  while (s < n - p && s < m - p && a[n - 1 - s] === b[m - 1 - s]) s++;
  const A = a.slice(p, n - s), B = b.slice(p, m - s), N = A.length, M = B.length;
  const ops = [];
  if (N && M && N * M <= 6e6) {
    const W = M + 1, T = new Uint16Array((N + 1) * W);
    for (let i = N - 1; i >= 0; i--) for (let j = M - 1; j >= 0; j--)
      T[i * W + j] = A[i] === B[j] ? T[(i + 1) * W + j + 1] + 1 : Math.max(T[(i + 1) * W + j], T[i * W + j + 1]);
    let i = 0, j = 0;
    while (i < N || j < M) {
      if (i < N && j < M && A[i] === B[j]) { ops.push(0); i++; j++; }
      else if (j >= M || (i < N && T[(i + 1) * W + j] >= T[i * W + j + 1])) { ops.push(1); i++; }
      else { ops.push(2); j++; }
    }
  } else {
    for (let i = 0; i < N; i++) ops.push(1);
    for (let j = 0; j < M; j++) ops.push(2);
  }
  const segs = [];
  let i = 0, j = 0;
  const add = (t, di, dj) => {
    const last = segs[segs.length - 1];
    if (last && last.t === t) { last.a1 += di; last.b1 += dj; }
    else segs.push({ t, a0: i, a1: i + di, b0: j, b1: j + dj });
    i += di; j += dj;
  };
  if (p) add("=", p, p);
  for (const o of ops) o === 0 ? add("=", 1, 1) : o === 1 ? add("x", 1, 0) : add("x", 0, 1);
  if (s) add("=", s, s);
  return segs;
}
const offsets = ts => { const o = [0]; for (const t of ts) o.push(o[o.length - 1] + t.length); return o; };

function pushRun(out, s, n) { if (n <= 0) return; const k = out.length; if (k && out[k - 2] === s) out[k - 1] += n; else out.push(s, n); }
function sliceRuns(runs, from, to) {
  const out = [];
  for (let i = 0, p = 0; i < runs.length && p < to; i += 2) {
    const a = p, b = p + runs[i + 1]; p = b;
    pushRun(out, runs[i], Math.min(b, to) - Math.max(a, from));
  }
  return out;
}
function catRuns(...parts) { const out = []; for (const r of parts) for (let i = 0; i < r.length; i += 2) pushRun(out, r[i], r[i + 1]); return out; }

const T_START = performance.now();
const E = [];
const problems = [];
const U = D.units.map((u, ui) => {
  const unit = { ...u, ui, edits: [], v: [{ day: 0, text: u.a, runs: u.a != null ? [0, u.a.length] : null }] };
  for (const [law, day, sec, place, pos, old, nu] of u.e) {
    const k = E.length + 1;
    const e = { k, ui, law, day, sec, place, pos, old, new: nu };
    E.push(e); unit.edits.push(e);
    const prev = unit.v[unit.v.length - 1];
    let next;
    if (pos === -1) next = { text: nu, runs: [k, nu.length] };
    else if (pos === -2) next = { text: null, runs: null };
    else {
      const t = prev.text || "";
      if (t.substr(pos, old.length) !== old) problems.push(`${u.id}: edit ${sec} did not find its words`);
      const ta = tok(old), tb = tok(nu), oa = offsets(ta), ob = offsets(tb);
      const region = sliceRuns(prev.runs || [], pos, pos + old.length);
      const mid = [];
      for (const sg of lcs(ta, tb)) {
        if (sg.t === "=") for (let r = sliceRuns(region, oa[sg.a0], oa[sg.a1]), i = 0; i < r.length; i += 2) pushRun(mid, r[i], r[i + 1]);
        else pushRun(mid, k, ob[sg.b1] - ob[sg.b0]);
      }
      next = { text: t.slice(0, pos) + nu + t.slice(pos + old.length), runs: catRuns(sliceRuns(prev.runs || [], 0, pos), mid, sliceRuns(prev.runs || [], pos + old.length, t.length)) };
    }
    next.day = day; next.e = e;
    unit.v.push(next);
  }
  return unit;
});
const srcPal = new Uint8Array(E.length + 1);
E.forEach(e => { srcPal[e.k] = e.law + 1; });
const byId = Object.fromEntries(U.map(u => [u.id, u]));
const lastDay = Math.max(START, ...E.map(e => e.day));
const TODAY = Math.max(nowDay, D.built || 0, lastDay);
const MAXI = toIdx(TODAY);

function versionAt(u, d) {
  let k = 0;
  for (let i = 1; i < u.v.length; i++) if (u.v[i].day <= d) k = i;
  return u.v[k];
}
function words(v) {
  if (v.w) return v.w;
  const t = v.text || "", runs = v.runs || [], st = [], en = [], sr = [];
  const re = new RegExp(WORD.source, "gu");
  let m, ri = 0, rs = 0;
  while ((m = re.exec(t))) {
    const a = m.index, b = a + m[0].length;
    while (ri < runs.length - 2 && rs + runs[ri + 1] <= a) { rs += runs[ri + 1]; ri += 2; }
    let best = runs[ri] || 0, bn = -1;
    for (let j = ri, js = rs; j < runs.length && js < b; js += runs[j + 1], j += 2) {
      const n = Math.min(b, js + runs[j + 1]) - Math.max(a, js);
      if (n > bn || (n === bn && runs[j] > best)) { best = runs[j]; bn = n; }
    }
    st.push(a); en.push(b); sr.push(best);
  }
  return (v.w = { s: st, e: en, src: sr, n: st.length });
}
function fnv(s) { let x = 0x811c9dc5; for (let i = 0; i < s.length; i++) x = Math.imul(x ^ s.charCodeAt(i), 0x01000193) >>> 0; return x; }
let matched = 0;
for (const u of U) {
  const fin = u.v[u.v.length - 1].text;
  if ((fin == null && u.h == null) || (fin != null && fnv(fin) === u.h)) matched++;
}
const replayMs = performance.now() - T_START;
const todayText = u => u.t != null ? u.t : u.v[u.v.length - 1].text;

const blocks = [];
for (const u of U) {
  let b = blocks[blocks.length - 1];
  if (!b || b.ch !== u.ch) blocks.push(b = { ch: u.ch, units: [] });
  b.units.push(u);
}
const DAYS = [START, ...new Set(E.map(e => e.day).filter(d => d > START))].sort((a, b) => a - b);
const blockCounts = DAYS.map(d => blocks.map(b => b.units.reduce((n, u) => n + words(versionAt(u, d)).n, 0)));

function countAt(d) {
  const c = new Array(PAL.length).fill(0);
  for (const u of U) { const w = words(versionAt(u, d)); for (let i = 0; i < w.n; i++) c[srcPal[w.src[i]]]++; }
  return c;
}

function subjects(text) {
  if (!text) return [];
  const lines = text.split("\n"), out = [];
  for (const l of lines.slice(1)) {
    if (/^\d+(\.\d+)?\. /.test(l)) break;
    for (const x of l.replace(/[;.]+$/, "").split(/, | и /)) if (x.trim()) out.push(x.trim());
  }
  return out;
}

function partOf(text, at) {
  const lines = text.slice(0, at).split("\n");
  const cur = lines[lines.length - 1] + text.slice(at).split("\n")[0];
  let part = null, point = null;
  const pm = cur.match(/^([а-я](?:\.\d+)?)\) /);
  if (pm) point = pm[1];
  for (let i = lines.length - 1; i >= 0; i--) {
    const l = i === lines.length - 1 ? cur : lines[i];
    const m = l.match(/^(\d+(?:\.\d+)?)\. /);
    if (m) { part = m[1]; break; }
  }
  return [part ? "part " + part : "", point ? `point «${point}»` : ""].filter(Boolean).join(", ");
}

/* tooltip */
const tipEl = $("#tip");
let tipHtml = "";
function tipShow(html, x, y) {
  if (html !== tipHtml) { tipEl.innerHTML = html; tipHtml = html; }
  tipEl.hidden = false;
  const w = tipEl.offsetWidth, th = tipEl.offsetHeight, vw = document.documentElement.clientWidth, vh = window.innerHeight;
  let left = x + 16, top = y + 20;
  if (left + w > vw - 8) left = Math.max(8, x - w - 16);
  if (top + th > vh - 8) top = Math.max(8, y - th - 14);
  tipEl.style.transform = `translate(${Math.round(left)}px,${Math.round(top)}px)`;
}
const tipHide = () => { tipEl.hidden = true; };
const tipFrom = ev => {
  const el = ev.target.closest ? ev.target.closest("[data-tip]") : null;
  if (el) tipShow(el.dataset.tip, ev.clientX, ev.clientY);
  else if (ev.target.id !== "hero-canvas") tipHide();
};
document.addEventListener("pointermove", tipFrom);
document.addEventListener("pointerdown", tipFrom);
document.addEventListener("pointerleave", tipHide);
window.addEventListener("scroll", tipHide, { passive: true });
const lawTip = (l, extra) => `<b>${esc(l.label)}</b>` + (WHAT[l.id] ? `<div class="more">${esc(WHAT[l.id])}</div>` : `<div class="more" lang="ru">${esc(l.title || "")}</div>`)
  + `<div class="more">In force ${fmtDay(l.inforce)}${extra ? " · " + extra : ""}</div>`;

/* hero */
const hero = (() => {
  const box = $("#hero-box"), cv = $("#hero-canvas"), ctx = cv.getContext("2d");
  const range = $("#hero-range"), tl = $("#tl"), tlSvg = $("#tl-svg"), pin = $("#tl-pin"), playBtn = $("#hero-play");
  const CARD = document.documentElement.classList.contains("card");
  range.max = MAXI; range.value = MAXI;
  let day = TODAY, key = -1, lay = null, cur = null, cache = [], hover = null, lit = null, playing = false, raf = 0, dpr = 1;
  const maxWords = Math.max(...blockCounts.map(bc => bc.reduce((a, b) => a + b, 0)));
  const tlx = d => 20 + (toIdx(d) / MAXI) * (tl.clientWidth - 40);

  function layout() {
    const W = box.clientWidth, narrow = W < 640;
    const G = narrow || CARD ? 0 : 56, pitch = narrow ? 9 : 12, bar = narrow ? 6 : 8, gap = narrow ? 3 : 5, cgap = narrow ? 3 : 4;
    const target = CARD ? 286 : narrow ? 540 : Math.max(330, Math.min(620, window.innerHeight - 566));
    const nrows = (target - blocks.length * cgap) / pitch - blocks.length * 0.5;
    const ww = Math.max(0.5, (nrows * (W - G) - U.length * gap) / maxWords);
    lay = { W, G, pitch, bar, gap, cgap, ww, narrow };
    cache = DAYS.map(d => build(d));
    lay.H = Math.max(...cache.map(c => c.h));
    dpr = window.devicePixelRatio || 1;
    cv.width = Math.round(W * dpr); cv.height = Math.round(lay.H * dpr);
    cv.style.height = lay.H + "px";
    key = -1;
    drawTl();
    setDay(day, true);
  }

  function build(d) {
    const { W, G, pitch, bar, gap, cgap, ww } = lay;
    const segs = [], ch = [];
    let row = 0, x = G, extra = 0, n = 0;
    for (const b of blocks) {
      let any = false;
      for (const u of b.units) {
        const w = words(versionAt(u, d));
        if (!w.n) continue;
        if (!any) {
          if (x > G) { row++; x = G; }
          if (ch.length) extra += cgap;
          ch.push({ ch: b.ch, y: row * pitch + extra + 3 });
          any = true;
        } else x += gap;
        if (W - x < ww * 3) { row++; x = G; }
        n += w.n;
        let i = 0;
        while (i < w.n) {
          const end = Math.min(w.n, i + Math.max(1, Math.floor((W - x + 0.01) / ww)));
          for (let j = i; j < end;) {
            const c = srcPal[w.src[j]];
            let k = j + 1;
            while (k < end && srcPal[w.src[k]] === c) k++;
            segs.push({ x: x + (j - i) * ww, y: row * pitch + extra + 3, n: k - j, c, u: u.ui, w0: j, a: j === i, z: k === end });
            j = k;
          }
          x += (end - i) * ww; i = end;
          if (i < w.n) { row++; x = G; }
        }
      }
    }
    return { segs, ch, n, h: row * pitch + extra + bar + 3 };
  }

  function draw() {
    const { W, H, G, bar, ww } = lay, r = Math.min(2, bar / 2);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    if (G) {
      ctx.font = `11px ${css("--mono")}`;
      ctx.textBaseline = "top";
      ctx.fillStyle = css("--faint");
      for (const c of cur.ch) ctx.fillText(CH_SHORT(c.ch), 0, c.y - 2);
    }
    const hu = hover ? hover.u : -1;
    const paths = PAL.map(() => [new Path2D(), new Path2D()]);
    for (const s of cur.segs) {
      const dim = hu >= 0 ? s.u !== hu : lit ? !lit.has(s.c) : false, p = paths[s.c][dim ? 1 : 0], w = Math.max(1.5, s.n * ww);
      if (p.roundRect) p.roundRect(s.x, s.y, w, bar, [s.a ? r : 0, s.z ? r : 0, s.z ? r : 0, s.a ? r : 0]); else p.rect(s.x, s.y, w, bar);
    }
    const low = lit ? 0.16 : 0.3;
    PAL.forEach((c, i) => {
      ctx.fillStyle = c;
      ctx.globalAlpha = 1; ctx.fill(paths[i][0]);
      ctx.globalAlpha = low; ctx.fill(paths[i][1]);
    });
    ctx.globalAlpha = 1;
  }

  function setDay(d, force) {
    day = d;
    $("#hero-date").textContent = fmtDay(d);
    pin.style.left = tlx(d) + "px";
    $("#tl-year").textContent = Math.floor(d / 10000);
    let k = 0;
    for (let i = 0; i < DAYS.length; i++) if (DAYS[i] <= d) k = i;
    if (k === key && !force) return;
    key = k; cur = cache[k]; hover = null;
    draw();
    const c = new Array(PAL.length).fill(0);
    for (const s of cur.segs) c[s.c] += s.n;
    const arts = U.filter(u => /^\d/.test(u.id) && versionAt(u, d).text != null).length;
    $("#hero-count").textContent = `${fmt(cur.n)} words in ${arts} articles`;
    const inForce = E.filter(e => e.day <= d), last = inForce.reduce((a, e) => (!a || e.day >= a.day ? e : a), null);
    $("#hero-note").textContent = !last ? "The text as adopted by popular vote on 12 December 1993 and published on 25 December."
      : `${d >= TODAY ? "Today, " : ""}${fmt(c[0])} of the ${fmt(cur.n)} words are still those of 1993. The latest change came from the ${L[last.law].label}, in force ${fmtDay(last.day)}.`;
    legend(c);
  }

  function legend(c) {
    const items = [{ set: new Set([0]), col: C1993, name: "Text of 1993", n: c[0], tip: `<b>Text of 1993</b><div class="more">Adopted by popular vote on 12 December 1993</div>` }];
    for (const l of amendments) if (c[l.i + 1]) items.push({ set: new Set([l.i + 1]), col: l.color, name: l.short, n: c[l.i + 1], tip: lawTip(l, `${fmt(c[l.i + 1])} words in the text on this day`) });
    const a65 = L.filter(l => l.a65), n65 = a65.reduce((s, l) => s + c[l.i + 1], 0);
    if (n65) items.push({ set: new Set(a65.map(l => l.i + 1)), col: C65, name: "Regions added and renamed", n: n65, tip: `<b>Article 65 decrees and laws</b><div class="more">The list of regions changes without a Law on Amendment: by a law admitting a region, or by a decree when a region renames itself.</div>` });
    $("#hero-key").replaceChildren(...items.map(it => h("span", {
      class: "k", "data-law": "1", "data-tip": it.tip,
      onpointerenter: () => { lit = it.set; draw(); }, onpointerleave: () => { lit = null; draw(); },
    }, h("i", { class: "sw", style: `background:${it.col}` }), it.name, " ", h("b", {}, fmt(it.n)))));
  }

  function drawTl() {
    const W = tl.clientWidth, base = 70, narrow = W < 640, A = D.added || {};
    const max = Math.max(1, ...L.map(l => (A[l.id] || [0])[0]));
    const kids = [sv("line", { x1: 0, x2: W, y1: base + 0.5, y2: base + 0.5, stroke: LINE2 })];
    for (let y = 2000; y <= Math.floor(TODAY / 10000); y += narrow ? 10 : 5) {
      const X = tlx(y * 10000 + 101);
      kids.push(sv("line", { x1: X, x2: X, y1: base, y2: base + 5, stroke: LINE2 }), sv("text", { x: X, y: base + 36, "text-anchor": "middle" }, y));
    }
    kids.push(sv("text", { x: 0, y: base + 36 }, "1993"));
    const seen = {};
    for (const l of L) {
      const k = seen[l.inforce] = (seen[l.inforce] || 0) + 1, n = (A[l.id] || [0])[0];
      const X = tlx(l.inforce) + (k - 1) * 4, hgt = 8 + 50 * Math.sqrt(n / max), w = l.a65 ? 2 : 3;
      const set = new Set([l.i + 1]);
      kids.push(sv("g", {
        class: "tb", "data-tip": lawTip(l, `${fmt(n)} words written`) + `<div class="hint">Click to go to this day</div>`,
        onpointerenter: () => { lit = set; draw(); }, onpointerleave: () => { lit = null; draw(); },
        onclick: () => { stop(); range.value = toIdx(l.inforce); setDay(l.inforce); },
      }, sv("rect", { x: X - 5, y: 0, width: 10, height: base, fill: "transparent" }), sv("rect", { x: X - w / 2, y: base - hgt, width: w, height: hgt, fill: l.color })));
    }
    tlSvg.replaceChildren(...kids);
  }

  function at(ev) {
    const r = cv.getBoundingClientRect(), x = ev.clientX - r.left, y = ev.clientY - r.top, { pitch, ww } = lay;
    for (const s of cur.segs) {
      if (y >= s.y - 2 && y < s.y - 2 + pitch && x >= s.x && x < s.x + Math.max(1.5, s.n * ww)) return { u: s.u, w: s.w0 + Math.min(s.n - 1, Math.floor((x - s.x) / ww)), c: s.c };
    }
    return null;
  }

  function wordTip(t) {
    const u = U[t.u], v = versionAt(u, day), w = words(v), text = v.text;
    const a = Math.max(0, t.w - 6), b = Math.min(w.n - 1, t.w + 6);
    const before = text.slice(w.s[a], w.s[t.w]).replace(/\s+/g, " "), word = text.slice(w.s[t.w], w.e[t.w]), after = text.slice(w.e[t.w], w.e[b]).replace(/\s+/g, " ");
    const src = w.src[t.w], e = src ? E[src - 1] : null, where = partOf(text, w.s[t.w]);
    return `<b>${esc(unitTitle(u.id))}</b>${where ? ` <span class="muted">${esc(where)}</span>` : ""}`
      + (u.ch ? `<div class="more">${esc(chName(u.ch))}${CH_EN[u.ch] && u.ch < 10 ? ". " + esc(CH_EN[u.ch]) : ""}</div>` : "")
      + `<div class="ctx" lang="ru" style="--c:var(${PALV[t.c]})">${a > 0 ? "… " : ""}${esc(before)}<mark>${esc(word)}</mark>${esc(after)}${b < w.n - 1 ? " …" : ""}</div>`
      + `<div class="who"><i class="sw" style="background:var(${PALV[t.c]})"></i><span>${e ? `Written by the ${esc(L[e.law].label)}, in force ${fmtDay(e.day)}` : "Text of 1993, unchanged since"}</span></div>`;
  }

  cv.addEventListener("pointermove", ev => {
    const t = at(ev);
    if (!t) { if (hover) { hover = null; draw(); } tipHide(); return; }
    const redraw = !hover || hover.u !== t.u;
    hover = t;
    if (redraw) draw();
    tipShow(wordTip(t), ev.clientX, ev.clientY);
  });
  cv.addEventListener("pointerleave", () => { hover = null; tipHide(); draw(); });
  cv.addEventListener("click", ev => {
    const t = at(ev);
    if (t && ev.pointerType !== "touch") explore.open(U[t.u].id, day);
  });

  range.addEventListener("input", () => { stop(); setDay(fromIdx(+range.value)); });
  function stop() { playing = false; cancelAnimationFrame(raf); playBtn.classList.remove("on"); playBtn.setAttribute("aria-label", "Play the history"); }
  function play() {
    if (+range.value >= MAXI) range.value = 0;
    playing = true; playBtn.classList.add("on"); playBtn.setAttribute("aria-label", "Pause");
    let last = performance.now(), pos = +range.value;
    const rate = MAXI / 12000;
    const step = t => {
      if (!playing) return;
      pos = Math.min(MAXI, pos + (t - last) * rate); last = t;
      range.value = Math.round(pos);
      setDay(fromIdx(Math.round(pos)));
      if (pos >= MAXI) return stop();
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  }
  playBtn.addEventListener("click", () => (playing ? stop() : play()));
  window.addEventListener("resize", debounce(layout, 120));
  return { layout, redraw: () => { if (lay) draw(); }, get day() { return day; } };
})();

/* claim */
(() => {
  const good = !problems.length && matched === U.length;
  $("#claim").replaceChildren(
    `The text of 1993 and all ${fmt(E.length)} edits made to it by ${L.length} laws and decrees are written in Lean, a language for proofs. Each edit has to find the exact words it removes, and replayed in order they have to rebuild today's official text letter for letter. `,
    h("span", {}, good ? `They do. ${D.theorems ? fmt(D.theorems.length) + " theorems, tests and citations check it, and " : ""}${D.lean.sorry === 0 ? "nothing is assumed." : D.lean.sorry + " steps are still assumed."}`
      : `${U.length - matched} of ${U.length} units do not match yet.`));
})();

/* figures */
const FIG = {};
const figLabel = (x, y, t, a = {}) => sv("text", { x, y, "font-size": 12, fill: MUTED, ...a }, t);

FIG.share_by_law = W => {
  const c = countAt(TODAY), total = c.reduce((a, b) => a + b, 0);
  const A = D.added || {}, add = ls => ls.reduce((s, l) => s + (A[l.id] ? A[l.id][0] : 0), 0);
  const rows = [{ name: "Text of 1993", color: C1993, n: c[0] }];
  for (const l of amendments) rows.push({ name: l.label, color: l.color, n: c[l.i + 1], add: add([l]) });
  const a65 = L.filter(l => l.a65);
  if (a65.length) rows.push({ name: `Article 65 decrees and laws (${a65.length})`, color: C65, n: a65.reduce((s, l) => s + c[l.i + 1], 0), add: add(a65) });
  const narrow = W < 560, lw = narrow ? 0 : 240, rh = narrow ? 44 : 30, top = 58;
  const H = top + rows.length * rh + 4, bw = W - lw - (narrow ? 0 : 250);
  const tail = r => `${fmt(r.n)} words · ${pct(r.n, total)}` + (r.add != null && D.added ? ` · added ${fmt(r.add)}` : "");
  const kids = [];
  let x = 0;
  for (const r of rows) {
    const w = (r.n / total) * W;
    kids.push(sv("rect", { x, y: 0, width: Math.max(1, w - 2), height: 26, rx: 2, fill: r.color, "data-tip": `<b>${esc(r.name)}</b><div class="more">${fmt(r.n)} words, ${pct(r.n, total)} of today's text</div>` }));
    x += w;
  }
  kids.push(figLabel(0, 46, narrow ? `Today's ${fmt(total)} words, by who wrote them` : `All ${fmt(total)} words of today's text, by the instrument that wrote them`));
  const max = Math.max(...rows.map(r => r.n));
  rows.forEach((r, i) => {
    const y = top + i * rh;
    if (narrow) {
      kids.push(sv("text", { x: 0, y: y + 13, "font-size": 12.5, fill: INK }, r.name));
      kids.push(sv("text", { x: W, y: y + 13, "font-size": 12, fill: MUTED, "text-anchor": "end" }, `${fmt(r.n)} · ${pct(r.n, total)}`));
      kids.push(sv("rect", { x: 0, y: y + 20, width: Math.max(2, (r.n / max) * W), height: 10, rx: 2, fill: r.color }));
      if (r.add != null && D.added) kids.push(sv("text", { x: W, y: y + 30, "font-size": 11.5, fill: FAINT, "text-anchor": "end" }, `added ${fmt(r.add)}`));
    } else {
      kids.push(sv("text", { x: 0, y: y + 15, "font-size": 13, fill: INK }, r.name));
      kids.push(sv("rect", { x: lw, y: y + 5, width: Math.max(2, (r.n / max) * bw), height: 14, rx: 3, fill: r.color }));
      kids.push(sv("text", { x: lw + Math.max(2, (r.n / max) * bw) + 8, y: y + 16, "font-size": 12.5, fill: MUTED }, tail(r)));
    }
  });
  return [sv("svg", { width: W, height: H, viewBox: `0 0 ${W} ${H}` }, kids),
    h("p", { class: "figcap" }, "Words in today's text, counted the way a code blame counts: when a law restates a whole part or article, the words it repeats unchanged keep their earlier author. \u201cAdded\u201d counts every word an instrument put in, including words a later law replaced.")];
};

FIG.terms = W => {
  const terms = [[1996, 2000, "Yeltsin", "Y"], [2000, 2004, "Putin", "P"], [2004, 2008, "Putin", "P"], [2008, 2012, "Medvedev", "M"], [2012, 2018, "Putin", "P"], [2018, 2024, "Putin", "P"], [2024, 2030, "Putin", "P"], [2030, 2036, "?", "?"], [2036, 2042, "?", "?"]];
  const rules = [
    ["1993 text", "no more than two terms in a row", [["barred_by_1993", 0], ["", 0], ["", 0]]],
    ["2020 text, part 3 alone", "no more than two terms", [["barred_by_two_terms", 0], ["", 0], ["", 0]]],
    ["2020 text with part 3.1", "earlier terms not counted", [["allowed_by_reset", 1], ["allowed_2030", 1], ["barred_2036", 0]]],
  ];
  const narrow = W < 620, stack = W < 900, lw = stack ? 0 : 212, x0 = lw, x1 = W - 4;
  const X = y => x0 + ((y - 1996) / (2042 - 1996)) * (x1 - x0);
  const kids = [];
  const rowH = stack ? 54 : 46, top = 26;
  kids.push(figLabel(0, 12, narrow ? "Who held each term" : "Term of office and who held it", { "font-weight": 600, fill: INK }));
  terms.forEach(([a, b, who, ini]) => {
    const hyp = who === "?";
    kids.push(sv("rect", { x: X(a) + 1, y: top + 2, width: X(b) - X(a) - 2, height: 26, rx: 2, fill: hyp ? "transparent" : PRESS, stroke: hyp ? LINE2 : "none", "stroke-dasharray": hyp ? "3 3" : null, "data-tip": `<b>${hyp ? "A later term" : who}</b><div class="more">${a} to ${b}</div>` }));
    const label = narrow ? ini : who === "?" ? "next" : who;
    kids.push(sv("text", { x: (X(a) + X(b)) / 2, y: top + 19, "font-size": 12, "text-anchor": "middle", fill: hyp ? FAINT : INK2, "pointer-events": "none" }, label));
  });
  [1996, 2000, 2008, 2012, 2018, 2024, 2030, 2036, 2042].forEach(y => {
    if (narrow && [2000, 2008, 2018, 2030, 2042].includes(y)) return;
    kids.push(sv("text", { x: X(y), y: top + 44, "font-size": 11, "text-anchor": y === 1996 ? "start" : y === 2042 ? "end" : "middle", fill: FAINT }, y));
  });
  const xa = X(2020.5);
  let y = top + 62;
  rules.forEach(([name, sub, cells]) => {
    if (stack) kids.push(sv("text", { x: 0, y: y + 12, "font-size": 13, fill: INK }, name, sv("tspan", { fill: MUTED, "font-size": 12 }, "  " + sub)));
    else kids.push(sv("text", { x: 0, y: y + 13, "font-size": 13, fill: INK }, name), sv("text", { x: 0, y: y + 29, "font-size": 11.5, fill: FAINT }, sub));
    const cy = stack ? y + 21 : y + 4;
    kids.push(sv("line", { x1: x0, x2: x1, y1: cy + 12, y2: cy + 12, stroke: LINE }));
    [2024, 2030, 2036].forEach((ty, k) => {
      const [thm, ok] = cells[k], a = X(ty) + 1, w = X(ty + 6) - X(ty) - 2;
      kids.push(sv("rect", { x: a, y: cy, width: w, height: 24, rx: 2, fill: ok ? INK : "transparent", stroke: ok ? INK : LINE2, "data-tip": `<b>${ok ? "Allowed to run" : "Barred from running"} in ${ty}</b><div class="more">${thm ? "Theorem " + thm + " in Zakon/Model/Terms.lean" : "Follows from the term before"}</div>` }));
      kids.push(sv("text", { x: a + w / 2, y: cy + 16, "font-size": narrow ? 10.5 : 12, "text-anchor": "middle", fill: ok ? BG : MUTED, "pointer-events": "none" }, narrow ? (ok ? "yes" : "no") : ok ? "allowed" : "barred"));
    });
    y += rowH;
  });
  kids.push(sv("line", { x1: xa, x2: xa, y1: top - 6, y2: y - 8, stroke: "var(--c5)", "stroke-width": 1.5, "stroke-dasharray": "2 3" }));
  if (narrow) kids.push(sv("text", { x: W, y: 12, "font-size": 11, "text-anchor": "end", fill: INK }, "dotted: 4 Jul 2020"));
  else kids.push(sv("text", { x: xa - 4, y: top - 10, "font-size": 11, "text-anchor": "end", fill: INK }, "Amendment in force, 4 July 2020"));
  const H = y;
  return [sv("svg", { width: W, height: H + 4, viewBox: `0 -4 ${W} ${H + 4}` }, kids),
    h("p", { class: "figcap" }, "Could the person who was President on 4 July 2020 run for each later term? The verdicts for 2024 under each rule, and for 2030 and 2036 under part 3.1, are theorems in Zakon/Model/Terms.lean: ", ["barred_by_1993", "barred_by_two_terms", "allowed_by_reset", "allowed_2030", "barred_2036"].map((t, i) => {
      const id = anchor("thm", "Zakon/Model/Terms.lean", t);
      return [i ? ", " : "", THM.has(id) ? h("a", { href: "#" + id, onclick: proofJump }, h("code", { class: "m" }, t)) : h("code", { class: "m" }, t)];
    }), ". The other cells follow from the term before.")];
};

FIG.subjects = W => {
  const u = byId["65"];
  if (!u) return null;
  const pts = [];
  let prev = null;
  for (let i = 0; i < u.v.length; i++) {
    const v = u.v[i];
    if (i + 1 < u.v.length && u.v[i + 1].day === v.day) continue;
    const s = subjects(v.text);
    const d = Math.max(START, v.day);
    const ev = { day: d, n: s.length, s, e: v.e };
    if (prev) {
      const A = new Set(prev.s), B = new Set(s);
      ev.added = s.filter(x => !A.has(x)); ev.removed = prev.s.filter(x => !B.has(x));
      ev.laws = [...new Set(u.edits.filter(e => e.day === v.day).map(e => e.law))];
    }
    pts.push(ev); prev = ev;
  }
  const narrow = W < 560, lp = 30, top = 18, ch = narrow ? 170 : 200;
  const ns = pts.map(p => p.n), lo = Math.min(...ns) - 1, hi = Math.max(...ns) + 1;
  const X = d => lp + (toIdx(d) / MAXI) * (W - lp - 10), Y = n => top + ((hi - n) / (hi - lo || 1)) * ch;
  const kids = [];
  for (let n = lo; n <= hi; n++) {
    if ((hi - lo) > 8 && n % 2) continue;
    kids.push(sv("line", { x1: lp, x2: W - 10, y1: Y(n), y2: Y(n), stroke: LINE }));
    kids.push(sv("text", { x: lp - 8, y: Y(n) + 4, "font-size": 11, "text-anchor": "end", fill: FAINT }, n));
  }
  let d = "";
  pts.forEach((p, i) => { d += i ? `H${X(p.day)}V${Y(p.n)}` : `M${X(p.day)},${Y(p.n)}`; });
  d += `H${X(TODAY)}`;
  kids.push(sv("path", { d, fill: "none", stroke: INK, "stroke-width": 2 }));
  const years = [1994, 2000, 2005, 2010, 2015, 2020, 2025].filter(y => !narrow || y % 10 === 0 || y === 1994);
  years.forEach(y => kids.push(sv("text", { x: X(y * 10000 + 101), y: top + ch + 20, "font-size": 11, "text-anchor": "middle", fill: FAINT }, y)));
  pts.forEach((p, i) => {
    if (!i) return;
    const changed = p.added.length || p.removed.length;
    const x = X(p.day);
    const tip = `<b>${fmtDay(p.day)}</b><div class="more">${p.n === pts[i - 1].n ? p.n + " regions, one renamed" : pts[i - 1].n + " regions become " + p.n}</div>`
      + (p.added.length ? `<div class="more" lang="ru">${p.n === pts[i - 1].n ? "new name" : "added"}: ${esc(p.added.join(", "))}</div>` : "")
      + (p.removed.length ? `<div class="more" lang="ru">${p.n === pts[i - 1].n ? "was" : "removed"}: ${esc(p.removed.join(", "))}</div>` : "");
    if (p.n !== pts[i - 1].n) {
      kids.push(sv("circle", { cx: x, cy: Y(p.n), r: 3.5, fill: BG, stroke: INK, "stroke-width": 2 }));
      kids.push(sv("circle", { cx: x, cy: Y(p.n), r: 11, fill: "transparent", "data-tip": tip }));
      const nx = pts.slice(i + 1).find(q => q.n !== p.n), low = p.n < pts[i - 1].n && (!nx || nx.n > p.n), high = p.n > pts[i - 1].n && (!nx || nx.n < p.n);
      if (low || high) kids.push(sv("text", { x: x + 6, y: low ? Y(p.n) + 16 : Y(p.n) - 8, "font-size": 11.5, fill: INK }, p.n));
    } else if (changed) {
      kids.push(sv("line", { x1: x, x2: x, y1: top + ch - 6, y2: top + ch + 4, stroke: C65, "stroke-width": 2 }));
      kids.push(sv("rect", { x: x - 6, y: top + ch - 12, width: 12, height: 22, fill: "transparent", "data-tip": tip }));
    }
  });
  const H = top + ch + 30;
  const seen = d => { const v = (D.art65 || []).filter(x => x.day === d).pop(); return v ? v.witnessed : null; };
  const evs = pts.slice(1).filter(p => p.added.length || p.removed.length || p.n !== pts[0].n);
  const tbl = evs.length ? h("table", { class: "t", style: "margin-top:16px" },
    h("tr", {}, h("th", {}, "In force"), narrow ? null : h("th", {}, "Subjects"), h("th", {}, "What changed in the list"), narrow ? null : h("th", {}, "Instrument")),
    evs.map((p, i) => {
      const before = (pts[pts.indexOf(p) - 1] || {}).n;
      return h("tr", {},
        h("td", { class: "num", style: "white-space:nowrap" }, shortDay(p.day), narrow ? h("div", {}, before === p.n ? `${p.n} subjects` : `${before} to ${p.n}`) : null, seen(p.day) === false ? h("div", { class: "muted small", title: "No dated copy of this version was found; it is rebuilt from the instruments." }, "reconstructed") : null),
        narrow ? null : h("td", { class: "num", style: "white-space:nowrap" }, before === p.n ? p.n : `${before} to ${p.n}`),
        h("td", {}, p.added.length ? h("div", {}, h("span", { class: "muted" }, before === p.n ? "new name: " : "added: "), p.added.join(", ")) : null,
          p.removed.length ? h("div", { class: "muted" }, (before === p.n ? "was: " : "removed: ") + p.removed.join(", ")) : null,
          narrow ? h("div", { class: "muted small" }, (p.laws || []).map(k => L[k].label).join("; ")) : null),
        narrow ? null : h("td", { class: "muted" }, (p.laws || []).map(k => L[k].label).join("; ")));
    })) : h("p", { class: "figcap" }, "No changes to the list are recorded yet.");
  return [sv("svg", { width: W, height: H, viewBox: `0 0 ${W} ${H}` }, kids), tbl];
};

FIG.votes = W => {
  const P = D.procedure;
  if (!P) return null;
  const narrow = W < 640;
  const bar = (v, need, of, col) => sv("svg", { width: "100%", height: 14, viewBox: "0 0 100 14", preserveAspectRatio: "none", style: "display:block;margin-top:7px" },
    sv("rect", { x: 0, y: 4, width: 100, height: 6, fill: PRESS }),
    sv("rect", { x: 0, y: 4, width: (v / of) * 100, height: 6, fill: col }),
    sv("rect", { x: (need / of) * 100 - 0.3, y: 0, width: 0.6, height: 14, fill: INK }));
  const cell = (v, need, of, col, what) => v == null || !of ? h("div", { class: "muted small" }, "not recorded")
    : h("div", { "data-tip": `<b>${fmt(v)} of ${fmt(of)} ${what}</b><div class="more">${fmt(need)} were needed, so ${fmt(v - need)} to spare</div>` },
      h("div", { class: "num", style: "font-size:13.5px" }, h("b", {}, fmt(v)), narrow ? `/${fmt(of)}` : ` of ${fmt(of)}`, narrow ? null : h("span", { class: "muted" }, ` · needed ${fmt(need)}`)),
      narrow ? h("div", { class: "muted small num" }, `needed ${fmt(need)}`) : null, bar(v, need, of, col));
  const head = narrow ? ["Duma", "Council", "Regions"] : ["State Duma, final vote", "Federation Council", "Regional legislatures"];
  const said = ["deputies voted for", "members voted for", "regional legislatures approved"];
  const grid = h("div", { class: "vote-grid" });
  if (!narrow) grid.append(h("div"), ...head.map(t => h("div", { class: "vh" }, t)));
  for (const p of P) {
    const l = L.find(x => x.id === p.id), col = l ? l.color : INK;
    grid.append(h("div", { class: "vl" }, h("i", { class: "sw", style: `background:${col}` }), l ? l.label : p.id));
    ["duma", "fc", "regions"].forEach((k, i) => {
      const x = p[k] || {}, c = cell(x.for, x.need, x.of, col, said[i]);
      grid.append(narrow ? h("div", {}, h("div", { class: "muted small" }, head[i]), c) : c);
    });
  }
  const people = P.find(p => p.people);
  const out = [grid, h("p", { class: "figcap" }, "Thresholds: two thirds of the 450 deputies, three quarters of the Federation Council's members, two thirds of the regional legislatures (article 108 part 2 and article 136). The tick marks the threshold.")];
  if (people) {
    const v = people.people;
    out.push(h("p", { class: "figcap" }, `The 2020 law also required an all-Russian vote, held on ${fmtDay(v.official_date)}: ${v.yes_percent}% yes and ${v.no_percent}% no, with turnout of ${v.turnout_percent}%, according to the Central Election Commission.`));
  }
  return out;
};

FIG.untouched = W => {
  const narrow = W < 560, lw = narrow ? 0 : 284, sq = 14, g = 3, rw = narrow ? W : W - lw - 76;
  const per = Math.max(4, Math.floor((rw + g) / (sq + g)));
  const kids = [];
  let y = 0;
  for (const b of blocks) {
    const edited = b.units.filter(u => u.edits.length).length;
    const label = b.ch === 0 ? "Preamble" : b.ch === 10 ? "Section Two" : `Chapter ${b.ch}`;
    const sub = b.ch ? CH_EN[b.ch] : "";
    const rows = Math.ceil(b.units.length / per);
    if (narrow) {
      kids.push(sv("text", { x: 0, y: y + 12, "font-size": 12.5, fill: INK, "font-weight": 600 }, label + " "));
      kids.push(sv("text", { x: W, y: y + 12, "font-size": 12, fill: MUTED, "text-anchor": "end" }, `${edited} of ${b.units.length} edited`));
      y += 20;
    } else {
      kids.push(sv("text", { x: 0, y: y + 11, "font-size": 13, fill: INK, "font-weight": 600 }, label));
      kids.push(sv("text", { x: 0, y: y + 27, "font-size": 11.5, fill: FAINT }, sub));
    }
    const x0 = narrow ? 0 : lw;
    b.units.forEach((u, i) => {
      const x = x0 + (i % per) * (sq + g), yy = y + Math.floor(i / per) * (sq + g);
      const am = u.edits.filter(e => !L[e.law].a65), lastE = am.length ? am.reduce((a, e) => (e.day >= a.day ? e : a)) : null;
      const by = [...new Set(u.edits.map(e => L[e.law].label))];
      kids.push(sv("rect", { x, y: yy, width: sq, height: sq, rx: 2, fill: lastE ? L[lastE.law].color : u.edits.length ? C65 : PRESS, style: "cursor:pointer", onclick: () => explore.open(u.id, TODAY),
        "data-tip": `<b>${esc(unitTitle(u.id))}</b><div class="more">${by.length ? "Changed by the " + esc(by.join(", the ")) : "Never changed"}</div><div class="hint">Click to read it</div>` }));
    });
    if (!narrow) kids.push(sv("text", { x: W, y: y + 11, "font-size": 12, fill: edited ? MUTED : INK, "text-anchor": "end" }, `${edited} of ${b.units.length}`));
    y += Math.max(narrow ? 0 : 34, rows * (sq + g)) + (narrow ? 14 : 12);
  }
  return [sv("svg", { width: W, height: y, viewBox: `0 0 ${W} ${y}` }, kids),
    h("p", { class: "figcap" }, "One square per unit: the preamble, each chapter heading, each article and each point of Section Two. A coloured square was changed by an amendment law and takes the colour of the last one. Gray: changed only in article 65's list. Dim: never changed.")];
};

FIG.attempts = W => {
  const A = D.attempts;
  if (!A) return null;
  const WHO = [["president", "The President"], ["deputies", "Groups of deputies"], ["regional_legislature", "Regional legislatures"], ["federation_council", "The Federation Council or its members", "federation_council_members"]];
  const FATE = [["passed", "became law", INK], ["rejected", "rejected by the Duma", "var(--g1)"], ["rejected_by_federation_council", "passed the Duma, stopped in the Federation Council", "var(--g2)"], ["returned", "returned unheard", "var(--g3)"], ["withdrawn", "withdrawn by the sponsor", "var(--g4)"], ["withdrawn_from_consideration", "taken off the agenda", PRESS], ["no_decision", "no recorded decision", "none"], ["unknown", "fate not found", "none"]];
  const known = new Set(WHO.flatMap(w => w.slice(2).concat(w[0])));
  const rows = WHO.map(([k, name, ...more]) => {
    const c = {};
    for (const kk of [k, ...more]) for (const [f, n] of Object.entries(A.rows[kk] || {})) c[f] = (c[f] || 0) + n;
    return { name, c, n: Object.values(c).reduce((a, b) => a + b, 0) };
  });
  const rest = Object.entries(A.rows).filter(([k]) => !known.has(k));
  if (rest.length) { const c = {}; for (const [, r] of rest) for (const [f, n] of Object.entries(r)) c[f] = (c[f] || 0) + n; rows.push({ name: "Others", c, n: Object.values(c).reduce((a, b) => a + b, 0) }); }
  const narrow = W < 560, lw = narrow ? 0 : 250, max = Math.max(...rows.map(r => r.n)), unit = (W - lw - 150) / max;
  const rh = narrow ? 50 : 36, kids = [];
  rows.forEach((r, i) => {
    const y = i * rh + (narrow ? 16 : 0);
    kids.push(sv("text", { x: 0, y: narrow ? y - 4 : y + 17, "font-size": 13, fill: INK }, r.name));
    let x = lw;
    for (const [f, label, col] of FATE) {
      const n = r.c[f] || 0;
      if (!n) continue;
      const w = n * unit;
      kids.push(sv("rect", { x: x + 1, y: y + 2, width: Math.max(1, w - 2), height: 22, rx: 2, fill: col === "none" ? "transparent" : col, stroke: col === "none" ? LINE2 : "none", "data-tip": `<b>${n} ${label}</b><div class="more">Introduced by: ${esc(r.name.toLowerCase())}</div>` }));
      if (w > 26) kids.push(sv("text", { x: x + w / 2, y: y + 17, "font-size": 12, "text-anchor": "middle", fill: f === "passed" ? BG : INK, "pointer-events": "none" }, n));
      x += w;
    }
    kids.push(sv("text", { x: x + 8, y: y + 17, "font-size": 12, fill: MUTED }, r.c.passed ? `${r.c.passed} of ${r.n} became law` : `${r.n}, none became law`));
  });
  const H = rows.length * rh + (narrow ? 16 : 0);
  const used = FATE.filter(([f]) => rows.some(r => r.c[f]));
  return [sv("svg", { width: W, height: H, viewBox: `0 0 ${W} ${H}` }, kids),
    h("div", { class: "keyrow plain" }, used.map(([, label, col]) => h("span", { class: "k" }, h("i", { class: "sw", style: col === "none" ? "box-shadow:inset 0 0 0 1px var(--line2)" : `background:${col}` }), label))),
    h("p", { class: "figcap" }, `All ${A.total} bills to amend the Constitution introduced in the State Duma since 1994, by who introduced them and what became of them.`)];
};

FIG.witness = W => {
  const C = D.collation;
  if (!C) return null;
  const out = [];
  for (const [era, name] of [["1993", "The 1993 text"], ["today", "Today's text"]]) {
    const c = C[era];
    if (!c) continue;
    const voters = c.witnesses.filter(w => w.role === "votes").length;
    out.push(h("h4", { style: "font-size:14px;margin:4px 0 8px" }, name));
    out.push(h("p", { class: "small muted", style: "margin-bottom:10px" },
      `${c.witnesses.length} copies (${voters} voting). ${c.substantive.length ? c.substantive.length + " places where the copies disagree on letters or digits" : "No disagreement on any letter or digit"}`
      + (c.punctuation != null ? `; ${fmt(c.punctuation)} on punctuation, spacing or case` : "")
      + (c.ocr != null ? `; ${fmt(c.ocr)} places where only the machine reading of the official scan differs` : "") + "."));
    if (c.substantive.length) {
      const rows = c.substantive.map(s => {
        const [pre, post] = String(s.context).split("[...]");
        return h("tr", {},
          h("td", { style: "white-space:nowrap" }, s.unit),
          h("td", {}, h("span", { class: "muted" }, pre || ""), h("mark", { class: "hl" }, s.chosen), h("span", { class: "muted" }, post || "")),
          h("td", {}, s.readings.map((r, i) => h("div", { class: "small" }, h("span", { class: r.text === s.chosen ? "" : "diff" }, r.text === s.chosen ? r.text : h("del", { style: "background:var(--del-bg);color:var(--del)" }, r.text || "(nothing)")), h("span", { class: "muted" }, " " + r.witnesses.join(", "))))),
          W < 640 ? null : h("td", { class: "small muted" }, s.rule));
      });
      const t = h("table", { class: "t" }, h("tr", {}, h("th", {}, "Where"), h("th", {}, "Context, with the reading chosen"), h("th", {}, "Readings"), W < 640 ? null : h("th", {}, "Rule")));
      rows.slice(0, 8).forEach(r => t.append(r));
      out.push(t);
      if (rows.length > 8) {
        const more = h("button", { class: "btn tiny", type: "button", style: "margin-top:10px", onclick: () => { rows.slice(8).forEach(r => t.append(r)); more.remove(); } }, `Show all ${rows.length}`);
        out.push(more);
      }
    }
    out.push(h("div", { style: "height:18px" }));
  }
  return out;
};

/* findings */
const asList = b => Array.isArray(b) ? b : b ? String(b).split(/\n\s*\n/) : [];
const anchor = (...p) => p.join("-").replace(/[^\w.-]+/g, "-");
const THM = new Set((D.theorems || []).map(t => anchor("thm", t.file, t.name)));
const FILES = new Set((D.theorems || []).map(t => anchor("file", t.file)));
function leanRef(x) {
  if (!x) return null;
  const file = typeof x === "object" && !Array.isArray(x) ? x.file : null;
  let names = Array.isArray(x) ? x : typeof x === "string" ? [x] : x.theorems || x.names || x.theorem || [];
  if (!Array.isArray(names)) names = [names];
  const ref = (id, label) => THM.has(id) || FILES.has(id) ? h("a", { href: "#" + id, onclick: proofJump }, h("code", {}, label)) : h("code", {}, label);
  return h("div", { class: "f-lean" }, "In Lean:", file ? ref(anchor("file", file), file) : null,
    names.map(t => typeof t === "string" ? ref(anchor("thm", file || "", t), t) : h("code", {}, t.name || JSON.stringify(t))));
}
function proofJump() { const f = $("#pf-find"); if (f && f.value) { f.value = ""; f.dispatchEvent(new Event("input")); } }
const figs = [];
(() => {
  const list = (D.findings || []).filter(f => !["limits", "sources"].includes(f.id));
  if (!list.length) { $("#findings").remove(); document.querySelector('.nav a[href="#findings"]').remove(); return; }
  $("#findings-list").replaceChildren(...list.map((f, i) => {
    const main = h("div", { class: "f-main" });
    const sec = h("article", { class: "finding", id: "f-" + f.id },
      h("div", { class: "f-head" }, h("h3", {}, f.title), f.lede ? h("p", { class: "f-lede" }, f.lede) : null), main);
    if (FIG[f.figure]) {
      const box = h("div", { class: "f-fig" });
      box.dataset.fig = f.figure;
      main.append(box); figs.push(box);
    }
    main.append(h("div", { class: "f-body" }, asList(f.body).map(p => h("p", {}, p))));
    const lr = leanRef(f.lean);
    if (lr) main.append(lr);
    return sec;
  }));
})();
function renderFigs() {
  for (const box of figs) {
    const W = Math.max(280, box.clientWidth - (parseFloat(getComputedStyle(box).paddingLeft) * 2 || 0));
    try {
      const r = FIG[box.dataset.fig](W);
      if (r) box.replaceChildren(...[r].flat()); else box.remove();
    } catch (err) { console.error(err); box.remove(); }
  }
}

/* how it works */
(() => {
  const S = D.lean.snippet;
  const st = h("div", { class: "step" }, h("h3", {}, "The replay"),
    h("p", {}, `Start from the text of 1993 and apply all ${fmt(E.length)} edits in the order they came into force. Each edit names the exact words it removes and where. If those words are not there, Lean stops.`),
    h("p", {}, `The result must equal today's official text, character for character, in all ${U.length} units: the preamble, every chapter heading, article and transitional point.`),
    h("div", { class: "demo" }, h("p", { class: "small" }, h("span", { class: "ok" }, "Checked in your browser. "),
      `This page just replayed the same ${fmt(E.length)} edits: ${problems.length ? problems.length + " did not find their words" : "every one found its words"}, and ${matched} of ${U.length} units came out identical to today's text`,
      ` (${Math.max(1, Math.round(replayMs))} ms).`,
      D.broken && D.broken.length ? ` Not yet matching: ${D.broken.map(unitTitle).join(", ")}.` : "")));
  const inp = h("input", { type: "text", value: "Дума", "aria-label": "Type some text", maxlength: 40 });
  const out = h("div", { class: "bytes" });
  const show = () => {
    const b = new TextEncoder().encode(inp.value);
    let n = 0n;
    for (let i = b.length - 1; i >= 0; i--) n = n * 256n + BigInt(b[i]);
    out.innerHTML = `bytes: ${[...b].map(x => x.toString(16).padStart(2, "0")).join(" ") || "none"}<br>number: <span class="big">${n.toString()}</span>`;
  };
  inp.addEventListener("input", show); show();
  const a81 = byId["81"] ? new TextEncoder().encode(todayText(byId["81"])).length : 0;
  const st2 = h("div", { class: "step" }, h("h3", {}, "Text as a number"),
    h("p", {}, "Lean checks text by arithmetic. Each Cyrillic letter is two bytes, each byte a number from 0 to 255, and the bytes read in base 256 make one whole number. Cutting text is division; joining is multiplication and addition."),
    a81 ? h("p", {}, `Article 81 as it stands today is one number about ${fmt(Math.round(a81 * Math.log10(256)))} digits long.`) : null,
    h("div", { class: "demo" }, inp, out));
  let q = null;
  if (S && S.lawtext) {
    const lines = S.lawtext.split("\n"), k = lines.findIndex(l => l.includes(S.new));
    if (k > 0) {
      const line = lines[k], i = line.indexOf(S.new);
      q = h("p", { class: "ru", style: "font-size:14px;color:var(--ink2)" }, lines[k - 1], " ", line.slice(0, i), h("mark", { class: "hl" }, S.new), line.slice(i + S.new.length));
    }
  }
  const lawL = S ? L.find(l => l.id === S.law) : null;
  const st3 = h("div", { class: "step" }, h("h3", {}, "The quotation check"),
    h("p", {}, "Every word an edit puts in must stand in the instrument that made it. Lean folds both to lower-case letters and digits, then looks the new words up in the instrument's own text, at a recorded place."),
    q && lawL ? h("div", { class: "demo" }, h("p", { class: "small muted", style: "margin-bottom:6px" }, `From the ${lawL.label}:`), q,
      S.unit === "96" ? h("p", { class: "small gloss", style: "margin-top:6px" }, "Part 1 of article 96 is to read: “1. The State Duma is elected for a term of five years.”") : null) : null);
  $("#steps").replaceChildren(st, st2, st3);
  if (!S) { $("#snippet").remove(); return; }
  const lid = leanLaw(S.law), chl = S.chapter >= 1 && S.chapter <= 9 ? "ch" + S.chapter : S.chapter === 0 ? "opening" : "transitional";
  const pad = " ".repeat(`  .splice ${S.pos} `.length);
  const code = `<span class="cm">-- Article ${esc(S.unit)}, as the ${esc(lawL ? lawL.label : S.law)} changed it</span>\n`
    + `⟨${lid}, <span class="str">${esc(lstr(S.sec))}</span>, <span class="str">${esc(lstr(S.place))}</span>, ${S.day},\n`
    + `  .splice ${S.pos} txt!<span class="str">${esc(lstr(S.old))}</span>\n${pad}txt!<span class="str">${esc(lstr(S.new))}</span>,\n`
    + `  some ${S.quote}⟩\n\n`
    + `<span class="kw">theorem</span> ${chl}_ok : ${chl}.all Article.ok = true := <span class="kw">by</span> decide +kernel`;
  $("#snippet").replaceChildren(
    h("div", {}, h("pre", { class: "code", html: code })),
    h("div", {}, h("h3", {}, "What the code says"),
      h("p", {}, `On ${fmtDay(S.day)}, go to byte ${S.pos} of article ${S.unit}. Check that the old words are there, byte for byte, and put the new ones in their place. The number after some says where the new words stand in the law's own text.`)),
    h("div", {}, h("h3", {}, "Why it matters"),
      h("p", {}, `Every one of the ${fmt(E.length)} edits is written this way. The theorem asks Lean's kernel to run all the edits of chapter ${S.chapter} and compare the result with today's text. If one word were wrong, the file would not compile.`)));
})();

/* explore */
const explore = (() => {
  const list = $("#ex-units"), main = $("#ex-main"), find = $("#ex-find");
  let cur = "81", day = TODAY;
  if (!byId[cur]) cur = U[0].id;

  function renderList() {
    const q = norm(find.value.trim());
    const kids = [];
    let lastCh = -1;
    for (const u of U) {
      let hit = null;
      if (q) {
        const label = norm(unitShort(u.id) + " " + u.id);
        const t = todayText(u) || u.a || "";
        const i = norm(t).indexOf(q);
        const idMatch = /^\d/.test(q) ? u.id === q || u.id.startsWith(q + ".") : label.includes(q);
        if (!idMatch && i < 0) continue;
        if (!idMatch && i >= 0) hit = (i > 20 ? "…" : "") + t.slice(Math.max(0, i - 20), i + q.length + 30).replace(/\s+/g, " ");
      }
      if (u.ch !== lastCh) {
        lastCh = u.ch;
        kids.push(h("div", { class: "ex-ch" }, chName(u.ch), u.ch ? h("span", {}, CH_EN[u.ch]) : null));
      }
      kids.push(h("button", { class: "ex-u" + (u.id === cur ? " on" : ""), type: "button", "data-id": u.id, onclick: () => select(u.id) },
        h("span", {}, unitShort(u.id), hit ? h("span", { class: "hit" }, hit) : null),
        u.edits.length ? h("span", { class: "c", title: `${u.edits.length} edit${u.edits.length > 1 ? "s" : ""}` }, u.edits.length) : null));
    }
    if (!kids.length) kids.push(h("p", { class: "muted small", style: "padding:10px" }, "Nothing matches."));
    list.replaceChildren(...kids);
  }

  function runsHtml(v) {
    const t = v.text, r = v.runs;
    let out = "", p = 0;
    for (let i = 0; i < r.length; i += 2) {
      const s = t.slice(p, p + r[i + 1]); p += r[i + 1];
      if (!r[i]) { out += esc(s); continue; }
      const e = E[r[i] - 1], l = L[e.law];
      out += `<span class="w" style="--c:${l.color}" data-tip="${esc(`<b>${esc(l.label)}</b><div class="more">${esc(e.sec)}, in force ${fmtDay(e.day)}</div>`)}">${esc(s)}</span>`;
    }
    return out;
  }

  function diffHtml(e, before) {
    if (e.pos === -1) return `<ins>${esc(e.new)}</ins>`;
    if (e.pos === -2) return `<span class="muted">The article was repealed.</span>`;
    const ta = wtok(e.old), tb = wtok(e.new), segs = lcs(ta, tb);
    let out = "";
    const t = before.text || "";
    const pre = t.slice(0, e.pos).match(/(?:\S+\s+){0,6}\S*$/)[0], post = t.slice(e.pos + e.old.length).match(/^\S*(?:\s+\S+){0,6}/)[0];
    if (pre) out += `<span class="gap">${pre.length < e.pos ? "… " : ""}</span>${esc(pre)}`;
    segs.forEach((s, i) => {
      if (s.t === "=") {
        const x = ta.slice(s.a0, s.a1);
        if (x.length > 18) {
          const a = i === 0 ? [] : x.slice(0, 7), b = i === segs.length - 1 ? [] : x.slice(-7);
          out += esc(a.join("")) + `<span class="gap">… </span>` + esc(b.join(""));
        } else out += esc(x.join(""));
      } else {
        const o = ta.slice(s.a0, s.a1).join(""), n = tb.slice(s.b0, s.b1).join("");
        if (o) out += `<del>${esc(o)}</del>`;
        if (n) out += `<ins>${esc(n)}</ins>`;
      }
    });
    if (post) out += esc(post) + (e.pos + e.old.length + post.length < t.length ? `<span class="gap"> …</span>` : "");
    return out;
  }

  function render() {
    const u = byId[cur], v = versionAt(u, day);
    const dates = [...new Set(u.edits.map(e => e.day))];
    const range = h("input", { type: "range", min: 0, max: MAXI, value: toIdx(day), "aria-label": "Date", style: "flex:1;min-width:180px" });
    range.addEventListener("input", () => { day = fromIdx(+range.value); renderBody(); dl.textContent = fmtDay(day); });
    const dl = h("span", { class: "d" }, fmtDay(day));
    const chips = h("div", { class: "chips" });
    const chipDays = [START, ...dates];
    const body = h("div");
    function renderBody() {
      const v = versionAt(u, day);
      [...chips.children].forEach((c, i) => c.classList.toggle("on", versionAt(u, chipDays[i]) === v));
      const kids = [];
      if (v.text == null) {
        const first = u.edits[0];
        kids.push(h("div", { class: "atext gone" }, first && first.pos === -1 && day < first.day
          ? `${unitTitle(u.id)} did not exist yet on ${fmtDay(day)}. The ${L[first.law].label} added it, in force ${fmtDay(first.day)}.`
          : `${unitTitle(u.id)} is not in the text on ${fmtDay(day)}.`));
      } else {
        kids.push(h("div", { class: "atext ru", html: runsHtml(v) }));
        const w = words(v), from93 = w.src.filter(s => !s).length;
        kids.push(h("p", { class: "ex-meta" }, `${fmt(w.n)} words on ${fmtDay(day)}. ${from93 === w.n ? "All of them are the words of 1993." : `${fmt(from93)} are the words of 1993; ${fmt(w.n - from93)} were written later.`}`));
      }
      if (u.t != null) kids.push(h("div", { class: "note" }, "The edits recorded so far for this unit do not yet rebuild today's official text, so the text shown for recent dates may be incomplete. Today's official text reads:", h("div", { class: "atext ru", style: "font-size:14.5px;margin-top:8px" }, u.t)));
      body.replaceChildren(...kids);
    }
    chipDays.forEach(d => chips.append(h("button", { class: "chip", type: "button", onclick: () => { day = d === START ? START : d; range.value = toIdx(day); dl.textContent = fmtDay(day); renderBody(); } }, d === START ? "1993" : shortDay(d))));
    const hist = h("div", { class: "hist" }, h("h4", {}, u.edits.length ? `History: ${u.edits.length} edit${u.edits.length > 1 ? "s" : ""}` : "History"));
    if (!u.edits.length) hist.append(h("p", { class: "muted", style: "font-size:14.5px" }, [1, 2, 9].includes(u.ch) ? "Never changed. Chapters 1, 2 and 9 can only be revised through a Constitutional Assembly (article 135), and none has ever met." : "Never changed since 1993."));
    u.edits.forEach((e, i) => {
      const l = L[e.law];
      hist.append(h("div", { class: "hi" },
        h("div", { class: "when" }, h("button", { type: "button", onclick: () => { day = e.day; range.value = toIdx(day); dl.textContent = fmtDay(day); renderBody(); }, title: "Show the text on this day" }, shortDay(e.day))),
        h("div", {},
          h("div", { class: "who" }, h("i", { class: "sw", style: `background:${l.color}` }), l.label),
          h("div", { class: "ttl ru" }, l.title),
          h("div", { class: "where" }, [e.sec, e.place].filter(Boolean).join(" · ")),
          h("div", { class: "diff ru", html: diffHtml(e, u.v[i]) }))));
    });
    main.replaceChildren(
      h("div", { class: "ex-title" }, h("h3", {}, unitTitle(u.id)), h("span", { class: "muted" }, u.ch === 0 ? "" : `${chName(u.ch)}: ${CH_EN[u.ch]}`, chRu(u.ch) ? h("span", { class: "ru" }, ` (${chRu(u.ch)})`) : null)),
      h("div", { class: "ex-date" }, dl, range),
      chips, body, hist);
    renderBody();
  }

  function select(id, d, scroll) {
    if (!byId[id]) return;
    cur = id;
    if (d != null) day = d;
    renderList(); render();
    showCur();
    history.replaceState(null, "", "#art-" + id);
    if (scroll) $("#explore").scrollIntoView({ behavior: "smooth", block: "start" });
  }
  function showCur() {
    const b = list.querySelector(".ex-u.on");
    if (b && (b.offsetTop < list.scrollTop || b.offsetTop + b.offsetHeight > list.scrollTop + list.clientHeight)) list.scrollTop = b.offsetTop - list.clientHeight / 3;
  }
  find.addEventListener("input", debounce(renderList, 100));
  function fromHash() {
    const m = location.hash.match(/^#art-([\w.]+?)(?:@(\d{8}))?$/);
    if (m && byId[m[1]]) { select(m[1], m[2] ? +m[2] : TODAY); $("#explore").scrollIntoView({ block: "start" }); return true; }
    return false;
  }
  window.addEventListener("hashchange", fromHash);
  renderList(); render(); showCur();
  return { open: (id, d) => select(id, d, true), fromHash };
})();

/* write */
(() => {
  const sel = $("#w-unit"), ta = $("#w-text");
  const units = U.filter(u => todayText(u) != null);
  let lastCh = -1, og = null;
  for (const u of units) {
    if (u.ch !== lastCh) { lastCh = u.ch; og = h("optgroup", { label: u.ch === 0 ? "Preamble" : `${chName(u.ch)}: ${CH_EN[u.ch]}` }); sel.append(og); }
    og.append(h("option", { value: u.id }, unitTitle(u.id)));
  }
  sel.value = byId["81"] ? "81" : units[0].id;
  const M = subjects(byId["65"] ? todayText(byId["65"]) : "").length;
  const N = Math.ceil(2 * M / 3);

  function procedure(u) {
    if ([0, 1, 2, 9, 10].includes(u.ch)) return [h("h4", {}, "Procedure"), h("div", { class: "big" }, "Article 135: the Federal Assembly cannot revise this."),
      h("p", {}, `It needs a Constitutional Assembly, and the law to convene one has never been adopted. ${u.ch === 0 ? "The preamble" : u.ch === 10 ? "Section Two" : `Chapter ${u.ch}`} has never been changed.`)];
    if (u.id === "65") return [h("h4", {}, "Procedure"), h("div", { class: "big" }, "Article 137."),
      h("p", {}, "The list of subjects changes by a federal constitutional law admitting or forming a subject (part 1), or, when a subject renames itself, by entering the new name (part 2). No Law on Amendment is needed, and every change to this article so far was made this way.")];
    return [h("h4", {}, "Procedure"), h("div", { class: "big" }, `Article 136: 300 of 450 deputies, three quarters of the Federation Council, then the legislatures of ${N} of ${M} subjects.`),
      h("p", {}, `This is the route all ${amendments.length} amendment laws took. ${M} is the number of subjects listed in article 65 today, and ${N} is two thirds of it, rounded up.`)];
  }

  function testsCard(u, txt) {
    const T = D.tests;
    if (!T || !T.length) return null;
    const textOf = id => id === u.id ? txt : byId[id] ? todayText(byId[id]) : null;
    const fell = T.filter(t => { const x = textOf(t.article); return !(x && x.includes(t.quote)); });
    const before = T.filter(t => { const x = byId[t.article] ? todayText(byId[t.article]) : null; return !(x && x.includes(t.quote)); });
    const mine = T.filter(t => t.article === u.id).length;
    const fellNow = fell.filter(t => !before.includes(t));
    return [h("h4", {}, "Tests"),
      h("div", { class: "big" }, fellNow.length ? `${fellNow.length} of ${T.length} tests would no longer hold.` : `All ${T.length - before.length} tests still hold.`),
      h("p", {}, `A test is a sentence the Constitution says today, checked by Lean. ${mine ? `${mine} of them quote this ${u.id.match(/^\d/) ? "article" : "unit"}.` : "None of them quote this unit."}`),
      fellNow.length ? h("ul", {}, fellNow.map(t => h("li", {}, h("div", { class: "t" }, t.name), h("div", {}, t.doc), h("div", { class: "q ru" }, `${unitTitle(t.article)}: «${t.quote}»`)))) : null].filter(Boolean);
  }

  function region(t, part) {
    if (!part) return [0, t.length];
    const ls = [];
    let p = 0;
    for (const l of t.split("\n")) { ls.push([p, p + l.length, l]); p += l.length + 1; }
    const lab = l => { const k = l.indexOf(". "); if (k <= 0) return null; const x = l.slice(0, k); return /^\d[\d.]*$/.test(x) ? x : null; };
    let s = -1;
    ls.forEach(([, , l], i) => { if (lab(l) === part) s = i; });
    if (s < 0) return null;
    let j = ls.length;
    for (let k = s + 1; k < ls.length; k++) if (lab(ls[k][2]) != null) { j = k; break; }
    return [ls[s][0], ls[j - 1][1]];
  }
  function partsOf(t) {
    const out = [];
    let p = 0;
    for (const l of t.split("\n")) { const k = l.indexOf(". "), x = k > 0 ? l.slice(0, k) : ""; if (/^\d[\d.]*$/.test(x)) out.push(x); p += l.length + 1; }
    return out.map(x => [x, region(t, x)]);
  }
  function occ(t, q, lo, hi) { const o = []; if (!q) return o; for (let i = t.indexOf(q, lo); i >= 0 && i + q.length <= hi; i = t.indexOf(q, i + 1)) o.push(i); return o; }
  function run(t, step) {
    const [kind, part, x, y] = step;
    if (kind === "append") return t + "\n" + y;
    if (kind === "repeal_part") { const r = region(t, part); if (!r) return null; let [lo, hi] = r; if (hi < t.length) hi++; else if (lo > 0) lo--; return t.slice(0, lo) + t.slice(hi); }
    const r = region(t, part);
    if (!r) return null;
    const o = occ(t, x, r[0], r[1]);
    if (o.length !== 1) return null;
    let i = o[0], ox = x;
    if (kind === "replace") return t.slice(0, i) + y + t.slice(i + x.length);
    if (kind === "after") return t.slice(0, i + x.length) + " " + y + t.slice(i + x.length);
    if (t[i + ox.length] === " ") ox += " "; else if (i > 0 && t[i - 1] === " ") { i--; ox = " " + ox; }
    return t.slice(0, i) + t.slice(i + ox.length);
  }
  function say(id, [kind, part, x, y]) {
    const p = part ? ` часть ${lstr(part)}` : "";
    if (kind === "replace") return `в ${id}${p} слова ${lstr(x)} заменить словами ${lstr(y)}`;
    if (kind === "strike") return `в ${id}${p} слова ${lstr(x)} исключить`;
    if (kind === "after") return `в ${id}${p} после слов ${lstr(x)} дополнить словами ${lstr(y)}`;
    if (kind === "append") return `${id} дополнить ${lstr(y)}`;
    if (kind === "repeal_part") return `в ${id} часть ${lstr(part)} признать утратившей силу`;
  }
  const wordsOf = t => { const o = [], re = /\S+/g; let m; while ((m = re.exec(t))) o.push([m.index, m.index + m[0].length, m[0]]); return o; };

  function bill(id, oldT, newT) {
    if (oldT === newT) return null;
    if (!newT.trim()) return { steps: [`${id} признать утратившей силу`], kinds: ["repeal"] };
    const whole = { steps: [`${id} изложить ${lstr(newT)}`], kinds: ["restate"], whole: true };
    const A = wordsOf(oldT), B = wordsOf(newT);
    const segs = lcs(A.map(w => w[2]), B.map(w => w[2]));
    const ch = segs.filter(s => s.t !== "=");
    const changed = ch.reduce((s, c) => s + Math.max(c.a1 - c.a0, c.b1 - c.b0), 0);
    if (!ch.length || ch.length > 8 || changed > 0.5 * Math.max(A.length, 1) || !A.length) return whole;
    let cur = oldT, pa = 0, pb = 0;
    const steps = [], kinds = [];
    for (let n = 0; n < ch.length; n++) {
      const c = ch[n], next = ch[n + 1];
      const expect = newT.slice(0, c.b1 < B.length ? B[c.b1][0] : newT.length) + oldT.slice(c.a1 < A.length ? A[c.a1][0] : oldT.length);
      const C = wordsOf(cur), off = pb - pa, i0 = c.a0 + off, i1 = c.a1 + off;
      const maxR = (next ? next.a0 : A.length) - c.a1, maxK = i0;
      const cands = [];
      if (c.b0 === c.b1) {
        for (const [part, [lo, hi]] of partsOf(cur)) if (C[i0] && C[i1 - 1] && lo === C[i0][0] && hi === C[i1 - 1][1]) cands.push(["repeal_part", part]);
      }
      if (c.a1 === A.length && c.b1 > c.b0 && /\n/.test(newT.slice(c.b0 ? B[c.b0 - 1][1] : 0, B[c.b0][0]))) cands.push(["append", "", "", newT.slice(B[c.b0][0], B[c.b1 - 1][1])]);
      const pairs = new Map();
      for (const [k, r] of [[0, 0], [1, 0], [0, 1], [1, 1], [2, 0], [0, 2], [2, 1], [1, 2], [2, 2], [3, 0], [0, 3], [3, 3], [4, 0], [0, 4], [4, 4], [6, 6], [9, 9]]) {
        const kk = Math.min(k, maxK), rr = Math.min(r, maxR);
        pairs.set(kk + "," + rr, [kk, rr]);
      }
      for (const [k, r] of pairs.values()) {
        if (c.a0 === c.a1 && c.b0 === c.b1) continue;
        const hasA = i1 > i0, hasB = c.b1 > c.b0;
        if (!hasA && k + r === 0) continue;
        const xs = k ? C[i0 - k][0] : hasA ? C[i0][0] : C[i1][0];
        const xe = r ? C[i1 + r - 1][1] : hasA ? C[i1 - 1][1] : C[i0 - 1][1];
        const ys = k ? B[c.b0 - k][0] : hasB ? B[c.b0][0] : r ? B[c.b1][0] : null;
        const ye = r ? B[c.b1 + r - 1][1] : hasB ? B[c.b1 - 1][1] : k ? B[c.b0 - 1][1] : null;
        const x = cur.slice(xs, xe), y = ys == null ? "" : newT.slice(ys, ye);
        let parts = partsOf(cur).filter(([, [lo, hi]]) => lo <= xs && xe <= hi).map(p => p[0]);
        parts = [...parts, ""];
        for (const part of parts) {
          if (!y) cands.push(["strike", part, x]);
          else if (!hasA && k && !r && y.startsWith(x + " ")) cands.push(["after", part, x, y.slice(x.length + 1)]);
          else cands.push(["replace", part, x, y]);
        }
      }
      const ok = cands.find(s => run(cur, s) === expect);
      if (!ok) return whole;
      steps.push(say(id, ok)); kinds.push(ok[0]);
      cur = expect; pa = c.a1; pb = c.b1;
    }
    return cur === newT ? { steps, kinds } : whole;
  }

  const KINDS = { replace: "replace words", strike: "strike words", after: "add words", append: "add a part", repeal_part: "repeal a part", restate: "restate the whole text", repeal: "repeal the article" };
  function leanCard(u, txt) {
    const b = bill(leanId(u.id), todayText(u), txt);
    const y = Math.floor(TODAY / 10000) + 1;
    if (!b) return [h("h4", {}, "In Lean"), h("p", {}, "Change the text on the left and your amendment appears here, written in the project's amendment language.")];
    const code = `import Zakon.Charter\nnamespace Zakon\n\nпоправка MyChange "Моя поправка" от ${y}0101\n` + b.steps.map((s, i) => `  пункт "${i + 1}" ${s}`).join("\n") + `\n\n#test MyChange\n\nend Zakon\n`;
    const pre = h("pre", { class: "code wrap-code" }, code);
    const btn = h("button", { class: "btn tiny", type: "button", onclick: () => { navigator.clipboard && navigator.clipboard.writeText(code).then(() => { btn.textContent = "Copied"; setTimeout(() => (btn.textContent = "Copy"), 1400); }, () => {}); } }, "Copy");
    const counts = {};
    b.kinds.forEach(k => (counts[k] = (counts[k] || 0) + 1));
    return [h("h4", {}, "In Lean"), btn,
      h("p", { style: "margin:0 0 12px" }, `${b.steps.length} instruction${b.steps.length > 1 ? "s" : ""}: `, Object.entries(counts).map(([k, n], i) => [i ? ", " : "", `${n > 1 ? n + " × " : ""}${KINDS[k]}`]), ". ",
        b.whole ? "The change is large, so the whole text is restated. " : "Each instruction quotes words that occur exactly once where it looks, as Lean requires. ",
        "Lean checks it the same way it checks the real amendments; #test reruns every test against your version."),
      pre];
  }

  function update() {
    const u = byId[sel.value], txt = ta.value.replace(/\r/g, "");
    const old = todayText(u);
    const A = (old.match(WORD) || []).length, B = (txt.match(WORD) || []).length;
    $("#w-stat").textContent = old === txt ? `${fmt(A)} words, unchanged` : `${fmt(B)} words (${B - A >= 0 ? "+" : ""}${B - A})`;
    $("#w-proc").replaceChildren(...procedure(u));
    const tc = testsCard(u, txt);
    if (tc) $("#w-tests").replaceChildren(...tc); else $("#w-tests").remove();
    $("#w-lean").replaceChildren(...leanCard(u, txt));
  }
  const reset = () => { ta.value = todayText(byId[sel.value]); update(); };
  sel.addEventListener("change", reset);
  $("#w-reset").addEventListener("click", reset);
  ta.addEventListener("input", debounce(update, 150));
  reset();
})();

/* proofs */
function md(t) { return esc(t).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>").replace(/`([^`]+)`/g, "<code class=\"m\">$1</code>"); }
(() => {
  const T = D.theorems;
  if (!T || !T.length) { $("#proofs").remove(); document.querySelector('.nav a[href="#proofs"]').remove(); return; }
  const files = new Map();
  for (const t of T) { if (!files.has(t.file)) files.set(t.file, []); files.get(t.file).push(t); }
  const find = $("#pf-find");
  function render() {
    const q = find.value.trim().toLowerCase();
    let n = 0;
    const kids = [];
    for (const [f, ts] of files) {
      const hit = ts.filter(t => !q || (t.name + " " + (t.doc || "") + " " + f).toLowerCase().includes(q));
      if (!hit.length) continue;
      n += hit.length;
      kids.push(h("div", { class: "pf-file", id: anchor("file", f) }, h("h4", {}, D.source ? h("a", { href: `${D.source}/blob/main/${f}` }, f) : f, h("span", { class: "muted small" }, hit.length)),
        hit.map(t => h("div", { class: "pf-row", id: anchor("thm", t.file, t.name) }, h("div", {}, h("code", {}, t.name), t.kind && t.kind !== "theorem" ? h("span", { class: "pill" }, t.kind) : null),
          h("div", {}, t.doc ? h("span", { html: md(t.doc) }) : null, t.says ? h("div", { class: "says ru" }, t.says) : null, !t.doc && !t.says ? h("span", { class: "faint" }, "no description") : null)))));
    }
    $("#pf-count").textContent = q ? `${n} of ${T.length}` : `${T.length} theorems, tests and citations in ${files.size} files · ${D.lean.sorry} sorry`;
    $("#pf-list").replaceChildren(...(kids.length ? kids : [h("p", { class: "muted", style: "margin-top:16px" }, "No theorem matches.")]));
  }
  find.addEventListener("input", () => render());
  render();
})();

/* limits and footer */
(() => {
  const F = D.findings || [];
  const cards = ["limits", "sources"].map(id => F.find(f => f.id === id)).filter(Boolean);
  if (!cards.length) $("#limits").remove();
  else $("#limits").replaceChildren(h("h2", { class: "sec-title" }, "Limits and sources"),
    h("div", { class: "cols" }, cards.map(f => h("div", {}, h("h3", {}, f.title), f.lede ? h("p", {}, f.lede) : null, asList(f.body).map(p => h("p", {}, p))))));
  $("#foot").replaceChildren(h("span", {}, "Zakonlean. After ", h("a", { href: "https://leanvidhan.kuber.studio" }, "Leanvidhan"), ", which did this for India. Not an official text and not legal advice."),
    h("span", {}, `Data built ${fmtDay(D.built)}`, D.source ? [" · ", h("a", { href: D.source }, "Source on GitHub")] : null));
})();

(() => {
  const m = (D.source || "").match(/github\.com\/([^/]+\/[^/#?]+)/), star = $("#star");
  if (!m) { star.remove(); return; }
  star.href = D.source;
  fetch("https://api.github.com/repos/" + m[1]).then(r => (r.ok ? r.json() : null)).then(j => {
    if (j && j.stargazers_count != null) { const b = $("#stars"); b.textContent = fmt(j.stargazers_count); b.hidden = false; }
  }).catch(() => {});
})();
$("#theme").addEventListener("click", () => {
  const t = document.documentElement.dataset.theme === "light" ? "dark" : "light";
  document.documentElement.dataset.theme = t;
  try { localStorage.setItem("theme", t); } catch (e) {}
  PAL = PALV.map(css);
  hero.redraw();
});
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => hero.redraw());

hero.layout();
renderFigs();
window.addEventListener("resize", debounce(renderFigs, 150));
if (problems.length) console.warn(problems);
explore.fromHash();
})();
