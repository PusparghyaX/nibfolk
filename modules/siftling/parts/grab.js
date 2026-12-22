(() => {
  // Grab for SIFTLING: click a list on your own page and copy it with the CSS it uses. Nothing is sent anywhere.
  if (window.siftlingGrab) return window.siftlingGrab();
  const make = (css, text) => { const el = document.createElement("div"); el.style.cssText = "all:initial;position:fixed;z-index:2147483647;pointer-events:none;box-sizing:border-box;" + css; el.textContent = text || ""; document.documentElement.append(el); return el; };
  const frame = make("border:4px solid #242420;border-radius:8px;display:none");
  const note = make("left:50%;bottom:24px;transform:translateX(-50%);max-width:90vw;padding:12px 18px;background:#242420;color:#fff;font:700 17px/1.3 system-ui,sans-serif", "Point at your list, then click it. Esc to stop.");
  let picks = [], at = 0;

  // Every container above the pointer that holds repeated things, best match first in the choice.
  function find(el) {
    const out = [];
    for (let p = el; p && p !== document.documentElement; p = p.parentElement) {
      if (/^(svg|select|thead|tr)$/.test(p.localName) || p.closest("svg")) continue;
      const kids = [...p.children].filter((k) => k.textContent.trim());
      let n = 0, one = null;
      for (const k of kids.slice(0, 6)) {
        const c = kids.filter((x) => x.localName === k.localName && (x.localName === "tr" || !k.classList.length || [...k.classList].some((t) => x.classList.contains(t)))).length;
        if (c > n) { n = c; one = k; }
      }
      if (n > 1) out.push({ el: p.localName === "tbody" ? p.closest("table") : p, n, score: Math.min(n, 24) * Math.min(one.querySelectorAll("*").length + 1, 12) });
    }
    return out;
  }
  function draw() {
    const hit = picks[at];
    if (!hit) { frame.style.display = "none"; return; }
    const r = hit.el.getBoundingClientRect();
    Object.assign(frame.style, { display: "block", left: r.left - 6 + "px", top: r.top - 6 + "px", width: r.width + 12 + "px", height: r.height + 12 + "px" });
    note.textContent = hit.n + " items. Click to copy. Arrow up or down for a bigger or smaller list. Esc to stop.";
  }
  const move = (e) => { picks = find(e.target); at = picks.reduce((b, c, i) => (c.score > picks[b].score ? i : b), 0); draw(); };
  const keys = (e) => {
    if (e.key === "Escape") return stop();
    if (e.key === "ArrowUp" || e.key === "ArrowDown") { e.preventDefault(); at = Math.max(0, Math.min(picks.length - 1, at + (e.key === "ArrowUp" ? 1 : -1))); draw(); }
  };
  const block = (e) => { e.preventDefault(); e.stopImmediatePropagation(); };
  function stop(message) {
    window.removeEventListener("mousemove", move, true); window.removeEventListener("keydown", keys, true); window.removeEventListener("scroll", draw, true);
    ["mousedown", "mouseup", "pointerdown", "pointerup"].forEach((t) => window.removeEventListener(t, block, true));
    window.removeEventListener("click", click, true);
    frame.remove(); delete window.siftlingGrab;
    if (message) { note.textContent = message; setTimeout(() => note.remove(), 6000); } else note.remove();
  }

  const absolute = (css, base) => css.replace(/url\(\s*(["']?)(?!data:|#|blob:)(.*?)\1\s*\)/g, (all, q, u) => { try { return `url("${new URL(u, base).href}")`; } catch { return all; } });
  async function sheets() {
    const out = [];
    for (const s of [...document.styleSheets, ...(document.adoptedStyleSheets || [])]) {
      if (s.disabled || (s.ownerNode && s.ownerNode.closest && s.ownerNode.media && !matchMedia(s.ownerNode.media || "all").matches)) continue;
      const base = s.href || document.baseURI;
      try { out.push({ rules: s.cssRules, base }); } catch {
        // Another site's stylesheet: ask for it, or keep the link.
        try { const own = new CSSStyleSheet(); own.replaceSync(await (await fetch(s.href)).text()); out.push({ rules: own.cssRules, base }); } catch { out.push({ link: s.href }); }
      }
    }
    return out;
  }

  async function copy({ el: list, n }) {
    const up = []; for (let p = list.parentElement; p && p !== document.body && p !== document.documentElement; p = p.parentElement) up.push(p);
    const outer = [document.documentElement, document.body, ...up];
    const PSEUDO = /::?(before|after|hover|focus-visible|focus-within|focus|active|visited|link|placeholder|marker|selection|first-letter|first-line|backdrop|checked|disabled|enabled|-(webkit|moz|ms)-[\w-]+)(\([^)]*\))?/g;
    const uses = (sel) => sel.split(/,(?![^(]*\))/).some((part) => {
      // Drop states such as :hover, leaving * where a state stood alone, so the rule still counts as used.
      const bare = (all, ...x) => { const i = x[x.length - 2], text = x[x.length - 1]; return !i || /[\s>+~(,]/.test(text[i - 1]) ? "*" : ""; };
      const s = part.trim().replace(PSEUDO, bare).replace(/:(not|is|where)\(\s*\*?\s*\)/g, bare);
      try { return list.matches(s) || !!list.querySelector(s) || outer.some((p) => p.matches(s)); } catch { return false; }
    });
    const links = [], fonts = [], frames = []; let kept = "";
    const walk = (rules, base) => {
      let out = "";
      for (const r of rules) {
        const kind = r.constructor.name;
        if (kind === "CSSStyleRule") { if (uses(r.selectorText)) out += absolute(r.cssText, base) + "\n"; }
        else if (kind === "CSSImportRule") { try { out += walk(r.styleSheet.cssRules, r.styleSheet.href || base); } catch { links.push(new URL(r.href, base).href); } }
        else if (kind === "CSSFontFaceRule") fonts.push([r.style.getPropertyValue("font-family").replace(/["']/g, ""), absolute(r.cssText, base)]);
        else if (kind === "CSSKeyframesRule") frames.push([r.name, r.cssText]);
        else if (kind === "CSSPropertyRule" || kind === "CSSLayerStatementRule") out += r.cssText + "\n";
        else if (r.cssRules) { const inner = walk(r.cssRules, base); if (inner) out += r.cssText.slice(0, r.cssText.indexOf("{") + 1) + "\n" + inner + "}\n"; }
      }
      return out;
    };
    for (const s of await sheets()) s.link ? links.push(s.link) : (kept += walk(s.rules, s.base));
    const seen = [list, ...list.querySelectorAll("*")].map((e) => getComputedStyle(e).fontFamily).join();
    kept = fonts.filter(([f]) => seen.includes(f)).map(([, c]) => c + "\n").join("") + kept + frames.filter(([f]) => kept.includes(f)).map(([, c]) => c + "\n").join("");

    // The list itself, with full web addresses and the state people can see.
    const twin = list.cloneNode(true), from = [list, ...list.querySelectorAll("*")], to = [twin, ...twin.querySelectorAll("*")];
    to.forEach((t, i) => {
      const o = from[i];
      for (const a of ["src", "href", "poster"]) if (t.hasAttribute(a) && !/^(#|data:|javascript:|mailto:|tel:)/.test(t.getAttribute(a)) && !t.closest("svg")) t.setAttribute(a, o[a]);
      if (t.hasAttribute("srcset")) t.removeAttribute("srcset");
      if (t.hasAttribute("style")) t.setAttribute("style", absolute(t.getAttribute("style"), document.baseURI));
      if (o.localName === "input") { if (o.checked) t.setAttribute("checked", ""); else t.removeAttribute("checked"); }
    });
    twin.querySelectorAll("script,noscript").forEach((x) => x.remove());

    // Empty shells of the parents, only where the CSS mentions them. They take up no room.
    let html = twin.outerHTML;
    const attrs = (e, skip) => [...e.attributes].filter((a) => a.name !== "style" && !/^on/.test(a.name) && a.name !== skip).map((a) => ` ${a.name}="${a.value.replace(/&/g, "&amp;").replace(/"/g, "&quot;")}"`).join("");
    for (const p of up) {
      const named = [...p.classList].map((c) => "." + CSS.escape(c)).concat(p.id ? "#" + CSS.escape(p.id) : []);
      if (named.some((x) => kept.includes(x))) html = `<div${attrs(p)} style="display: contents">\n${html}\n</div>`;
    }
    let bg = "#fff"; for (let p = list; p; p = p.parentElement) { const c = getComputedStyle(p).backgroundColor; if (!/^(transparent|rgba\(.*, 0\))$/.test(c)) { bg = c; break; } }
    const page = `<!DOCTYPE html>\n<html${attrs(document.documentElement)}>\n<head>\n<meta charset="utf-8">\n${[...new Set(links)].map((l) => `<link rel="stylesheet" href="${l}">\n`).join("")}<style>\n${kept.replace(/<\/style/gi, "<\\/style")}html, body { display: block; width: auto; min-width: 0; height: auto; min-height: 0; overflow: visible; }\nbody { margin: 0; padding: 16px; background: ${bg}; }\n</style>\n</head>\n<body${attrs(document.body)}>\n${html}\n</body>\n</html>`;
    let ok = true;
    try { await navigator.clipboard.writeText(page); } catch {
      const t = document.createElement("textarea"); t.value = page; t.style.cssText = "position:fixed;top:0;opacity:0"; document.body.append(t); t.select(); ok = document.execCommand("copy"); t.remove();
    }
    stop(ok ? `Copied ${n} items with their styling. Now paste into SIFTLING.` : "Your browser blocked the copy. Click the page once and run Grab again.");
  }
  function click(e) { block(e); const hit = picks[at]; if (!hit) return; note.textContent = "Copying..."; copy(hit).catch((x) => stop("Grab stopped: " + x.message)); }

  window.siftlingGrab = () => stop();
  window.addEventListener("mousemove", move, true); window.addEventListener("keydown", keys, true); window.addEventListener("scroll", draw, true); window.addEventListener("click", click, true);
  ["mousedown", "mouseup", "pointerdown", "pointerup"].forEach((t) => window.addEventListener(t, block, true));
})();
