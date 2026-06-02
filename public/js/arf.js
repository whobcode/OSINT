/**
 * ARF — OSINT Framework interactive tree (D3 v7).
 * Collapsible tree with zoom/pan, search, and on-hover AI descriptions for tools.
 * Originally by Justin Nordine (s0lray); rebuilt on Cloudflare + modernized to D3 v7.
 */
(function () {
  const dx = 18;        // vertical spacing between nodes
  const dy = 240;       // horizontal spacing between depths
  const duration = 350;
  const margin = { top: 20, right: 160, bottom: 20, left: 160 };

  const root0 = { x0: 0, y0: 0 };
  let root, gLink, gNode, svg, gZoom, tree, diagonal;
  const tooltip = d3.select("#tooltip");
  const descCache = new Map();

  tree = d3.tree().nodeSize([dx, dy]);
  diagonal = d3.linkHorizontal().x((d) => d.y).y((d) => d.x);

  d3.json("arf.json").then((data) => {
    root = d3.hierarchy(data);
    root.x0 = 0;
    root.y0 = 0;
    root.descendants().forEach((d, i) => {
      d.id = i;
      d._children = d.children;
      // collapse everything below the first level by default
      if (d.depth > 0 && d.children) d.children = null;
    });

    const container = d3.select("#chart");
    svg = container.append("svg")
      .attr("width", "100%")
      .attr("height", 760)
      .attr("viewBox", [-margin.left, -margin.top, 1200, 760])
      .style("font", "13px system-ui, sans-serif")
      .style("user-select", "none");

    gZoom = svg.append("g");
    gLink = gZoom.append("g")
      .attr("fill", "none")
      .attr("stroke", "var(--link, #999)")
      .attr("stroke-opacity", 0.5)
      .attr("stroke-width", 1.5);
    gNode = gZoom.append("g")
      .attr("cursor", "pointer")
      .attr("pointer-events", "all");

    svg.call(d3.zoom().scaleExtent([0.2, 3]).on("zoom", (e) => gZoom.attr("transform", e.transform)));

    update(null, root);
    window.__arfRoot = root;
  });

  function update(event, source) {
    const nodes = root.descendants().reverse();
    const links = root.links();
    tree(root);

    let left = root, right = root;
    root.eachBefore((node) => { if (node.x < left.x) left = node; if (node.x > right.x) right = node; });
    const height = Math.max(400, right.x - left.x + margin.top + margin.bottom);

    const t = svg.transition().duration(duration)
      .attr("viewBox", [-margin.left, left.x - margin.top, 1200, height]);

    const node = gNode.selectAll("g").data(nodes, (d) => d.id);

    const nodeEnter = node.enter().append("g")
      .attr("transform", () => `translate(${source ? source.y0 : 0},${source ? source.x0 : 0})`)
      .attr("fill-opacity", 0)
      .attr("stroke-opacity", 0)
      .on("click", (e, d) => {
        if (d._children) { d.children = d.children ? null : d._children; update(e, d); }
        else if (d.data.url) { window.open(d.data.url, "_blank", "noopener"); }
      })
      .on("mouseover", (e, d) => showDescription(e, d))
      .on("mousemove", (e) => moveTooltip(e))
      .on("mouseout", () => tooltip.style("opacity", 0));

    nodeEnter.append("circle")
      .attr("r", 4)
      .attr("fill", (d) => (d._children ? "#3b82f6" : d.data.url ? "#22c55e" : "#999"))
      .attr("stroke-width", 10);

    nodeEnter.append("text")
      .attr("dy", "0.32em")
      .attr("x", (d) => (d._children ? -8 : 8))
      .attr("text-anchor", (d) => (d._children ? "end" : "start"))
      .attr("class", "label")
      .text((d) => d.data.name)
      .attr("paint-order", "stroke")
      .attr("stroke", "var(--bg, #fff)")
      .attr("stroke-width", 3)
      .attr("fill", "var(--fg, #111)");

    node.merge(nodeEnter).transition(t)
      .attr("transform", (d) => `translate(${d.y},${d.x})`)
      .attr("fill-opacity", 1)
      .attr("stroke-opacity", 1);

    node.exit().transition(t).remove()
      .attr("transform", () => `translate(${source ? source.y : 0},${source ? source.x : 0})`)
      .attr("fill-opacity", 0)
      .attr("stroke-opacity", 0);

    const link = gLink.selectAll("path").data(links, (d) => d.target.id);
    const linkEnter = link.enter().append("path")
      .attr("d", () => { const o = { x: source ? source.x0 : 0, y: source ? source.y0 : 0 }; return diagonal({ source: o, target: o }); });
    link.merge(linkEnter).transition(t).attr("d", diagonal);
    link.exit().transition(t).remove()
      .attr("d", () => { const o = { x: source ? source.x : 0, y: source ? source.y : 0 }; return diagonal({ source: o, target: o }); });

    root.eachBefore((d) => { d.x0 = d.x; d.y0 = d.y; });
  }

  // ---- AI descriptions (tools only — nodes that have a url) ----
  async function showDescription(event, d) {
    if (!d.data.url) return; // only real tools, not categories
    const name = d.data.name;
    moveTooltip(event);
    tooltip.style("opacity", 1).html(`<b>${escapeHtml(name)}</b><br><span class="muted">consulting the oracle…</span>`);
    try {
      let text = descCache.get(name);
      if (!text) {
        const cat = d.parent ? d.parent.data.name : "";
        const r = await fetch(`/generate-description?tool=${encodeURIComponent(name)}&category=${encodeURIComponent(cat)}`);
        const data = await r.json();
        text = data.response || data.error || "The oracle is silent on this matter.";
        descCache.set(name, text);
      }
      tooltip.html(`<b>${escapeHtml(name)}</b><br>${escapeHtml(text)}<br><a href="${d.data.url}" target="_blank" rel="noopener">${escapeHtml(d.data.url)}</a>`);
    } catch (err) {
      tooltip.html(`<b>${escapeHtml(name)}</b><br><span class="muted">oracle unreachable.</span>`);
    }
  }
  function moveTooltip(event) {
    tooltip.style("left", event.pageX + 14 + "px").style("top", event.pageY + 14 + "px");
  }
  function escapeHtml(s) { return String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])); }

  // ---- Search: expand to and highlight matches ----
  window.arfSearch = function (q) {
    if (!root) return;
    q = (q || "").trim().toLowerCase();
    // reset to collapsed if cleared
    root.descendants().forEach((d) => { if (d.depth > 0 && d.children) d.children = null; });
    if (q) {
      let matches = 0;
      root.descendants().forEach((d) => {
        if (d.data.name && d.data.name.toLowerCase().includes(q)) {
          matches++;
          let a = d.parent;
          while (a) { if (a._children) a.children = a._children; a = a.parent; }
        }
      });
      d3.select("#count").text(matches + " match" + (matches === 1 ? "" : "es"));
    } else {
      d3.select("#count").text("");
    }
    update(null, root);
    // highlight after render
    requestAnimationFrame(() => {
      gNode.selectAll("text.label").attr("fill", (d) =>
        q && d.data.name && d.data.name.toLowerCase().includes(q) ? "#f59e0b" : "var(--fg, #111)");
    });
  };

  window.arfExpandAll = function () {
    if (!root) return;
    root.descendants().forEach((d) => { if (d._children) d.children = d._children; });
    update(null, root);
  };
  window.arfCollapseAll = function () {
    if (!root) return;
    root.descendants().forEach((d) => { if (d.depth > 0 && d.children) d.children = null; });
    update(null, root);
  };
})();
