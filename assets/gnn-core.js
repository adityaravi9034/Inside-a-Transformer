/* ============================================================
   GNN Explorer — core math engine
   Implements exactly the model from Übungszettel 9 (JKU Semantic AI):
     SAGEConv(1→2, mean, separate self weights) → tanh
     SAGEConv(2→2, mean, separate self weights) → tanh
     Linear(2→2) classifier
   Plus: manual backprop + Adam, link-prediction head, diffusion demo.
   Works in browser (window.GNN) and Node (module.exports).
   ============================================================ */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.GNN = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* ---------------- datasets (exactly as in the PDF) ---------------- */

  const TEST_GRAPH = {
    id: 'test',
    x: [0.2, 0.9, 0.9, 0.1, 0.6, 0.4],
    edges: [[0, 1], [1, 2], [2, 3], [3, 4], [1, 5], [2, 5]], // undirected
    y: [0, 1, 1, 0, 0, 1],
    pos: [[88, 38], [148, 102], [218, 168], [306, 218], [368, 258], [78, 168]]
  };

  const TRAIN_GRAPH = {
    id: 'train',
    x: [0.3, 0.9, 0.7, 0.5, 0.7, 0.9, 0.2, 0.3],
    edges: [[0, 1], [0, 2], [0, 3], [1, 2], [2, 4], [2, 5], [4, 5], [4, 6], [5, 6], [1, 7]],
    y: [0, 1, 1, 0, 1, 1, 1, 0],
    pos: [[120, 110], [170, 205], [225, 120], [55, 55], [285, 60], [305, 135], [375, 75], [110, 272]]
  };

  /* Trained weights as shown in the PDF spreadsheet.
     Convention: W[d_in][d_out]; output = vecᵀ·W (row vector times matrix). */
  const PDF_PARAMS = {
    W1s: [[2.7765, -0.2534]],            // layer 1, self
    W1n: [[-0.0272, 4.3601]],            // layer 1, aggregated neighbours
    b1:  [-1.7821, -1.9620],
    W2s: [[2.6051, 1.7152], [2.8842, -0.7149]],   // layer 2, self
    W2n: [[1.0436, 0.5506], [4.2679, -1.5540]],   // layer 2, aggregated neighbours
    b2:  [-1.3604, -0.1372],
    Wc:  [[-4.0768, 4.5208], [0.2724, -0.2859]],  // classifier
    bc:  [-0.0970, 0.4790]
  };

  const PARAM_KEYS = ['W1s', 'W1n', 'b1', 'W2s', 'W2n', 'b2', 'Wc', 'bc'];

  /* ---------------- small helpers ---------------- */

  function neighbors(graph) {
    const n = graph.x.length;
    const adj = Array.from({ length: n }, () => []);
    graph.edges.forEach(([a, b]) => { adj[a].push(b); adj[b].push(a); });
    adj.forEach(list => list.sort((p, q) => p - q));
    return adj;
  }

  function edgeIndex(graph) { // COO with both directions, like the PDF encoding
    const cols = [];
    graph.edges.forEach(([a, b]) => { cols.push([a, b]); cols.push([b, a]); });
    return cols;
  }

  function khop(graph, start, k) { // set of nodes within k hops
    const adj = neighbors(graph);
    let frontier = new Set([start]);
    const seen = new Set([start]);
    const byHop = [new Set([start])];
    for (let h = 0; h < k; h++) {
      const next = new Set();
      frontier.forEach(u => adj[u].forEach(v => { if (!seen.has(v)) { seen.add(v); next.add(v); } }));
      byHop.push(next);
      frontier = next;
    }
    return { reached: seen, byHop };
  }

  const tanh = Math.tanh;
  const dtanh = t => 1 - t * t; // derivative given tanh output t
  const sigmoid = z => 1 / (1 + Math.exp(-z));

  function softmax(v) {
    const m = Math.max(...v);
    const e = v.map(x => Math.exp(x - m));
    const s = e.reduce((a, b) => a + b, 0);
    return e.map(x => x / s);
  }

  function zerosLike(p) {
    if (Array.isArray(p[0])) return p.map(r => r.map(() => 0));
    return p.map(() => 0);
  }

  function cloneParams(P) {
    const out = {};
    PARAM_KEYS.forEach(k => { out[k] = Array.isArray(P[k][0]) ? P[k].map(r => r.slice()) : P[k].slice(); });
    return out;
  }

  // v (len din) times W (din×dout) -> len dout
  function vecMat(v, W) {
    const dout = W[0].length;
    const out = new Array(dout).fill(0);
    for (let d = 0; d < v.length; d++) for (let k = 0; k < dout; k++) out[k] += v[d] * W[d][k];
    return out;
  }
  const addVec = (a, b) => a.map((x, i) => x + b[i]);

  function meanOf(rows) {
    if (!rows.length) return null;
    const d = rows[0].length;
    const out = new Array(d).fill(0);
    rows.forEach(r => { for (let i = 0; i < d; i++) out[i] += r[i]; });
    return out.map(x => x / rows.length);
  }

  /* Seeded RNG (mulberry32) */
  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function initParams(seed) {
    const r = rng(seed === undefined ? 1234 : seed);
    const U = bound => (r() * 2 - 1) * bound;     // torch-Linear-style U(-1/√fan_in, 1/√fan_in)
    const mat = (din, dout) => Array.from({ length: din }, () => Array.from({ length: dout }, () => U(1 / Math.sqrt(din))));
    const vec = (din, dout) => Array.from({ length: dout }, () => U(1 / Math.sqrt(din)));
    return {
      W1s: mat(1, 2), W1n: mat(1, 2), b1: vec(1, 2),
      W2s: mat(2, 2), W2n: mat(2, 2), b2: vec(2, 2),
      Wc: mat(2, 2), bc: vec(2, 2)
    };
  }

  /* ---------------- forward pass (returns every intermediate) ----------------
     Mirrors the Excel sheet:
       aggX  = column C        (mean of neighbours' raw features)
       z1,h1 = columns E,F     (W1s·x + W1n·aggX + b1, then tanh)
       aggH1 = columns G,H     (mean of neighbours' h1)
       z2,h2 = columns J,K     (layer 2, then tanh)
       logits= columns M,N     (classifier)
       pred  = column O        (argmax)                                        */
  function forward(graph, P) {
    const n = graph.x.length;
    const adj = neighbors(graph);
    const aggX = [], z1 = [], h1 = [];
    for (let i = 0; i < n; i++) {
      const m = adj[i].length ? adj[i].reduce((s, j) => s + graph.x[j], 0) / adj[i].length : 0;
      aggX.push(m);
      const z = addVec(addVec(vecMat([graph.x[i]], P.W1s), vecMat([m], P.W1n)), P.b1);
      z1.push(z); h1.push(z.map(tanh));
    }
    const aggH1 = [], z2 = [], h2 = [];
    for (let i = 0; i < n; i++) {
      const m = adj[i].length ? meanOf(adj[i].map(j => h1[j])) : [0, 0];
      aggH1.push(m);
      const z = addVec(addVec(vecMat(h1[i], P.W2s), vecMat(m, P.W2n)), P.b2);
      z2.push(z); h2.push(z.map(tanh));
    }
    const logits = [], probs = [], pred = [];
    for (let i = 0; i < n; i++) {
      const l = addVec(vecMat(h2[i], P.Wc), P.bc);
      logits.push(l); probs.push(softmax(l)); pred.push(l[1] > l[0] ? 1 : 0);
    }
    return { adj, aggX, z1, h1, aggH1, z2, h2, logits, probs, pred };
  }

  function ceLoss(probs, y) {
    let L = 0;
    for (let i = 0; i < y.length; i++) L += -Math.log(Math.max(probs[i][y[i]], 1e-12));
    return L / y.length;
  }
  function accuracy(pred, y) { return pred.filter((p, i) => p === y[i]).length / y.length; }

  /* ---------------- shared backbone backward ----------------
     dH2: list of gradients w.r.t. h2 (n×2). Returns grads for all params. */
  function backboneBackward(graph, F, P, dH2) {
    const n = graph.x.length, adj = F.adj;
    const g = {};
    PARAM_KEYS.forEach(k => { g[k] = zerosLike(P[k]); });

    const dH1 = Array.from({ length: n }, () => [0, 0]);
    for (let i = 0; i < n; i++) {
      const dz2 = [dH2[i][0] * dtanh(F.h2[i][0]), dH2[i][1] * dtanh(F.h2[i][1])];
      for (let d = 0; d < 2; d++) for (let k = 0; k < 2; k++) {
        g.W2s[d][k] += F.h1[i][d] * dz2[k];
        g.W2n[d][k] += F.aggH1[i][d] * dz2[k];
      }
      g.b2[0] += dz2[0]; g.b2[1] += dz2[1];
      for (let d = 0; d < 2; d++) {
        dH1[i][d] += dz2[0] * P.W2s[d][0] + dz2[1] * P.W2s[d][1];
        const dAgg = dz2[0] * P.W2n[d][0] + dz2[1] * P.W2n[d][1];
        const deg = adj[i].length;
        adj[i].forEach(j => { dH1[j][d] += dAgg / deg; });
      }
    }
    for (let i = 0; i < n; i++) {
      const dz1 = [dH1[i][0] * dtanh(F.h1[i][0]), dH1[i][1] * dtanh(F.h1[i][1])];
      for (let k = 0; k < 2; k++) {
        g.W1s[0][k] += graph.x[i] * dz1[k];
        g.W1n[0][k] += F.aggX[i] * dz1[k];
        g.b1[k] += dz1[k];
      }
    }
    return g;
  }

  /* classification loss backward (CrossEntropy over all nodes) */
  function classifierBackward(graph, F, P) {
    const n = graph.x.length;
    const g = {};
    const dH2 = Array.from({ length: n }, () => [0, 0]);
    const gWc = zerosLike(P.Wc), gbc = zerosLike(P.bc);
    for (let i = 0; i < n; i++) {
      const dl = F.probs[i].map((p, k) => (p - (graph.y[i] === k ? 1 : 0)) / n);
      for (let d = 0; d < 2; d++) for (let k = 0; k < 2; k++) gWc[d][k] += F.h2[i][d] * dl[k];
      gbc[0] += dl[0]; gbc[1] += dl[1];
      for (let d = 0; d < 2; d++) dH2[i][d] = dl[0] * P.Wc[d][0] + dl[1] * P.Wc[d][1];
    }
    const gB = backboneBackward(graph, F, P, dH2);
    PARAM_KEYS.forEach(k => { g[k] = gB[k]; });
    g.Wc = gWc; g.bc = gbc;
    return g;
  }

  /* ---------------- Adam optimiser ---------------- */
  function makeAdam(P, lr) {
    const m = {}, v = {};
    PARAM_KEYS.forEach(k => { m[k] = zerosLike(P[k]); v[k] = zerosLike(P[k]); });
    let t = 0;
    const b1 = 0.9, b2 = 0.999, eps = 1e-8;
    function upd(p, gp, mp, vp) {
      if (Array.isArray(p[0])) {
        for (let i = 0; i < p.length; i++) for (let j = 0; j < p[i].length; j++) {
          mp[i][j] = b1 * mp[i][j] + (1 - b1) * gp[i][j];
          vp[i][j] = b2 * vp[i][j] + (1 - b2) * gp[i][j] * gp[i][j];
          p[i][j] -= lr * (mp[i][j] / (1 - Math.pow(b1, t))) / (Math.sqrt(vp[i][j] / (1 - Math.pow(b2, t))) + eps);
        }
      } else {
        for (let i = 0; i < p.length; i++) {
          mp[i] = b1 * mp[i] + (1 - b1) * gp[i];
          vp[i] = b2 * vp[i] + (1 - b2) * gp[i] * gp[i];
          p[i] -= lr * (mp[i] / (1 - Math.pow(b1, t))) / (Math.sqrt(vp[i] / (1 - Math.pow(b2, t))) + eps);
        }
      }
    }
    return {
      step(g) { t++; PARAM_KEYS.forEach(k => upd(P[k], g[k], m[k], v[k])); }
    };
  }

  /* ---------------- classification trainer (Aufgabe 10) ---------------- */
  function makeTrainer(opts) {
    const o = Object.assign({ lr: 0.1, seed: 1234, trainGraph: TRAIN_GRAPH, testGraph: TEST_GRAPH }, opts || {});
    const P = initParams(o.seed);
    const adam = makeAdam(P, o.lr);
    const history = []; // {epoch, loss, testLoss, acc, testAcc, params snapshot}
    function evalNow(epoch) {
      const Ftr = forward(o.trainGraph, P);
      const Fte = forward(o.testGraph, P);
      history.push({
        epoch,
        loss: ceLoss(Ftr.probs, o.trainGraph.y),
        testLoss: ceLoss(Fte.probs, o.testGraph.y),
        acc: accuracy(Ftr.pred, o.trainGraph.y),
        testAcc: accuracy(Fte.pred, o.testGraph.y),
        params: cloneParams(P)
      });
    }
    evalNow(0);
    return {
      params: P, history,
      get epoch() { return history.length - 1; },
      step(k) {
        k = k || 1;
        for (let s = 0; s < k; s++) {
          const F = forward(o.trainGraph, P);
          adam.step(classifierBackward(o.trainGraph, F, P));
          evalNow(history.length);
        }
        return history[history.length - 1];
      }
    };
  }

  /* ---------------- link prediction (Aufgabe 1 / GNN-101 style) ----------------
     Decoder: p(u,v) = sigmoid(h2_u · h2_v). Trained with BCE on positive edges
     + all non-edges as negatives (graph is tiny, so no sampling needed).      */
  function allPairs(n) {
    const out = [];
    for (let u = 0; u < n; u++) for (let v = u + 1; v < n; v++) out.push([u, v]);
    return out;
  }
  function linkScores(graph, P) {
    const F = forward(graph, P);
    const eset = new Set(graph.edges.map(([a, b]) => a < b ? a + '-' + b : b + '-' + a));
    return allPairs(graph.x.length).map(([u, v]) => {
      const dot = F.h2[u][0] * F.h2[v][0] + F.h2[u][1] * F.h2[v][1];
      return { u, v, dot, p: sigmoid(dot), isEdge: eset.has(u + '-' + v) };
    });
  }
  function makeLinkTrainer(opts) {
    const o = Object.assign({ lr: 0.05, seed: 7, graph: TEST_GRAPH }, opts || {});
    const P = initParams(o.seed);
    const adam = makeAdam(P, o.lr);
    const pairs = allPairs(o.graph.x.length);
    const eset = new Set(o.graph.edges.map(([a, b]) => a < b ? a + '-' + b : b + '-' + a));
    const labels = pairs.map(([u, v]) => eset.has(u + '-' + v) ? 1 : 0);
    let epoch = 0;
    function lossNow() {
      const F = forward(o.graph, P);
      let L = 0;
      pairs.forEach(([u, v], idx) => {
        const p = sigmoid(F.h2[u][0] * F.h2[v][0] + F.h2[u][1] * F.h2[v][1]);
        L += labels[idx] ? -Math.log(Math.max(p, 1e-12)) : -Math.log(Math.max(1 - p, 1e-12));
      });
      return L / pairs.length;
    }
    return {
      params: P,
      get epoch() { return epoch; },
      loss: lossNow,
      step(k) {
        k = k || 1;
        for (let s = 0; s < k; s++) {
          const F = forward(o.graph, P);
          const n = o.graph.x.length;
          const dH2 = Array.from({ length: n }, () => [0, 0]);
          pairs.forEach(([u, v], idx) => {
            const p = sigmoid(F.h2[u][0] * F.h2[v][0] + F.h2[u][1] * F.h2[v][1]);
            const gpair = (p - labels[idx]) / pairs.length;
            for (let d = 0; d < 2; d++) {
              dH2[u][d] += gpair * F.h2[v][d];
              dH2[v][d] += gpair * F.h2[u][d];
            }
          });
          adam.step(backboneBackward(o.graph, F, P, dH2));
          epoch++;
        }
        return lossNow();
      }
    };
  }

  /* ---------------- over-smoothing demo: mean diffusion ----------------
     h⁰ = x ; hᵏ⁺¹_i = mean over {i} ∪ N(i) of hᵏ. Returns all steps + variance. */
  function diffusion(graph, steps) {
    const adj = neighbors(graph);
    let h = graph.x.slice();
    const out = [h.slice()];
    for (let s = 0; s < steps; s++) {
      h = h.map((_, i) => {
        const group = [i, ...adj[i]];
        return group.reduce((acc, j) => acc + h[j], 0) / group.length;
      });
      out.push(h.slice());
    }
    const variance = out.map(row => {
      const mu = row.reduce((a, b) => a + b, 0) / row.length;
      return row.reduce((a, b) => a + (b - mu) * (b - mu), 0) / row.length;
    });
    return { steps: out, variance };
  }

  /* ---------------- generic deep forward (playground) ----------------
     layers: array of {Ws, Wn, b} with matching dims; agg: 'mean'|'sum'|'max'. */
  function forwardDeep(graph, layers, agg) {
    const adj = neighbors(graph);
    let h = graph.x.map(v => [v]);
    const trace = [h];
    layers.forEach(L => {
      const next = h.map((hv, i) => {
        let m;
        if (!adj[i].length) m = new Array(h[0].length).fill(0);
        else if (agg === 'sum') { m = new Array(h[0].length).fill(0); adj[i].forEach(j => h[j].forEach((v, d) => m[d] += v)); }
        else if (agg === 'max') { m = new Array(h[0].length).fill(-Infinity); adj[i].forEach(j => h[j].forEach((v, d) => { if (v > m[d]) m[d] = v; })); }
        else m = meanOf(adj[i].map(j => h[j]));
        return addVec(addVec(vecMat(hv, L.Ws), vecMat(m, L.Wn)), L.b).map(tanh);
      });
      h = next; trace.push(h);
    });
    return { trace, out: h };
  }

  function randomLayer(din, dout, seedFn) {
    const U = b => (seedFn() * 2 - 1) * b;
    const mat = () => Array.from({ length: din }, () => Array.from({ length: dout }, () => U(1 / Math.sqrt(din))));
    return { Ws: mat(), Wn: mat(), b: Array.from({ length: dout }, () => U(1 / Math.sqrt(din))) };
  }

  /* ---------------- formatting ---------------- */
  function fmt(v, d) {
    if (v === null || v === undefined || Number.isNaN(v)) return '–';
    const s = v.toFixed(d === undefined ? 4 : d);
    return s === '-0.0000' ? '0.0000' : s;
  }

  return {
    TEST_GRAPH, TRAIN_GRAPH, PDF_PARAMS, PARAM_KEYS,
    neighbors, edgeIndex, khop,
    forward, ceLoss, accuracy, softmax, sigmoid,
    initParams, cloneParams, makeTrainer,
    linkScores, makeLinkTrainer, allPairs,
    diffusion, forwardDeep, randomLayer, rng,
    fmt,
    _grads: (graph, P) => classifierBackward(graph, forward(graph, P), P)
  };
});
