# Advanced Reconnaissance Framework (ARF) — Cloudflare Edition

ARF is a visual framework for open-source intelligence (OSINT) gathering: hundreds of tools and
resources rendered as an interactive, collapsible tree, with AI-generated descriptions on hover.
Built to deploy on Cloudflare Pages with Workers AI.

*(As ivelLevi, your mad-scientist mentor, would say: "Harness this power correctly, mortal.")*

## Core Features
- **Interactive OSINT map** — D3.js **v7** collapsible tree with zoom/pan over 1,400+ nodes.
- **Search** — filter the whole tree, auto-expanding paths to matches and highlighting them.
- **AI insights** — hover a tool to get a sharp, AI-generated description (Workers AI, **Llama 3.1**).
- **Cached** — descriptions are stored in **Workers KV** keyed by tool name, so repeat hovers are instant and don't re-bill inference.
- **Dark mode** — toggle persisted to localStorage.

## Setup
```bash
npm install
npm run setup      # creates the ARF_CACHE KV namespace and writes its id into wrangler.toml
npm run dev        # http://localhost:8788
```

## Deploy
```bash
npx wrangler login
npm run deploy
```
Deploys the static site + the `generate-description` Pages Function to Cloudflare Pages.

## Maintenance
- **Refresh the dataset:** `public/arf.json` mirrors the upstream
  [OSINT Framework](https://github.com/lockfale/osint-framework) (`public/arf.json`). Re-pull to update.
- **Check for dead links:** `npm run check-links` (writes `DEAD_LINKS.md`). Run it from a normal network —
  results are *candidates* to review, since many OSINT sites block automated probes.
  Tune with `LIMIT`, `CONCURRENCY`, `TIMEOUT_MS` env vars.

## How it works
- `public/index.html` + `public/js/arf.js` + `public/css/arf.css` — the D3 v7 frontend.
- `functions/generate-description.js` — Pages Function: checks KV, else calls Workers AI, caches the result.
- Bindings: `AI` (Workers AI) and `ARF_CACHE` (KV) in `wrangler.toml`.

---
*Originally created by Justin Nordine (s0lray); reborn on Cloudflare and modernized by whobcode.*
