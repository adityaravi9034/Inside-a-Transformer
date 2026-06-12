# GNN Explorer

An interactive, bilingual (EN/DE) companion to **Übungszettel 9 — GNNs** (Semantic AI, JKU Linz).
Every task of the sheet rebuilt as something you can play with — all math runs live in the browser,
no build step, no backend.

## Pages

| Page | Covers |
|---|---|
| `index.html` | Landing, chapter overview, Aufgaben map |
| `01-graphs.html` | Graphs, features, labels, adjacency (foundations) |
| `02-message-passing.html` | SAGE layer, aggregators, computation graphs (Aufgabe 2), receptive field |
| `03-forward-pass.html` | The Excel forward pass, cell by cell (Aufgaben 3–7) + weight playground |
| `04-pytorch.html` | x / y / edge_index encoding (Aufgabe 8), GCN class (Aufgabe 9) |
| `05-training.html` | Live in-browser training, loss curves, embeddings (Aufgabe 10) |
| `06-link-prediction.html` | GNN-101 & GraphSAGE link prediction (Aufgabe 1) |
| `07-playground.html` | Graph sandbox, aggregator/depth experiments, over-smoothing |
| `transformer.html` | Bonus: "Inside a Transformer" interactive lesson (English only) |

## Deploy to Vercel

This is a plain static site — nothing to configure.

**Option A (drag & drop):** go to [vercel.com/new](https://vercel.com/new), drag this folder onto the page.

**Option B (CLI):**

```bash
npm i -g vercel
cd gnn-explorer
vercel --prod
```

No `vercel.json` needed; `index.html` is picked up automatically.

## Notes

- Language toggle (EN/DE) is in the top-right corner; the choice is remembered locally.
- The weights, graphs and every intermediate value are exactly those of the exercise sheet;
  the forward pass was verified against all spreadsheet values (max deviation < 7·10⁻⁴,
  i.e. the sheet's own display rounding).
- Credits: exercise sheet by Dr. Bernd Neumayr (JKU Linz, Semantic AI).
  GNN-101: Lu et al., arXiv:2411.17849. GraphSAGE: Hamilton et al., NeurIPS 2017.
