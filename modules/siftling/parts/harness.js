(() => {
/*CORE*/

const nonce = document.currentScript.nonce;
const post = (m) => parent.postMessage({ siftling: 1, ...m }, "*");
const SKIP = /^(svg|script|style|template|link|meta|button|input|select|textarea|iframe|video|audio|canvas|noscript|br|hr|img|picture)$/;
const TW = /^-?(m|p)[xytrblse]?-|^(w|h|min|max|text|font|bg|border|rounded|flex|grid|gap|space|items|justify|self|place|leading|tracking|shadow|ring|opacity|z|top|left|right|bottom|inset|col|row|overflow|transition|duration|ease|cursor|object|truncate|line|size|shrink|grow|basis|order|divide|aspect|sr|not|block|inline|hidden|relative|absolute|fixed|sticky|uppercase|lowercase|capitalize|italic|underline|antialiased|container|whitespace|break|animate|scale|rotate|translate|fill|stroke|outline|select|pointer|group|peer|tabular|d)(-|$)/;
const VOCAB = new Set("badge name title heading price cost amount total rating stars score reviews date time author brand category tag type status role email phone location city country description desc excerpt summary company department team level stock qty quantity size color duration views likes downloads version salary year genre artist rank language customer owner".split(" "));
const clean = (s) => s.replace(/\s+/g, " ").trim();
const own = (el) => clean([...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.data).join(" "));
const plainClass = (c) => /^[a-zA-Z][\w-]*$/.test(c) && !TW.test(c);
const cap = (s) => s && s[0].toUpperCase() + s.slice(1);
const avg = (a) => a.reduce((x, y) => x + y, 0) / (a.length || 1);

// ---- which children are "the same thing repeated"
function shape(el, depth = 0, path = "", out = new Set()) {
  if (depth > 3) return out;
  for (const k of el.children) {
    if (k.closest("svg") && k.localName !== "svg") continue;
    const p = path + "/" + k.localName;
    out.add(p);
    shape(k, depth + 1, p, out);
  }
  return out;
}
const alike = (a, b) => { if (!a.size && !b.size) return 1; let n = 0; a.forEach((x) => b.has(x) && n++); return n / (a.size + b.size - n); };

function repeats(el) {
  const kids = [...el.children].filter((k) => !/^(script|style|template|link|br|hr|option|optgroup|source|col)$/.test(k.localName) && clean(k.textContent));
  if (kids.length < 2) return [];
  const shapes = kids.map((k) => shape(k));
  let best = [];
  for (let s = 0; s < Math.min(kids.length, 12); s++) {
    const got = kids.filter((k, i) => k.localName === kids[s].localName && (!k.cells || k.cells.length === kids[s].cells.length) && alike(shapes[s], shapes[i]) >= 0.45);
    if (got.length > best.length) best = got;
  }
  return best;
}

// ---- the pieces of text inside one item
const chain = (el, root) => { let s = ""; for (; el !== root; el = el.parentElement) s = "/" + el.localName + s; return s; };
function leaves(el, root, chips, out = []) {
  if (el !== root && (SKIP.test(el.localName) || /(^|\s)(sr-only|visually-hidden)(\s|$)/.test(el.className))) return out;
  const mine = own(el);
  const kids = [...el.children].filter((k) => !SKIP.test(k.localName) && clean(k.textContent));
  // <small>$</small><b>10</b><span>.90</span> is one price, not three things.
  if (el !== root && kids.length && (mine || kids.length > 1) && /^[^\w\s]{0,3}\s?\d[\d.,]*(\s?\/?\s?[a-z%]{1,5})?$/i.test(clean(el.textContent))) {
    const bits = []; for (const w = document.createTreeWalker(el, 4); w.nextNode();) if (/\d/.test(w.currentNode.data)) bits.push(w.currentNode.data.trim());
    if (bits.slice(1).every((b) => /^[.,]\d/.test(b))) { out.push({ el }); return out; }
  }
  const TAGGY = /(^|[\s_-])(badges?|tags?|chips?|pills?)([\s_-]|$)/i;
  const taggy = el !== root && !mine && kids.length > 1 && kids.every((k) => !k.children.length && k.localName === kids[0].localName) && (TAGGY.test(el.className) || kids.every((k) => TAGGY.test(k.className)));
  const prose = /^(p|h[1-6]|blockquote|dd|figcaption)$/.test(el.localName) && kids.every((k) => /^(b|strong|i|em|u|a|mark|code|sup|sub)$/.test(k.localName));
  if (el !== root && !mine && kids.length && (taggy || chips.has(chain(el, root)))) out.push({ el, chips: true });
  else if (mine && (!kids.length || mine.length >= 25 || prose)) out.push({ el });
  else {
    if (mine) out.push({ el, own: true });
    kids.forEach((k) => leaves(k, root, chips, out));
  }
  return out;
}

function rawFields(items) {
  const seen = new Map();
  items.forEach((item) => {
    const here = new Set();
    item.querySelectorAll("[class]").forEach((e) => e.classList.forEach((c) => here.add(c)));
    here.forEach((c) => seen.set(c, (seen.get(c) || 0) + 1));
  });
  const where = (el, item) => {
    if (el === item) return "";
    if (!/^t[dh]$/.test(el.localName)) {
      const c = [...el.classList].find((c) => plainClass(c) && seen.get(c) >= items.length * 0.6 && item.querySelectorAll("." + CSS.escape(c)).length === 1);
      if (c) return "." + CSS.escape(c);
    }
    const parts = [];
    for (let e = el; e !== item; e = e.parentElement) {
      const same = [...e.parentElement.children].filter((k) => k.localName === e.localName);
      parts.unshift(e.localName + (same.length > 1 || /^t[dh]$/.test(e.localName) ? `:nth-of-type(${same.indexOf(e) + 1})` : ""));
    }
    return ":scope > " + parts.join(" > ");
  };
  // A row of tags whose length changes from item to item reads better as one field.
  const counts = new Map(), chips = new Set();
  items.forEach((item) => item.querySelectorAll("*").forEach((e) => {
    if (e.closest("svg") || own(e)) return;
    const k = [...e.children], c = chain(e, item);
    const plain = k.every((x) => /^(span|li|a|small|code|b|strong|em)$/.test(x.localName) && !x.children.length && x.localName === k[0].localName && !SKIP.test(x.localName));
    if (!counts.has(c)) counts.set(c, new Set());
    counts.get(c).add(plain ? k.length : "mixed");
  }));
  counts.forEach((set, c) => { if (set.size > 1 && !set.has("mixed") && Math.max(...set) > 1) chips.add(c); });
  const map = new Map();
  items.forEach((item, i) => {
    for (const { el, own: o, chips: ch } of leaves(item, item, chips)) {
      const at = where(el, item), id = (o ? "own " : "") + at;
      if (!map.has(id)) map.set(id, { at, own: o, chips: ch, el, vals: Array(items.length).fill(null) });
      map.get(id).vals[i] = o ? own(el) : clean(el.textContent);
    }
  });
  const all = [...map.values()];
  // Read every item at the same place, the way the finished code will.
  all.forEach((f) => items.forEach((item, i) => {
    if (f.vals[i] !== null) return;
    const el = f.at ? item.querySelector(f.at) : item;
    if (el) f.vals[i] = (f.own ? own(el) : clean(el.textContent)) || null;
  }));
  all.forEach((f) => { f.some = f.vals.filter(Boolean); f.kinds = new Set(f.some).size; });
  return all;
}

const MONTH = /\b(jan(uary)?|feb(ruary)?|mar(ch)?|apr(il)?|may|june?|july?|aug(ust)?|sept?(ember)?|oct(ober)?|nov(ember)?|dec(ember)?)\b/i;
const NUMS = /[-−+]?\d[\d.,]*/g;
const UNIT = /#\s*(k|m|b|bn|lakh|cr|kb|mb|gb|tb)\b/g;
const residue = (v) => v.replace(NUMS, "#").toLowerCase().replace(UNIT, "#").replace(/([a-z])s\b/g, "$1").trim();
function typeOf(f) {
  const v = f.some.filter((t) => !/^([-–—]|n\/a)$/i.test(t)), most = (test) => v.filter(test).length >= v.length * 0.8;
  const slashes = /^\d{1,2}([/-])\d{1,2}\1(\d{4}|\d{2})\b|^\d{1,2}\.\d{1,2}\.\d{4}\b/;
  if (most((t) => t.length < 34 && (/\bago$|^(yesterday|today|just now|now)\b|\b\d{4}-\d{2}-\d{2}/i.test(t) || (MONTH.test(t) && /\d/.test(t)) || slashes.test(t)) && parseValue(t, "date") !== null || slashes.test(t))) {
    const d = v.filter((t) => slashes.test(t)).map((t) => t.split(/[/.-]/).map(parseFloat));
    if (d.length && (d.some((p) => p[0] > 12) || (!d.some((p) => p[1] > 12) && navigator.language !== "en-US"))) return "dmy";
    return "date";
  }
  if (most((t) => /^[★☆⭐\s]+$/.test(t))) return "number";
  if (most((t) => /\d/.test(t) && !/\d:\d|\d\.\d+\.\d/.test(t))) {
    const r = new Set(v.map(residue));
    const one = [...r][0];
    if (r.size === 1 && !/[a-z]-#/.test(one) && (!/^h[1-6]$/.test(f.el.localName) || one === "#")) return "number";
  }
  return "text";
}

const LINK = /^(or|and|at|by|from|for|in|on|to|of|only|just|about|up to|the|a|an|x)$/i;
function nameOf(f, items, heads, varies) {
  const cell = heads && f.el.closest("td,th");
  const mail = f.some.every((v) => /\S@\S/.test(v));
  if (cell && items.some((i) => i.contains(cell)) && heads[cell.cellIndex]) {
    const h = clean(heads[cell.cellIndex].textContent);
    if (h) return f.firstInCell ? h : mail ? "Email" : h + " detail";
  }
  // "Stock" <span>12</span>, or "Stock: 12"
  const same = (t) => t && t.length < 24 && /[a-z]/i.test(t) && items.filter((i) => i.textContent.includes(t)).length === items.length;
  const prev = f.el.previousElementSibling;
  if (prev && !varies.some((v) => v !== f.el && prev.contains(v)) && !SKIP.test(prev.localName) && same(clean(prev.textContent)) && f.el !== items[0]) return cap(clean(prev.textContent).replace(/\s*[:：]$/, ""));
  if (!prev && f.el.parentElement && f.el !== items[0] && same(own(f.el.parentElement)) && /^\s*\S/.test(f.el.parentElement.firstChild?.data || "")) return cap(own(f.el.parentElement).replace(/\s*[:：]$/, ""));
  const pre = f.some[0].match(/^([A-Za-z][A-Za-z ]{1,18}?)(:\s*|\s+)(?=\S*\d)/);
  if (pre && !LINK.test(pre[1]) && f.type !== "text" && f.some.every((v) => v.startsWith(pre[1]))) return cap(pre[1]);
  if (mail) return "Email";
  for (const e of [f.el, f.el.parentElement]) {
    if (!e || (e !== f.el && items.includes(e))) break;
    for (const c of [...e.classList].reverse()) {
      if (/-\d|\[|:/.test(c)) continue;
      const w = c.replace(/([a-z])([A-Z])/g, "$1-$2").toLowerCase().split(/[-_]+/).reverse().find((w) => VOCAB.has(w));
      if (w) return { desc: "Description", qty: "Quantity" }[w] || cap(w);
    }
  }
  if (f.type === "date" || f.type === "dmy") return "Date";
  if (f.type === "number") {
    if (/[$€£₹¥]/.test(f.some[0])) return "Price";
    if (/[★⭐]/.test(f.some[0])) return "Rating";
    if (f.some.every((v) => /\d\s*[KMGT]?B\b/.test(v))) return "Size";
    const after = f.some[0].match(/\d\)?\s*(?:[kmb]\b)?\s*([a-z][a-z ]{2,16})$/i);
    if (after) return cap(after[1]);
    return "Number";
  }
  if (f.el.closest("h1,h2,h3,h4,h5,h6")) return "Name";
  if (f.chips) return "Tags";
  if (f.some.every((v) => /^\d{1,2}:\d\d/.test(v))) return "Time";
  if (avg(f.some.map((v) => v.length)) > 45) return "Description";
  return f.kinds <= f.some.length / 2 ? "Category" : f.at === "" || f.first ? "Name" : "Detail";
}

function readFields(items, list) {
  const n = items.length;
  const table = items[0].localName === "tr" && list.closest("table");
  // The heading row is the last one in <thead>, or a row of <th> above the items.
  const top = table && (table.tHead?.rows.length ? table.tHead.rows[table.tHead.rows.length - 1] : [...table.rows].find((r) => !items.includes(r) && r.cells.length && [...r.cells].every((c) => c.localName === "th")));
  const headRow = top ? top.rowIndex : 0;
  const heads = top && [...top.cells].every((c) => c.colSpan === 1) ? top.cells : null;
  const raw = rawFields(items), dup = new Set();
  let fs = raw.filter((f) => {
    const id = JSON.stringify(f.vals);
    if (f.some.length < Math.max(2, n * 0.5) || f.kinds < 2 || dup.has(id)) return false;
    return dup.add(id);
  }).slice(0, 12);
  // A badge that only some items carry ("Free shipping", "Sold out") makes a good filter.
  const badges = raw.filter((f) => !fs.includes(f) && f.some.length > 1 && f.some.length < n && /[a-z]/i.test(f.some[0]) && avg(f.some.map((v) => v.length)) <= 22
    && (f.kinds === 1 || (f.kinds <= 8 && /badge|tag|label|status|chip|pill|ribbon/i.test(f.el.className)))).slice(0, 2);
  badges.forEach((f) => (f.badge = true));
  fs = fs.concat(badges);
  const varies = fs.map((f) => f.el);
  const cells = new Set(), used = new Set(["key"]), labels = new Set();
  const names = [];
  fs.forEach((f, i) => {
    f.type = f.badge ? "text" : typeOf(f);
    f.first = i === 0 && !fs.some((g) => g.el.closest("h1,h2,h3,h4,h5,h6"));
    const cell = heads && f.el.closest("td,th");
    if (cell && !cells.has(cell.cellIndex)) { cells.add(cell.cellIndex); f.firstInCell = true; f.th = cell.cellIndex; }
    names.push((f.badge ? (f.kinds === 1 ? f.some[0] : "Badge") : nameOf(f, items, heads, varies)).slice(0, 28));
  });
  if (!heads && !names.some((l) => /^(name|title|heading)/i.test(l))) { const i = names.findIndex((l) => l === "Detail"); if (i >= 0) names[i] = "Name"; }
  fs.forEach((f, i) => {
    let label = names[i], l = label, k = 2;
    while (labels.has(l)) l = label + " " + k++;
    labels.add(l);
    let key = l.replace(/[^A-Za-z0-9]+(.)?/g, (_, c) => (c || "").toUpperCase()).replace(/^\d+/, "") || "field";
    key = key[0].toLowerCase() + key.slice(1);
    let kk = key; k = 2;
    while (used.has(kk)) kk = key + k++;
    used.add(kk);
    const len = avg(f.some.map((v) => v.length));
    f.out = {
      key: kk, label: l, type: f.type, at: f.at, own: !!f.own, th: f.th ?? null, vals: f.vals, sample: f.some[0],
      search: f.type === "text" || (f.type === "number" && f.some.every((v) => /^#\s*\d/.test(v))), sort: !f.badge && (f.type !== "text" || len <= 40),
      filter: !!f.badge || f.type === "text" && !f.chips && f.kinds >= 2 && f.kinds <= 8 && f.kinds <= n / 2 && len <= 24,
    };
  });
  fs = fs.map((f) => f.out);
  if (fs.length && !fs.some((f) => f.search)) fs.forEach((f) => (f.search = true));
  return { fields: fs, headRow };
}

// ---- selectors that still work in the person's own page
function selector(el) {
  if (el === document.body) return "body";
  if (el.id && /^[A-Za-z][\w-]*$/.test(el.id)) return "#" + el.id;
  const c = [...el.classList].find((c) => plainClass(c) && document.querySelectorAll("." + CSS.escape(c)).length === 1);
  if (c) return "." + CSS.escape(c);
  const same = [...el.parentElement.children].filter((k) => k.localName === el.localName);
  return selector(el.parentElement) + " > " + el.localName + (same.length > 1 ? `:nth-of-type(${same.indexOf(el) + 1})` : "");
}
function itemSelector(list, items) {
  const all = [...list.children];
  const tests = [...items[0].classList].filter((c) => items.every((i) => i.classList.contains(c))).sort((a, b) => TW.test(a) - TW.test(b)).filter(plainClass).map((c) => "." + CSS.escape(c));
  for (const s of [...tests, items[0].localName]) if (all.filter((e) => e.matches(s)).length === items.length) return { item: s };
  const tag = items[0].localName, m = all.filter((e) => e.matches(tag));
  return { item: tag, skip: m.map((e, i) => (items.includes(e) ? -1 : i)).filter((i) => i >= 0) };
}
const pathOf = (el) => { const p = []; for (; el !== document.body; el = el.parentElement) p.unshift([...el.parentElement.children].indexOf(el)); return p; };

// ---- borrow the look of the pasted UI
const pen = Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d", { willReadFrequently: true });
function rgba(c) { pen.clearRect(0, 0, 1, 1); pen.fillStyle = "#000"; pen.fillStyle = c; pen.fillRect(0, 0, 1, 1); return [...pen.getImageData(0, 0, 1, 1).data]; }
const hex = (c) => "#" + c.slice(0, 3).map((x) => Math.round(x).toString(16).padStart(2, "0")).join("");
const lum = (c) => { const [r, g, b] = c.map((x) => ((x /= 255) <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const vivid = (c) => c[3] > 200 && Math.max(c[0], c[1], c[2]) - Math.min(c[0], c[1], c[2]) > 60;
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
function look(items) {
  const cs = getComputedStyle(items[0]);
  let bg = [255, 255, 255, 255];
  for (let e = items[0]; e; e = e.parentElement) { const c = rgba(getComputedStyle(e).backgroundColor); if (c[3] > 200) { bg = c; break; } }
  let ink = rgba(cs.color);
  if (contrast(ink, bg) < 4) ink = lum(bg) > 0.3 ? [17, 17, 17, 255] : [245, 245, 245, 255];
  const links = [...items[0].querySelectorAll("button,a,[class*=btn]"), ...document.querySelectorAll("button,a,[class*=btn]")];
  const styles = links.slice(0, 40).map((e) => getComputedStyle(e));
  const fill = styles.map((s) => rgba(s.backgroundColor)).find(vivid) || styles.map((s) => rgba(s.color)).find(vivid) || ink;
  const b = links[0] && getComputedStyle(links[0]);
  const r = Math.min(10, parseFloat((b && rgba(b.backgroundColor)[3] > 0 ? b : cs).borderTopLeftRadius) || (items[0].localName === "tr" ? 6 : 0));
  return { ink: hex(ink), bg: hex(bg), line: hex(ink.map((x, i) => x * 0.35 + bg[i] * 0.65)), accent: hex(fill), onacc: contrast([255, 255, 255], fill) >= 4 ? "#ffffff" : "#111111", radius: Math.round(r) + "px" };
}

// The preview runs the same code the person copies, so what they see is what they get.
function inline(code) { const el = document.createElement("script"); el.nonce = nonce; el.textContent = code; document.head.append(el); el.remove(); }
let running = null, list = null, items = null, cands = [];
function scan() {
  cands = [];
  for (const el of [document.body, ...document.body.querySelectorAll("*")]) {
    if (el.closest("svg,select,datalist,thead,tfoot,pre,code") || el.children.length < 2) continue;
    if (el.localName === "tr") continue;
    const got = repeats(el);
    if (got.length < 2) continue;
    const kinds = rawFields(got.slice(0, 40)).filter((f) => f.kinds > 1).length;
    if (!kinds) continue;
    let score = Math.min(got.length, 24) * Math.min(kinds, 6) * (kinds > 1 ? 1 : 0.6), fit = 1;
    if (el.closest("[class*=dropdown],[class*=menu],[class*=modal],[class*=offcanvas],[role=menu],[role=dialog],[hidden],form,.pagination")) fit *= 0.2;
    if (!got[0].getClientRects().length) fit *= 0.1;
    if (got.length < 3) score *= 0.4;
    if (el.closest("nav,header,aside,[role=navigation],.navbar,.sidebar")) fit *= 0.06;
    else if (el.closest("footer")) fit *= 0.2;
    if (/^(tr|li|article)$/.test(got[0].localName)) score *= 1.3;
    if (kinds < 2 && /^(p|h[1-6]|section|br|pre)$/.test(got[0].localName)) fit *= 0.2; // running text, not a list
    score *= fit;
    cands.push({ el, items: got, score, fit });
  }
  cands.sort((a, b) => b.score - a.score);
  const top = cands[0];
  cands = cands.filter((c) => c === top || (c.items.length > 2 && c.score > top.score * 0.05 && !top.items.some((i) => i.contains(c.el)))).slice(0, 6);
}
const thing = (items) => items[0].localName === "tr" ? "rows" : items[0].localName === "li" ? "list items" : "cards";
function choose(i) {
  running?.destroy(); running = null;
  ({ el: list, items } = cands[i]);
  const { fields, headRow } = readFields(items, list);
  const { host, wrap } = findHost(list);
  let up = 0; for (let e = list; e !== host; e = e.parentElement) up++;
  const nice = (e) => { const c = [...e.classList].find(plainClass); return e.localName + (e.id && /^[A-Za-z][\w-]*$/.test(e.id) ? "#" + e.id : c ? "." + c : ""); };
  const top = headRow !== undefined && list.closest("table")?.rows[headRow];
  post({
    type: "found", chosen: i, heads: top ? [...top.cells].map((c) => c.textContent.trim()).join("|") : "", fields, headRow, up, wrap, look: look(items),
    list: selector(list), ...itemSelector(list, items), path: pathOf(list), picks: items.map((x) => [...list.children].indexOf(x)),
    thing: thing(items), grid: items[0].localName !== "tr" && items[0].offsetTop === items[1].offsetTop && items[0].offsetLeft !== items[1].offsetLeft,
    choices: cands.map((c) => { const t = leaves(c.items[0], c.items[0], new Set())[0]; return `${c.items.length} × ${nice(c.items[0])}, first is "${t ? clean(t.el.textContent).slice(0, 26) : ""}"`; }),
    html: document.body.innerHTML, body: { class: document.body.className, style: document.body.getAttribute("style") || "" },
  });
}

// ---- React and TSX: already compiled by the page. Render once, keep the markup it produced
async function renderReact({ code, last }, web) {
  const make = React.createElement;
  const React_ = web ? React : { ...React, createElement: (tag, props, ...kids) => make(tag, /^(iframe|frame|embed)$/.test(tag) ? { ...props, src: undefined } : props, ...kids) };
  const TAGS = { Table: "table", TableHeader: "thead", TableBody: "tbody", TableFooter: "tfoot", TableRow: "tr", TableHead: "th", TableCell: "td", Button: "button", Input: "input", Badge: "span", Link: "a", NavLink: "a", Image: "img", CardTitle: "h3", CardDescription: "p", Avatar: "span", AvatarFallback: "span", Label: "label" };
  const part = (name, mod) => {
    const tag = mod === "next/link" ? "a" : mod === "next/image" ? "img" : TAGS[name];
    return ({ children, className, href, to, src, alt, style, type, placeholder, id, title }) => {
      const p = { className, style, id, title };
      if (tag === "a") p.href = href || to; if (tag === "img") Object.assign(p, { src: src?.src || src, alt }); if (tag === "input") Object.assign(p, { type, placeholder });
      if (tag === "img" || tag === "input") return React.createElement(tag, p);
      return React.createElement(tag || (children == null ? "i" : "div"), p, children);
    };
  };
  const mods = {};
  const require = (m) => m === "react" ? React_ : /^react-dom/.test(m) ? ReactDOM : (mods[m] ||= new Proxy({}, { get: (_, k) => typeof k !== "string" ? undefined : k === "__esModule" ? true : /^[A-Z]/.test(k) || k === "default" ? part(k, m) : /^use/.test(k) ? () => ({}) : (...a) => a.flat(9).filter((x) => typeof x === "string").join(" ") }));
  const module = { exports: {} };
  inline("window.siftlingUI = function (React, require, module, exports) {" + code + (last ? `\n;if(!module.exports.default)try{module.exports.default=${last}}catch{}` : "") + "\n}");
  window.siftlingUI(React_, require, module, module.exports);
  const App = module.exports.default || Object.values(module.exports).find((x) => typeof x === "function");
  if (!App) throw new Error("No component found. Export the component that shows the list.");
  const box = document.body.appendChild(document.createElement("div"));
  let failed = null;
  class Guard extends React.Component { state = {}; static getDerivedStateFromError(e) { failed = e; return { bad: 1 }; } render() { return this.state.bad ? null : this.props.children; } }
  const root = ReactDOM.createRoot(box);
  root.render(React.createElement(Guard, null, React.createElement(App)));
  await new Promise((r) => setTimeout(r, 250));
  if (failed) throw new Error("Your component stopped with: " + failed.message);
  const html = box.innerHTML;
  root.unmount();
  document.body.innerHTML = html;
}

addEventListener("message", (e) => {
  if (e.source !== parent) return;
  const m = e.data || {};
  try {
    if (m.type === "run") { running?.destroy(); running = null; if (m.code) { inline("window.siftlingRun = (() => {" + m.code + "\nreturn siftling; })()"); running = window.siftlingRun(m.opts); }
      requestAnimationFrame(() => post({ type: "size", h: document.body.getBoundingClientRect().bottom + scrollY + parseFloat(getComputedStyle(document.body).marginBottom) })); }
    if (m.type === "act") {
      const el = document.querySelectorAll(m.sel)[m.n || 0];
      if (el && m.do === "click") el.click();
      if (el && m.do === "value") { el.value = m.value; el.dispatchEvent(new Event(el.localName === "select" ? "change" : "input")); }
      if (el && m.do === "show") { const b = el.getBoundingClientRect(); if (b.bottom > innerHeight || b.top < 0) scrollBy({ top: b.bottom - innerHeight + 16, behavior: "smooth" }); }
      const r = el && el.getBoundingClientRect();
      post({ type: "acted", id: m.id, rect: r ? { x: r.x, y: r.y, w: r.width, h: r.height } : null });
    }
    if (m.type === "choose" && cands[m.i]) choose(m.i);
  } catch (err) { post({ type: "error", text: String(err.message || err) }); }
});
addEventListener("click", (e) => { if (e.target.closest?.("a[href]")) e.preventDefault(); }, true);
addEventListener("submit", (e) => e.preventDefault(), true);
let hid = false;
addEventListener("error", (e) => { if (e.target?.localName === "img") { e.target.dataset.siftlingGone = ""; if (!hid) { hid = true; post({ type: "images" }); } } }, true);

addEventListener("DOMContentLoaded", async () => {
  const job = JSON.parse(document.getElementById("siftling-job").textContent);
  document.getElementById("siftling-job").remove();
  try {
    if (job.scan) { scan(); const c = cands[0]; const f = c ? rawFields(c.items).filter((x) => x.kinds > 1) : []; return post({ type: "scanned", n: c ? c.items.length : 0, thing: c && thing(c.items), fit: c ? c.fit : 0, full: f.filter((x) => x.some.length >= c.items.length * 0.9).length, all: f.length }); }
    if (job.react) await renderReact(job.react, job.web);
    if (job.tailwind) {
      for (let i = 0; i < 60 && ![...document.querySelectorAll("style")].some((x) => /tailwindcss v\d/.test(x.textContent)); i++) await new Promise((r) => setTimeout(r, 40));
    }
    await new Promise((r) => setTimeout(r, 120));
    scan();
    if (!cands.length) return post({ type: "none" });
    choose(0);
  } catch (err) { post({ type: "error", text: String(err.message || err) }); }
});
})();
