// Turns the pasted markup plus the chosen features into code. Pure functions, no page access.
const parts = {};
// The code people take away lives in ./parts as ordinary files, so it can be read and tested on its own.
export async function loadParts() {
  const files = { core: "core.js", engine: "engine.js", react: "react.jsx", vueBar: "vue-bar.html", vueEnd: "vue-end.html", css: "controls.css", harness: "harness.js", grab: "grab.js" };
  await Promise.all(Object.entries(files).map(async ([key, file]) => {
    const response = await fetch(new URL("./parts/" + file, import.meta.url));
    if (!response.ok) throw Error("Could not load " + file);
    parts[key] = (await response.text()).trim();
  }));
  return parts;
}
const squash = (s) => s.replace(/\s+/g, " ").trim();
const js = JSON.stringify;
const lit = (v) => Array.isArray(v) ? "[" + v.map(lit).join(", ") + "]" : v && typeof v === "object"
  ? "{ " + Object.entries(v).map(([k, x]) => (/^[A-Za-z_$][\w$]*$/.test(k) ? k : js(k)) + ": " + lit(x)).join(", ") + " }" : js(v);

// Keeps the lines between //#if x and //#end only when x is on.
function cut(src, on) {
  const open = [];
  return src.split("\n").filter((line) => {
    const m = line.match(/^\s*\/\/#(if (\w+)|end)$/);
    if (m) m[2] ? open.push(!!on[m[2]]) : open.pop();
    return !m && open.every(Boolean);
  }).join("\n");
}
const indent = (s, n) => s.split("\n").map((l) => (l ? " ".repeat(n) + l : l)).join("\n");

export function flagsOf(M, S) {
  const F = M.fields, sort = S.on.sort && F.some((f) => f.sort), filter = S.on.filter && F.some((f) => f.filter);
  const heads = sort && F.some((f) => f.sort && f.th != null);
  const f = { search: S.on.search && F.some((f) => f.search), sort, filter, heads, noheads: !heads, menu: sort && (!heads || F.some((f) => f.sort && f.th == null)), more: S.on.page && S.more, numbers: S.on.page && !S.more };
  f.empty = f.search || f.filter;
  f.any = f.search || f.sort || f.filter || S.on.page;
  return f;
}
export function optsOf(M, S, on, forDom) {
  const o = {};
  if (forDom) { o.list = M.list; o.item = M.item; if (M.skip?.length) o.skip = M.skip; if (on.heads && M.headRow) o.headRow = M.headRow; }
  if (S.on.page) { o.pageSize = S.size; if (S.more) o.more = true; }
  if (on.sort && S.start && M.fields.some((f) => f.sort && f.key === S.start.split(":")[0])) o.start = S.start;
  o.fields = M.fields.filter((f) => (on.search && f.search) || (on.sort && f.sort) || (on.filter && f.filter)).map((f) => {
    const x = { key: f.key, label: f.label, type: f.type };
    if (forDom) { x.at = f.at; if (f.own) x.own = true; if (on.heads && f.th != null && f.sort) x.th = f.th; }
    for (const k of ["search", "sort", "filter"]) if (on[k] && f[k]) x[k] = true;
    return x;
  });
  return o;
}
export const cssOf = (M) => parts.css.replace(/\b(INK|BG|LINE|ONACC|ACCENT|RADIUS)\b/g, (k) => ({ INK: M.look.ink, BG: M.look.bg, LINE: M.look.line, ACCENT: M.look.accent, ONACC: M.look.onacc, RADIUS: M.look.radius }[k]));
const optsText = (o, pad = "  ") => "{\n" + Object.entries(o).map(([k, v]) => pad + k + ": " + (k === "fields" ? "[\n" + v.map((f) => pad + "  " + lit(f) + ",\n").join("") + pad + "]" : lit(v)) + ",\n").join("");
export const engineOf = (on) => cut(parts.core + "\n\n" + parts.engine, on);

// Plain ASCII, so it survives a page that never says which charset it uses.
const ascii = (s) => s.replace(/[^\x00-\x7f]/g, (c) => "\\u" + c.charCodeAt(0).toString(16).padStart(4, "0"));
function scriptTag(M, S, on) {
  return ascii(`<script>
(() => {
${engineOf(on)}

siftling(${optsText(optsOf(M, S, on, true))}  css: \`
${indent(cssOf(M), 4)}
  \`,
});
})();
<\/script>`);
}
const TWTAG = '<script src="https://cdn.jsdelivr.net/npm/@tailwindcss/browser@4.1.13/dist/index.global.js"><\/script>';

function htmlPage(M, S, on) {
  const tag = scriptTag(M, S, on);
  let src = S.jsx ? M.html.replace(/ data-siftling-gone=""/g, "") : S.html;
  if (/<\/body>/i.test(src)) return src.replace(/<\/body>(?![\s\S]*<\/body>)/i, () => tag + "\n</body>");
  if (/<html|<body/i.test(src)) return src + "\n" + tag;
  return `<!DOCTYPE html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>${pascal(M).replace(/([a-z])([A-Z])/g, "$1 $2")}</title>\n${S.tailwind ? TWTAG + "\n" : ""}</head>\n<body>\n${src}\n\n${tag}\n</body>\n</html>`;
}
export function pascal(M) {
  const c = (M.list.match(/[.#]([A-Za-z][\w-]*)[^.#]*$/) || [])[1] || "item-list";
  const s = c.split(/[-_]+/).filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1)).join("");
  return s + (/list|grid|table|cards/i.test(s) ? "" : "List");
}

// ---- markup to JSX or a Vue template
const VOID = new Set("area base br col embed hr img input link meta source track wbr".split(" "));
const INLINE = new Set("a abbr b bdi button code em i img input kbd label mark output q s samp select small span strong sub sup svg time u var".split(" "));
const BOOL = new Set("disabled checked selected readonly required multiple hidden autofocus controls loop muted autoplay open novalidate allowfullscreen playsinline".split(" "));
const REACT = { class: "className", for: "htmlFor", tabindex: "tabIndex", colspan: "colSpan", rowspan: "rowSpan", maxlength: "maxLength", minlength: "minLength", readonly: "readOnly", srcset: "srcSet", crossorigin: "crossOrigin", autocomplete: "autoComplete", autofocus: "autoFocus", autoplay: "autoPlay", playsinline: "playsInline", datetime: "dateTime", contenteditable: "contentEditable", novalidate: "noValidate", allowfullscreen: "allowFullScreen", frameborder: "frameBorder", enctype: "encType", usemap: "useMap", inputmode: "inputMode", spellcheck: "spellCheck", referrerpolicy: "referrerPolicy", fetchpriority: "fetchPriority", "xlink:href": "xlinkHref", cellpadding: "cellPadding", cellspacing: "cellSpacing", bgcolor: "bgcolor" };
const styleObj = (css) => Object.fromEntries((css || "").split(/;(?![^(]*\))/).map((d) => d.match(/^\s*([\w-]+)\s*:\s*([\s\S]+?)\s*$/)).filter(Boolean).map(([, k, v]) => [k.startsWith("--") ? k : k.replace(/^-ms-/, "ms-").replace(/-([a-z])/g, (_, c) => c.toUpperCase()), v]));

// Children that matter, each with a flag for "there was a space before this".
function kidsOf(n) {
  const out = []; let sp = false;
  for (const c of n.childNodes) {
    if (c.nodeType === 3) {
      if (!c.data.trim()) { sp = sp || !!c.data; continue; }
      out.push({ n: c, sp: sp || /^\s/.test(c.data) }); sp = /\s$/.test(c.data);
    } else if (c.nodeType === 1 && !/^(script|noscript)$/.test(c.localName)) { out.push({ n: c, sp }); sp = false; }
  }
  if (out[0]) out[0].sp = false;
  return out;
}
function likeness(a, b) {
  if (a.nodeType !== b.nodeType) return 0;
  if (a.nodeType === 3) return 1;
  if (a.localName !== b.localName) return 0;
  const x = new Set(a.classList), y = [...b.classList], hit = y.filter((c) => x.has(c)).length;
  return 1 + (x.size + y.length ? hit / (x.size + y.length - hit) : 1);
}
// Lines up the children of every item, so a badge only some cards have becomes one optional slot.
function align(lists) {
  let slots = [];
  lists.forEach((ks, i) => {
    if (!ks) return;
    const m = slots.length, n = ks.length, D = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
    for (let a = m - 1; a >= 0; a--) for (let b = n - 1; b >= 0; b--) {
      const s = likeness(slots[a].rep, ks[b].n);
      D[a][b] = Math.max(D[a + 1][b], D[a][b + 1], s ? s + D[a + 1][b + 1] : 0);
    }
    const next = []; let a = 0, b = 0;
    const fresh = (k) => { const at = Array(lists.length).fill(null); at[i] = k.n; return { rep: k.n, at, sp: k.sp }; };
    while (a < m || b < n) {
      const s = a < m && b < n ? likeness(slots[a].rep, ks[b].n) : 0;
      if (s && D[a][b] === s + D[a + 1][b + 1]) { slots[a].at[i] = ks[b].n; slots[a].sp ||= ks[b].sp; next.push(slots[a]); a++; b++; }
      else if (b >= n || (a < m && D[a][b] === D[a + 1][b])) next.push(slots[a++]);
      else next.push(fresh(ks[b++]));
    }
    slots = next;
  });
  return slots;
}

function component(M, S, on, kind) {
  const R = kind === "react";
  const body = new DOMParser().parseFromString("<body>" + M.html, "text/html").body;
  let list = body; for (const i of M.path) list = list.children[i];
  let host = list; for (let i = 0; i < M.up; i++) host = host.parentElement;
  const items = M.picks.map((i) => list.children[i]), table = list.closest("table");
  const used = new Map(), left = { handlers: 0, scripts: body.querySelectorAll("script").length }, styles = [];
  const names = new Set(["key", ...M.fields.map((f) => f.key)]);
  M.fields.forEach((f) => { if ((on.search && f.search) || (on.sort && f.sort) || (on.filter && f.filter)) used.set(f.key, f.vals.map((v) => v ?? undefined)); });

  const same = (a, b) => a.every((x, i) => js(x ?? "") === js(b[i] ?? ""));
  const put = (vals, hint) => {
    for (const [k, v] of used) if (same(v, vals)) return "row." + k;
    const f = M.fields.find((f) => same(f.vals, vals));
    let key = f ? f.key : hint, n = 2;
    if (!f) { while (names.has(key)) key = hint + n++; names.add(key); }
    used.set(key, vals);
    return "row." + key;
  };
  const hintOf = (n, fallback) => { const c = [...(n.classList || [])].find((c) => /^[A-Za-z][a-zA-Z_-]*$/.test(c)); return c && !S.tailwind ? c.split(/[-_]+/).filter(Boolean).map((w, i) => (i ? w[0].toUpperCase() + w.slice(1) : w.toLowerCase())).join("") : fallback; };

  function attrs(ns) {
    const some = ns.filter(Boolean), node = some[0], out = [];
    const all = new Set(some.flatMap((n) => [...n.attributes].map((a) => a.name)));
    for (const name of all) {
      if (/^on/.test(name)) { left.handlers++; continue; }
      if (!/^[A-Za-z_][\w-]*$/.test(name) && name !== "xlink:href") continue;
      if (name === "data-siftling-gone" || name === "xmlns") continue;
      const vals = ns.map((n) => (n && n.hasAttribute(name) ? n.getAttribute(name) : undefined));
      const fixed = some.every((n) => n.getAttribute(name) === some[0].getAttribute(name));
      let as = name;
      if (R) {
        as = REACT[name] || (node.namespaceURI.endsWith("svg") && !/^(aria|data)-/.test(name) ? name.replace(/-([a-z])/g, (_, c) => c.toUpperCase()) : name);
        if (node.localName === "input" && name === "value") as = "defaultValue";
        if (node.localName === "input" && name === "checked") as = "defaultChecked";
        if (node.localName === "option" && name === "selected") continue;
      }
      if (BOOL.has(name)) {
        if (fixed) out.push(as);
        else { const v = put(ns.map((n) => (n ? n.hasAttribute(name) : undefined)), name); out.push(R ? `${as}={${v}}` : `:${as}="${v}"`); }
      } else if (name === "style" && R) {
        out.push(fixed ? `style={${lit(styleObj(vals.find((v) => v != null)))}}` : `style={${put(vals.map((v) => (v == null ? undefined : styleObj(v))), "style")}}`);
      } else if (fixed) {
        const v = vals.find((v) => v != null);
        out.push(R ? (/["&\n\\{}]/.test(v) ? `${as}={${js(v)}}` : `${as}="${v}"`) : `${as}="${v.replace(/&/g, "&amp;").replace(/"/g, "&quot;")}"`);
      } else {
        const v = put(vals, { class: "className", src: "image", href: "link", datetime: "dateTime" }[name] || name.replace(/-(\w)/g, (_, c) => c.toUpperCase()));
        out.push(R ? `${as}={${v}}` : `:${as}="${v}"`);
      }
    }
    return out;
  }
  const say = (t) => R ? (/[{}<>&]/.test(t) ? `{${js(t)}}` : t) : t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/\{\{/g, '{{ "{{" }}');
  const SPACE = R ? '{" "}' : '{{ " " }}';

  // ns holds the matching node from every item, or one node for markup outside the list.
  function emit(ns, parentHint) {
    const some = ns.filter(Boolean), node = some[0];
    if (node.nodeType === 3) {
      const vals = ns.map((n) => (n ? squash(n.data) : undefined));
      const seen = vals.filter((v) => v != null);
      if (seen.every((v) => v === seen[0])) return [say(seen[0])];
      const v = put(vals, parentHint || "text");
      return [R ? `{${v}}` : `{{ ${v} }}`];
    }
    const tag = node.localName === "foreignobject" ? "foreignObject" : node.tagName === node.tagName.toUpperCase() ? node.localName : node.tagName;
    if (tag === "style") {
      if (!R) { styles.push(node.textContent.trim()); return []; }
      return ["<style>{`", ...node.textContent.trim().replace(/[\\`]|\$\{/g, "\\$&").split("\n").map((l) => l.replace(/^ {0,2}/, "")), "`}</style>"];
    }
    const at = attrs(ns), single = ns.length === 1 && !items.includes(node);
    let lines = [];
    const headField = on.heads && table && node.localName === "th" && single && node.closest("table") === table && node.parentElement === table.rows[M.headRow] && M.fields.find((f) => f.sort && f.th === node.cellIndex);
    if (items.includes(node)) at.unshift(R ? "key={row.key}" : ':key="row.key"');
    if (headField) at.push(R ? `aria-sort={list.ariaSort("${headField.key}")}` : `:aria-sort="ariaSort('${headField.key}')"`);
    if (/^(textarea)$/.test(tag)) { if (R) { if (node.value) at.push(`defaultValue={${js(node.value)}}`); return [open(tag, at, true)]; } }
    if (tag === "pre" && single) return [open(tag, at) + (R ? `{${js(node.textContent)}}` : say(node.textContent)) + "</pre>"];
    lines = node === list ? listKids(node) : emitKids(ns);
    if (headField) lines = [R ? `<button type="button" className="siftling-head" onClick={() => list.sortBy("${headField.key}")}>` : `<button type="button" class="siftling-head" @click="sortBy('${headField.key}')">`, ...lines.map((l) => "  " + l), "</button>"].reduce((a, l, i, all) => (all.length === 3 ? [all[0] + all[1].trim() + all[2]] : all), []);
    if (VOID.has(tag) || (!lines.length && (R || node.namespaceURI.endsWith("svg")))) return [open(tag, at, true)];
    if (!lines.length) return [open(tag, at) + `</${tag}>`];
    const head = open(tag, at);
    if (lines.length === 1 && head.length + lines[0].length < 130) return [head + lines[0] + `</${tag}>`];
    return [head, ...lines.map((l) => "  " + l), `</${tag}>`];
  }
  const open = (tag, at, close) => "<" + [tag, ...at].join(" ") + (close ? " />" : ">");

  function emitKids(ns) {
    const slots = align(ns.map((n) => n && kidsOf(n)));
    const out = [], parent = ns.find(Boolean);
    const flat = !/^(table|thead|tbody|tfoot|tr|ul|ol|select|svg|g)$/.test(parent.localName);
    slots.forEach((s, i) => {
      const inline = (n) => n.nodeType === 3 || INLINE.has(n.localName);
      if (i && s.sp && flat && inline(s.rep) && inline(slots[i - 1].rep)) out.push(SPACE);
      const gone = ns.some((n, j) => n && !s.at[j]);
      let lines = emit(s.at, slots.length === 1 ? hintOf(parent, "text") : undefined);
      if (!lines.length) return;
      if (gone) {
        const has = put(ns.map((n, j) => (n ? !!s.at[j] : undefined)), "has" + ((h) => h[0].toUpperCase() + h.slice(1))(hintOf(s.rep, s.rep.localName || "text")));
        lines = R ? (s.rep.nodeType === 3 ? [`{${has} && ${lines[0].startsWith("{") ? lines[0].slice(1, -1) : js(lines[0])}}`] : [`{${has} && (`, ...lines.map((l) => "  " + l), ")}"])
          : s.rep.nodeType === 3 ? [`<template v-if="${has}">${lines[0]}</template>`] : [lines[0].replace(/^<[\w-]+/, (m) => `${m} v-if="${has}"`), ...lines.slice(1)];
      }
      if (ns.length === 1 && s.rep === host && host !== list.ownerDocument.body) lines = around(lines);
      out.push(...lines);
    });
    return out;
  }
  const bar = () => (R ? ["<RowsBar list={list} />"] : cut(parts.vueBar, on).split("\n"));
  const end = () => (R ? ["<RowsEnd list={list} />"] : cut(parts.vueEnd, on).split("\n"));
  const around = (lines) => {
    if (!M.wrap) return [...bar(), ...lines, ...end()];
    const css = Object.entries(M.wrap).filter(([k, v]) => !(k === "gridArea" && /^auto/.test(v)));
    const st = R ? `style={${lit(Object.fromEntries(css))}}` : `style="${css.map(([k, v]) => k.replace(/[A-Z]/g, (c) => "-" + c.toLowerCase()) + ": " + v).join("; ")}"`;
    return [`<div ${R ? "className" : "class"}="siftling-wrap" ${st}>`, ...[...bar(), ...lines, ...end()].map((l) => "  " + l), "</div>"];
  };
  function listKids(node) {
    const out = []; let done = false;
    for (const k of kidsOf(node)) {
      if (!items.includes(k.n)) { out.push(...emit([k.n])); continue; }
      if (done) continue;
      done = true;
      const item = emit(items);
      const rows = R ? ["{list.rows.map((row) => (", ...item.map((l) => "  " + l), "))}"] : [item[0].replace(/^<[\w-]+/, (m) => `${m} v-for="row in list.rows"`), ...item.slice(1)];
      out.push(...(node === body ? [...bar(), ...rows, ...end()] : rows));
    }
    return out;
  }

  let markup = body === list ? listKids(body) : emitKids([body]);
  if (M.body.class || M.body.style) {
    const at = [M.body.class && `${R ? "className" : "class"}="${M.body.class.replace(/"/g, "&quot;")}"`, M.body.style && (R ? `style={${lit(styleObj(M.body.style))}}` : `style="${M.body.style.replace(/"/g, "&quot;")}"`)].filter(Boolean).join(" ");
    markup = [`<div ${at}>`, ...markup.map((l) => "  " + l), "</div>"];
  }
  const headCss = S.jsx ? [] : [...new DOMParser().parseFromString(S.html, "text/html").head.querySelectorAll("style")].map((s) => s.textContent.trim());
  const data = items.map((_, i) => { const row = { key: i + 1 }; for (const [k, v] of used) if (v[i] !== undefined) row[k] = v[i]; return row; });
  const items$ = "[\n" + data.map((r) => "  " + lit(r) + ",").join("\n") + "\n]";
  const core = cut(parts.core, on), opts = "const opts = " + optsText(optsOf(M, S, on, false)) + "};", name = pascal(M);
  const allCss = [...headCss, cssOf(M)].join("\n\n");
  M.left = left;

  if (R) return `import { useMemo, useState } from "react";

// Read from the UI you pasted. Pass your own array as <${name} items={...} /> when you have live data.
const sample = ${items$};

${opts}

export default function ${name}({ items = sample }) {
  const list = useRows(items, opts);
  return (
    <>
      <style>{css}</style>
${markup.map((l) => (l ? "      " + l : l)).join("\n")}
    </>
  );
}

${cut(parts.react, on)}

${core}

const css = \`
${allCss.replace(/[\\`]|\$\{/g, "\\$&")}
\`;
`;
  return `<script setup>
import { computed, reactive, watch } from "vue";

// Read from the UI you pasted. Pass your own array as :items="..." when you have live data.
const props = defineProps({ items: { type: Array, default: null } });
const sample = ${items$};
const items = computed(() => props.items || sample);

${opts}

const state = reactive({ query: "", sort: opts.start || "", picks: {}, page: 1 });
watch(() => [state.query, state.sort, JSON.stringify(state.picks)], () => (state.page = 1));
const list = computed(() => runList(items.value, (row, f) => String(row[f.key] ?? ""), opts, state));
${on.empty ? "const clear = () => { state.query = \"\"; state.picks = {}; };\n" : ""}${on.heads ? `const sortBy = (key) => (state.sort = key + (state.sort === key + ":asc" ? ":desc" : ":asc"));
const ariaSort = (key) => ({ [key + ":asc"]: "ascending", [key + ":desc"]: "descending" })[state.sort] || "none";
` : ""}
${core}
<\/script>

<template>
${indent(markup.join("\n"), 2)}
</template>

<style>
${[...styles, allCss].join("\n\n")}
</style>
`;
}

function reactHook(M, S, on) {
  const o = optsOf(M, S, on, false);
  return `import { useMemo, useState } from "react";

// Keep your own component. Three changes:
//
//   const list = useRows(yourItems, opts);
//
//   <style>{css}</style>
//   <RowsBar list={list} />
//   {list.rows.map((item) => <YourCard key={item.id} {...item} />)}
//   <RowsEnd list={list} />
//
// Each "key" below must be the property name on your items.
export ${"const opts = " + optsText(o) + "};"}

export ${cut(parts.react, on).replace(/\nfunction Rows/g, "\nexport function Rows")}

${cut(parts.core, on)}

export const css = \`
${cssOf(M)}
\`;
`;
}

export const OUTPUTS = {
  html: ["HTML page", "siftling-page.html", htmlPage, "Your markup, untouched, with one script added at the end. Open it in a browser and it works."],
  script: ["Script tag for my page", "siftling-script.html", scriptTag, "Paste it just before </body> on the page that already has this markup."],
  react: ["React component", "", (M, S, on) => component(M, S, on, "react"), "Your markup as a component, with the values pulled out into an array you can replace."],
  hook: ["React hook, keep my JSX", "useRows.jsx", reactHook, "For a component you want to leave alone. The steps are in the comment at the top."],
  vue: ["Vue component", "", (M, S, on) => component(M, S, on, "vue"), "Your markup as a Vue 3 component, with the values pulled out into an array you can replace."],
};
