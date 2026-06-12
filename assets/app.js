/* ============================================================
   GNN Explorer — shared UI: i18n, nav, graph renderer, charts, quiz
   ============================================================ */
'use strict';

/* ---------------- chapters ---------------- */
const CHAPTERS = [
  { id: '00', file: 'index.html',            t: { en: 'Overview',          de: 'Übersicht' } },
  { id: '01', file: '01-graphs.html',        t: { en: 'Graphs & Data',     de: 'Graphen & Daten' } },
  { id: '02', file: '02-message-passing.html', t: { en: 'Message Passing', de: 'Message Passing' } },
  { id: '03', file: '03-forward-pass.html',  t: { en: 'Forward Pass',      de: 'Forward Pass' } },
  { id: '04', file: '04-pytorch.html',       t: { en: 'PyTorch Geometric', de: 'PyTorch Geometric' } },
  { id: '05', file: '05-training.html',      t: { en: 'Training',          de: 'Training' } },
  { id: '06', file: '06-link-prediction.html', t: { en: 'Link Prediction', de: 'Link Prediction' } },
  { id: '07', file: '07-playground.html',    t: { en: 'Playground',        de: 'Spielwiese' } },
  { id: 'TR', file: 'transformer.html',      t: { en: 'Transformer', de: 'Transformer' }, bonus: true }
];

/* ---------------- i18n ---------------- */
const I18N_COMMON = {
  'ui.lang.note': { en: '', de: '' },
  'ui.play': { en: 'Run', de: 'Start' },
  'ui.pause': { en: 'Pause', de: 'Pause' },
  'ui.step': { en: 'Step', de: 'Schritt' },
  'ui.reset': { en: 'Reset', de: 'Zurücksetzen' },
  'ui.next': { en: 'Next', de: 'Weiter' },
  'ui.back': { en: 'Back', de: 'Zurück' },
  'ui.epoch': { en: 'Epoch', de: 'Epoche' },
  'ui.trainloss': { en: 'Train loss', de: 'Train-Loss' },
  'ui.testloss': { en: 'Test loss', de: 'Test-Loss' },
  'ui.trainacc': { en: 'Train acc', de: 'Train-Acc' },
  'ui.testacc': { en: 'Test acc', de: 'Test-Acc' },
  'ui.traingraph': { en: 'Training graph', de: 'Trainingsgraph' },
  'ui.testgraph': { en: 'Test graph', de: 'Testgraph' },
  'ui.feature': { en: 'Feature', de: 'Feature' },
  'ui.class0': { en: 'Class 0', de: 'Klasse 0' },
  'ui.class1': { en: 'Class 1', de: 'Klasse 1' },
  'ui.node': { en: 'Node', de: 'Knoten' },
  'ui.quiz': { en: 'Self-check', de: 'Selbsttest' },
  'ui.quiz.reset': { en: 'Reset quiz', de: 'Quiz zurücksetzen' },
  'ui.quiz.score': { en: 'correct', de: 'richtig' },
  'ui.prev.ch': { en: 'Previous chapter', de: 'Voriges Kapitel' },
  'ui.next.ch': { en: 'Next chapter', de: 'Nächstes Kapitel' },
  'ui.source.pdf': { en: 'Based on exercise sheet 9 “GNNs”, Semantic AI (Dr. Bernd Neumayr), JKU Linz', de: 'Basierend auf Übungszettel 9 „GNNs“, Semantic AI (Dr. Bernd Neumayr), JKU Linz' },
  'ui.builtfor': { en: 'Built for learning by playing — every number is computed live in your browser.', de: 'Zum Lernen durch Ausprobieren — jede Zahl wird live im Browser berechnet.' },
  'ui.aufgabe': { en: 'Exercise', de: 'Aufgabe' },
  'ui.aufgaben': { en: 'Exercises', de: 'Aufgaben' },
  'ui.bonus': { en: 'Bonus', de: 'Bonus' },
  'ui.interactive': { en: 'Interactive', de: 'Interaktiv' },
  'ui.hover.hint': { en: 'Hover & click the elements — everything is connected.', de: 'Elemente anklicken & überfahren — alles ist verknüpft.' }
};

const I18n = (() => {
  let lang = 'en';
  try {
    const stored = localStorage.getItem('gnnxlang');
    if (stored === 'en' || stored === 'de') lang = stored;
    else if ((navigator.language || '').toLowerCase().startsWith('de')) lang = 'de';
  } catch (e) { lang = 'en'; }
  const dicts = [I18N_COMMON];
  function reg(d) { if (d) dicts.push(d); }
  function t(key) {
    for (let i = dicts.length - 1; i >= 0; i--) {
      const e = dicts[i][key];
      if (e) return e[lang] !== undefined ? e[lang] : e.en;
    }
    return key;
  }
  function apply(root) {
    (root || document).querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t(el.getAttribute('data-i18n')); });
    (root || document).querySelectorAll('[data-i18n-html]').forEach(el => { el.innerHTML = t(el.getAttribute('data-i18n-html')); });
  }
  function set(l) {
    lang = l;
    try { localStorage.setItem('gnnxlang', l); } catch (e) { /* no-op */ }
    document.documentElement.lang = l;
    apply();
    document.querySelectorAll('.langtoggle button').forEach(b => b.classList.toggle('on', b.dataset.lang === l));
    window.dispatchEvent(new CustomEvent('langchange', { detail: { lang: l } }));
  }
  return { get lang() { return lang; }, t, set, apply, reg };
})();

/* ---------------- tiny DOM helper ---------------- */
function el(tag, attrs, ...kids) {
  const ns = tag === 'svg' || ['g', 'circle', 'line', 'path', 'text', 'rect', 'polyline', 'polygon', 'defs', 'marker', 'tspan'].includes(tag);
  const e = ns ? document.createElementNS('http://www.w3.org/2000/svg', tag) : document.createElement(tag);
  if (attrs) for (const k in attrs) {
    if (k === 'class') e.setAttribute('class', attrs[k]);
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), attrs[k]);
    else if (attrs[k] !== null && attrs[k] !== undefined) e.setAttribute(k, attrs[k]);
  }
  kids.flat().forEach(k => { if (k === null || k === undefined) return; e.append(k.nodeType ? k : document.createTextNode(k)); });
  return e;
}

/* ---------------- header / footer ---------------- */
const Nav = (() => {
  function init(activeId, pageDict) {
    if (pageDict) I18n.reg(pageDict);
    const header = el('header', { class: 'site' },
      el('div', { class: 'site-inner' },
        el('a', { class: 'brand', href: 'index.html' },
          el('span', { class: 'sq' }), 'GNN', el('small', null, 'EXPLORER')),
        (() => {
          const nav = el('nav', { class: 'chapters' });
          CHAPTERS.forEach(c => {
            const a = el('a', { href: c.file, class: (c.id === activeId ? 'active ' : '') + (c.bonus ? 'bonus' : '') },
              el('i', null, c.bonus ? '★' : c.id), el('span', { 'data-chnav': c.id }, c.t[I18n.lang]));
            nav.append(a);
          });
          return nav;
        })(),
        (() => {
          const tg = el('div', { class: 'langtoggle' });
          ['en', 'de'].forEach(l => {
            const b = el('button', { 'data-lang': l, onclick: () => I18n.set(l) }, l.toUpperCase());
            if (l === I18n.lang) b.classList.add('on');
            tg.append(b);
          });
          return tg;
        })()
      ));
    document.body.prepend(header);

    // footer prev/next
    const idx = CHAPTERS.findIndex(c => c.id === activeId);
    const prev = idx > 0 ? CHAPTERS[idx - 1] : null;
    const next = idx >= 0 && idx < CHAPTERS.length - 1 ? CHAPTERS[idx + 1] : null;
    const foot = el('footer', { class: 'site' },
      el('div', { class: 'foot-nav' },
        prev ? el('a', { href: prev.file },
          el('span', { class: 'lbl' }, el('span', { 'data-i18n': 'ui.prev.ch' }, '')), el('span', { class: 'ttl' }, '← ', el('span', { 'data-chnav': prev.id }, prev.t[I18n.lang]))) : el('span'),
        next ? el('a', { class: 'next', href: next.file },
          el('span', { class: 'lbl' }, el('span', { 'data-i18n': 'ui.next.ch' }, '')), el('span', { class: 'ttl' }, el('span', { 'data-chnav': next.id }, next.t[I18n.lang]), ' →')) : el('span')
      ),
      el('div', { class: 'foot-meta' },
        el('div', { class: 'foot-meta-inner' },
          el('span', { 'data-i18n': 'ui.source.pdf' }),
          el('span', { 'data-i18n': 'ui.builtfor' }),
          el('a', { href: 'https://visual-intelligence-umn.github.io/GNN-101/', target: '_blank', rel: 'noopener' }, 'GNN-101 ↗')
        ))
    );
    document.body.append(foot);

    window.addEventListener('langchange', () => {
      document.querySelectorAll('[data-chnav]').forEach(s => {
        const c = CHAPTERS.find(c => c.id === s.getAttribute('data-chnav'));
        if (c) s.textContent = c.t[I18n.lang];
      });
    });
    I18n.apply();
    document.documentElement.lang = I18n.lang;
  }
  return { init };
})();

/* ---------------- node colour scales ---------------- */
const Scale = {
  feature(v) { // 0..1 -> light to ink
    const t = Math.max(0, Math.min(1, v));
    const c0 = [242, 242, 236], c1 = [24, 24, 26];
    const c = c0.map((a, i) => Math.round(a + (c1[i] - a) * t));
    return `rgb(${c[0]},${c[1]},${c[2]})`;
  },
  featureText(v) { return v > 0.55 ? '#fff' : '#0B0B0C'; },
  cls(c) { return c === 1 ? '#E63312' : '#1F5EDC'; },
  clsSoft(c) { return c === 1 ? '#FCE9E4' : '#E8EEFB'; },
  signed(v, max) { // -max..max -> blue · white · red
    const t = Math.max(-1, Math.min(1, v / (max || 1)));
    if (t >= 0) return `rgb(255,${Math.round(250 - t * 175)},${Math.round(245 - t * 215)})`;
    return `rgb(${Math.round(245 + t * 195)},${Math.round(250 + t * 140)},255)`;
  }
};

/* ---------------- graph view (SVG) ---------------- */
function GraphView(svgEl, graph, opts) {
  const o = Object.assign({
    w: 440, h: 300, r: 16,
    directed: false, clickable: false, draggable: false,
    nodeFill: i => Scale.feature(graph.x[i]),
    nodeText: i => String(i),
    nodeTextColor: i => Scale.featureText(graph.x[i]),
    nodeRing: () => null,        // colour or null
    nodeSub: () => null,         // small label under node
    onNodeClick: null, onEdgeClick: null, onBgClick: null,
    edgeLabel: null
  }, opts || {});
  svgEl.setAttribute('viewBox', `0 0 ${o.w} ${o.h}`);
  svgEl.innerHTML = '';

  const state = { selNodes: new Set(), dimNodes: new Set(), hlEdges: new Set(), dimEdges: new Set(), pulses: [] };
  const edgeLayer = el('g'), pulseLayer = el('g'), nodeLayer = el('g');
  svgEl.append(edgeLayer, pulseLayer, nodeLayer);
  if (o.onBgClick) svgEl.addEventListener('click', ev => { if (ev.target === svgEl) { const p = pt(ev); o.onBgClick(p.x, p.y); } });

  function pt(ev) {
    const r = svgEl.getBoundingClientRect();
    return { x: (ev.clientX - r.left) / r.width * o.w, y: (ev.clientY - r.top) / r.height * o.h };
  }
  const ekey = (a, b) => a < b ? a + '-' + b : b + '-' + a;

  function render() {
    edgeLayer.innerHTML = ''; nodeLayer.innerHTML = '';
    graph.edges.forEach(([a, b], ei) => {
      const [x1, y1] = graph.pos[a], [x2, y2] = graph.pos[b];
      const k = ekey(a, b);
      const cls = 'gv-edge' + (state.hlEdges.has(k) ? ' hl' : '') + (state.dimEdges.has(k) ? ' dim' : '');
      if (o.directed) {
        // two slightly offset arrows
        const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy), ox = -dy / L * 4.5, oy = dx / L * 4.5;
        const t0 = o.r / L, t1 = 1 - (o.r + 7) / L;
        [[1, 1], [-1, -1]].forEach(([sgn], dir) => {
          const sx = dir === 0 ? x1 : x2, sy = dir === 0 ? y1 : y2;
          const txx = dir === 0 ? x2 : x1, tyy = dir === 0 ? y2 : y1;
          const ddx = txx - sx, ddy = tyy - sy;
          const oxx = dir === 0 ? ox : -ox, oyy = dir === 0 ? oy : -oy;
          const ax = sx + ddx * t0 + oxx, ay = sy + ddy * t0 + oyy;
          const bx = sx + ddx * t1 + oxx, by = sy + ddy * t1 + oyy;
          const ln = el('line', { x1: ax, y1: ay, x2: bx, y2: by, class: cls });
          edgeLayer.append(ln);
          const ang = Math.atan2(by - ay, bx - ax);
          const A = 6;
          edgeLayer.append(el('polygon', {
            class: 'gv-arrow',
            points: `${bx},${by} ${bx - A * Math.cos(ang - 0.42)},${by - A * Math.sin(ang - 0.42)} ${bx - A * Math.cos(ang + 0.42)},${by - A * Math.sin(ang + 0.42)}`
          }));
        });
      } else {
        const ln = el('line', { x1, y1, x2: x2, y2: y2, class: cls });
        if (o.onEdgeClick) { ln.style.cursor = 'pointer'; ln.style.strokeWidth = '10'; ln.style.stroke = 'transparent';
          const visible = el('line', { x1, y1, x2, y2, class: cls });
          edgeLayer.append(visible);
          ln.addEventListener('click', () => o.onEdgeClick([a, b], ei));
        }
        edgeLayer.append(ln);
      }
    });
    graph.x.forEach((_, i) => {
      const [x, y] = graph.pos[i];
      const ring = o.nodeRing(i);
      const g = el('g', { class: 'gv-node' + ((o.clickable || o.draggable) ? ' clickable' : '') + (state.selNodes.has(i) ? ' sel' : '') + (state.dimNodes.has(i) ? ' dim' : '') });
      if (ring) g.append(el('circle', { cx: x, cy: y, r: o.r + 4, fill: 'none', stroke: ring, 'stroke-width': 2.5 }));
      const c = el('circle', { cx: x, cy: y, r: o.r, fill: o.nodeFill(i) });
      g.append(c, el('text', { x, y, fill: o.nodeTextColor(i) }, o.nodeText(i)));
      const sub = o.nodeSub(i);
      if (sub !== null && sub !== undefined) g.append(el('text', { x, y: y + o.r + 11, class: 'sub' }, sub));
      if (o.onNodeClick) g.addEventListener('click', ev => { ev.stopPropagation(); o.onNodeClick(i); });
      if (o.draggable) attachDrag(g, i);
      nodeLayer.append(g);
    });
  }

  function attachDrag(g, i) {
    let dragging = false, moved = false;
    g.addEventListener('pointerdown', ev => { dragging = true; moved = false; g.setPointerCapture(ev.pointerId); ev.preventDefault(); });
    g.addEventListener('pointermove', ev => {
      if (!dragging) return;
      const p = pt(ev); moved = true;
      graph.pos[i] = [Math.max(14, Math.min(o.w - 14, p.x)), Math.max(14, Math.min(o.h - 14, p.y))];
      render();
    });
    g.addEventListener('pointerup', ev => {
      dragging = false;
      if (!moved && o.onNodeClick) { ev.stopPropagation(); o.onNodeClick(i); }
    });
  }

  function pulse(a, b, color, dur) {
    const [x1, y1] = graph.pos[a], [x2, y2] = graph.pos[b];
    const c = el('circle', { r: 5, fill: color || '#E63312', cx: x1, cy: y1 });
    pulseLayer.append(c);
    const t0 = performance.now();
    (function anim(t) {
      const k = Math.min(1, (t - t0) / (dur || 700));
      c.setAttribute('cx', x1 + (x2 - x1) * k);
      c.setAttribute('cy', y1 + (y2 - y1) * k);
      c.setAttribute('opacity', 1 - 0.25 * k);
      if (k < 1) requestAnimationFrame(anim); else c.remove();
    })(t0);
  }

  render();
  return {
    render, pulse, svg: svgEl, opts: o, graph,
    set(stateUpd) { Object.assign(state, stateUpd); render(); },
    select(nodes) { state.selNodes = new Set(nodes); render(); },
    dim(nodes, edges) { state.dimNodes = new Set(nodes || []); state.dimEdges = new Set(edges || []); render(); },
    highlightEdges(keys) { state.hlEdges = new Set(keys); render(); },
    clear() { state.selNodes.clear(); state.dimNodes.clear(); state.hlEdges.clear(); state.dimEdges.clear(); render(); },
    ekey
  };
}

/* ---------------- line chart ---------------- */
function LineChart(svgEl, o) {
  o = Object.assign({ w: 520, h: 240, pad: { l: 46, r: 12, t: 12, b: 28 }, log: false, ymin: null, ymax: null, xlabel: '', series: [] }, o || {});
  svgEl.setAttribute('viewBox', `0 0 ${o.w} ${o.h}`);
  function draw(seriesList, xmax) {
    svgEl.innerHTML = '';
    const { l, r, t, b } = o.pad, W = o.w - l - r, H = o.h - t - b;
    let ys = seriesList.flatMap(s => s.data).filter(v => isFinite(v) && (!o.log || v > 0));
    if (!ys.length) ys = [0, 1];
    let ymin = o.ymin !== null ? o.ymin : Math.min(...ys), ymax = o.ymax !== null ? o.ymax : Math.max(...ys);
    if (o.log) { ymin = Math.max(1e-4, ymin); if (ymax <= ymin) ymax = ymin * 10; }
    else { if (ymax === ymin) ymax = ymin + 1; const m = (ymax - ymin) * 0.06; ymin -= m; ymax += m; if (!o.allowNeg) ymin = Math.min(ymin, 0); }
    const X = i => l + (xmax <= 1 ? 0 : i / xmax * W);
    const Y = v => {
      if (o.log) { const k = (Math.log10(v) - Math.log10(ymin)) / (Math.log10(ymax) - Math.log10(ymin)); return t + H - k * H; }
      return t + H - (v - ymin) / (ymax - ymin) * H;
    };
    // frame + gridlines
    svgEl.append(el('rect', { x: l, y: t, width: W, height: H, fill: 'none', stroke: '#0B0B0C', 'stroke-width': 1 }));
    const ticks = o.log ? logTicks(ymin, ymax) : linTicks(ymin, ymax, 4);
    ticks.forEach(v => {
      const y = Y(v);
      if (y < t - 1 || y > t + H + 1) return;
      svgEl.append(el('line', { x1: l, y1: y, x2: l + W, y2: y, stroke: '#D9D9D2', 'stroke-width': 1 }));
      svgEl.append(el('text', { x: l - 6, y: y + 3, 'text-anchor': 'end', 'font-size': 9.5, 'font-family': 'IBM Plex Mono,monospace', fill: '#5B5B57' }, fmtTick(v)));
    });
    for (let gx = 0; gx <= 4; gx++) {
      const xv = Math.round(xmax * gx / 4), x = X(xv);
      svgEl.append(el('text', { x, y: t + H + 16, 'text-anchor': 'middle', 'font-size': 9.5, 'font-family': 'IBM Plex Mono,monospace', fill: '#5B5B57' }, xv));
    }
    if (o.xlabel) svgEl.append(el('text', { x: l + W, y: o.h - 4, 'text-anchor': 'end', 'font-size': 9.5, 'font-family': 'IBM Plex Mono,monospace', fill: '#8A8A85' }, o.xlabel));
    seriesList.forEach(s => {
      const ptsArr = s.data.map((v, i) => (isFinite(v) && (!o.log || v > 0)) ? `${X(i)},${Y(Math.max(v, o.log ? 1e-4 : -Infinity))}` : null).filter(Boolean);
      if (ptsArr.length > 1) svgEl.append(el('polyline', { points: ptsArr.join(' '), fill: 'none', stroke: s.color, 'stroke-width': 1.8 }));
    });
    if (o.cursor !== undefined && o.cursor !== null) {
      const x = X(o.cursor);
      svgEl.append(el('line', { x1: x, y1: t, x2: x, y2: t + H, stroke: '#0B0B0C', 'stroke-width': 1, 'stroke-dasharray': '3 3' }));
    }
  }
  function linTicks(a, b, n) { const out = []; for (let i = 0; i <= n; i++) out.push(a + (b - a) * i / n); return out; }
  function logTicks(a, b) {
    const out = []; let e = Math.floor(Math.log10(a));
    while (Math.pow(10, e) <= b * 1.001) { if (Math.pow(10, e) >= a * 0.999) out.push(Math.pow(10, e)); e++; }
    return out.length ? out : [a, b];
  }
  function fmtTick(v) {
    if (o.log) { const e = Math.round(Math.log10(v)); return e <= -1 ? '1e' + e : String(Math.round(v)); }
    return Math.abs(v) >= 100 ? v.toFixed(0) : Math.abs(v) >= 1 ? v.toFixed(1) : v.toFixed(2);
  }
  return { draw, set(opts) { Object.assign(o, opts); } };
}

/* ---------------- scatter (embedding space) ---------------- */
function ScatterPlot(svgEl, o) {
  o = Object.assign({ w: 360, h: 320, pad: 34, fixed: null /* {xmin,xmax,ymin,ymax} */ }, o || {});
  svgEl.setAttribute('viewBox', `0 0 ${o.w} ${o.h}`);
  function draw(points, boundary) {
    // points: {x,y,label,color,shape:'c'|'d',ring}
    svgEl.innerHTML = '';
    const P = o.pad, W = o.w - 2 * P, H = o.h - 2 * P;
    let xmin = -1.15, xmax = 1.15, ymin = -1.15, ymax = 1.15;
    if (o.fixed) ({ xmin, xmax, ymin, ymax } = o.fixed);
    else if (o.auto) {
      const xs = points.map(p => p.x), ys = points.map(p => p.y);
      xmin = Math.min(...xs, -1); xmax = Math.max(...xs, 1); ymin = Math.min(...ys, -1); ymax = Math.max(...ys, 1);
      const mx = (xmax - xmin) * 0.12 + 1e-9, my = (ymax - ymin) * 0.12 + 1e-9;
      xmin -= mx; xmax += mx; ymin -= my; ymax += my;
    }
    const X = v => P + (v - xmin) / (xmax - xmin) * W;
    const Y = v => P + H - (v - ymin) / (ymax - ymin) * H;
    // region shading by classifier (boundary = {w0,w1,b} for logit0-logit1 = w0*x+w1*y+b)
    if (boundary) {
      const step = 14;
      for (let gx = 0; gx < W; gx += step) for (let gy = 0; gy < H; gy += step) {
        const vx = xmin + (gx + step / 2) / W * (xmax - xmin);
        const vy = ymin + (H - gy - step / 2) / H * (ymax - ymin);
        const d = boundary.w0 * vx + boundary.w1 * vy + boundary.b;
        svgEl.append(el('rect', { x: P + gx, y: P + gy, width: step, height: step, fill: d > 0 ? '#E8EEFB' : '#FCE9E4', opacity: 0.55 }));
      }
    }
    svgEl.append(el('rect', { x: P, y: P, width: W, height: H, fill: 'none', stroke: '#0B0B0C' }));
    // axes through 0
    if (xmin < 0 && xmax > 0) svgEl.append(el('line', { x1: X(0), y1: P, x2: X(0), y2: P + H, stroke: '#D9D9D2' }));
    if (ymin < 0 && ymax > 0) svgEl.append(el('line', { x1: P, y1: Y(0), x2: P + W, y2: Y(0), stroke: '#D9D9D2' }));
    [['h₂[0] →', P + W, Y(0) - 6, 'end'], ['h₂[1] ↑', X(0) + 6, P + 12, 'start']].forEach(([txt, x, y, anc]) => {
      if (o.axisLabels === false) return;
      svgEl.append(el('text', { x, y, 'text-anchor': anc, 'font-size': 9.5, 'font-family': 'IBM Plex Mono,monospace', fill: '#8A8A85' }, txt));
    });
    if (boundary) {
      // draw the line w0*x + w1*y + b = 0 clipped to box
      const pts = [];
      const tryPt = (vx, vy) => { if (vx >= xmin - 1e-9 && vx <= xmax + 1e-9 && vy >= ymin - 1e-9 && vy <= ymax + 1e-9) pts.push([vx, vy]); };
      if (Math.abs(boundary.w1) > 1e-9) { tryPt(xmin, (-boundary.b - boundary.w0 * xmin) / boundary.w1); tryPt(xmax, (-boundary.b - boundary.w0 * xmax) / boundary.w1); }
      if (Math.abs(boundary.w0) > 1e-9) { tryPt((-boundary.b - boundary.w1 * ymin) / boundary.w0, ymin); tryPt((-boundary.b - boundary.w1 * ymax) / boundary.w0, ymax); }
      if (pts.length >= 2) svgEl.append(el('line', { x1: X(pts[0][0]), y1: Y(pts[0][1]), x2: X(pts[1][0]), y2: Y(pts[1][1]), stroke: '#0B0B0C', 'stroke-width': 1.6, 'stroke-dasharray': '5 4' }));
    }
    points.forEach(p => {
      const x = X(p.x), y = Y(p.y);
      if (p.shape === 'd') {
        svgEl.append(el('polygon', { points: `${x},${y - 9} ${x + 9},${y} ${x},${y + 9} ${x - 9},${y}`, fill: p.color, stroke: p.ring || '#0B0B0C', 'stroke-width': p.ring ? 2.4 : 1.2 }));
      } else {
        svgEl.append(el('circle', { cx: x, cy: y, r: 9, fill: p.color, stroke: p.ring || '#0B0B0C', 'stroke-width': p.ring ? 2.4 : 1.2 }));
      }
      svgEl.append(el('text', { x, y, 'text-anchor': 'middle', 'dominant-baseline': 'central', 'font-size': 9.5, 'font-family': 'IBM Plex Mono,monospace', 'font-weight': 600, fill: p.textColor || '#fff' }, p.label));
    });
  }
  return { draw, set(opts) { Object.assign(o, opts); } };
}

/* ---------------- quiz ---------------- */
const Quiz = (() => {
  function mount(container, questions, title) {
    const state = questions.map(() => ({ picked: null }));
    function render() {
      container.innerHTML = '';
      const head = el('div', { class: 'quiz-head' },
        el('span', null, '?'), el('span', null, (title || I18n.t('ui.quiz'))),
        el('span', { class: 'score' }, scoreText()),
        el('button', { class: 'btn', style: 'margin-left:12px;background:#fff;color:#0B0B0C;padding:4px 9px', onclick: () => { state.forEach(s => s.picked = null); render(); } }, I18n.t('ui.quiz.reset')));
      const box = el('div', { class: 'quiz' }, head);
      questions.forEach((q, qi) => {
        const qEl = el('div', { class: 'quiz-q' },
          el('p', { class: 'qq' }, el('i', null, 'Q' + (qi + 1)), el('span', null, pick(q.q))));
        q.opts.forEach((opt, oi) => {
          const isPicked = state[qi].picked === oi;
          const isCorrect = q.correct === oi;
          const locked = state[qi].picked !== null;
          const cls = 'quiz-opt' + (locked ? ' locked' : '') +
            (locked && isCorrect ? ' correct' : '') +
            (isPicked && !isCorrect ? ' wrong' : '');
          qEl.append(el('div', {
            class: cls, onclick: () => { if (state[qi].picked === null) { state[qi].picked = oi; render(); } }
          }, el('i', null, String.fromCharCode(65 + oi)), el('span', null, pick(opt))));
        });
        const ex = el('div', { class: 'quiz-expl' + (state[qi].picked !== null ? ' show' : '') }, pick(q.expl));
        qEl.append(ex);
        box.append(qEl);
      });
      container.append(box);
    }
    function pick(obj) { return typeof obj === 'string' ? obj : (obj[I18n.lang] !== undefined ? obj[I18n.lang] : obj.en); }
    function scoreText() {
      const done = state.filter(s => s.picked !== null).length;
      const ok = state.filter((s, i) => s.picked === questions[i].correct).length;
      return done ? `${ok}/${questions.length} ${I18n.t('ui.quiz.score')}` : `0/${questions.length}`;
    }
    render();
    window.addEventListener('langchange', render);
  }
  return { mount };
})();

/* ---------------- misc ---------------- */
function fmtN(v, d) { return (window.GNN ? GNN.fmt(v, d) : v.toFixed(d || 4)); }
function debounce(fn, ms) { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; }
