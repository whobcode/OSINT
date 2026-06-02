#!/usr/bin/env node
/**
 * Dead-link checker for public/arf.json.
 * Collects every tool URL, probes it (HEAD→GET fallback), and writes DEAD_LINKS.md.
 * Env: LIMIT (max urls, default all), CONCURRENCY (default 40), TIMEOUT_MS (default 8000).
 * Note: many OSINT sites block bots/HEAD, so flagged links are *candidates* to review, not certain.
 */
import { readFileSync, writeFileSync } from "node:fs";

const data = JSON.parse(readFileSync(new URL("../public/arf.json", import.meta.url)));
const LIMIT = Number(process.env.LIMIT || 0);
const CONCURRENCY = Number(process.env.CONCURRENCY || 40);
const TIMEOUT_MS = Number(process.env.TIMEOUT_MS || 8000);

const urls = [];
(function walk(n, path) {
  const p = n.name ? [...path, n.name] : path;
  if (n.url && /^https?:\/\//.test(n.url)) urls.push({ name: n.name, url: n.url, category: p.slice(0, -1).join(" › ") });
  (n.children || []).forEach((c) => walk(c, p));
})(data, []);

const seen = new Set();
let list = urls.filter((u) => (seen.has(u.url) ? false : seen.add(u.url)));
if (LIMIT) list = list.slice(0, LIMIT);

async function probe(u) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  const opts = { signal: ctrl.signal, redirect: "follow", headers: { "User-Agent": "Mozilla/5.0 ARF-link-check" } };
  try {
    let r = await fetch(u.url, { ...opts, method: "HEAD" });
    if (r.status === 405 || r.status === 501) r = await fetch(u.url, { ...opts, method: "GET" });
    return { ...u, status: r.status, ok: r.status < 400 };
  } catch (e) {
    return { ...u, status: 0, ok: false, error: e.name === "AbortError" ? "timeout" : e.message };
  } finally { clearTimeout(t); }
}

const results = [];
let idx = 0;
async function worker() { while (idx < list.length) { const i = idx++; results.push(await probe(list[i])); } }
await Promise.all(Array.from({ length: CONCURRENCY }, worker));

const dead = results.filter((r) => !r.ok).sort((a, b) => a.category.localeCompare(b.category));
const lines = [
  "# ARF — dead-link report",
  "",
  `Checked **${results.length}** of ${urls.length} unique tool URLs` + (LIMIT ? " (capped via LIMIT)" : "") + ".",
  `Flagged **${dead.length}** as unreachable. These are *candidates* — many OSINT sites block automated probes, so verify before removing.`,
  "",
  "| Status | Tool | Category | URL |",
  "|---|---|---|---|",
  ...dead.map((d) => `| ${d.status || d.error || "ERR"} | ${d.name} | ${d.category} | ${d.url} |`),
  "",
];
writeFileSync(new URL("../DEAD_LINKS.md", import.meta.url), lines.join("\n"));
console.log(`checked=${results.length} dead=${dead.length} -> DEAD_LINKS.md`);
