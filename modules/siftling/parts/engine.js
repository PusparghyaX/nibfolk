// Finds the element the controls sit around, so they never land inside a scroller or a flex row.
function findHost(list) {
  let host = list.closest("table") || list;
  while (host !== document.body && host.parentElement !== document.body) {
    const box = host.parentElement;
    if (!/auto|scroll|hidden|clip/.test(getComputedStyle(box).overflowX) || box.children.length > 1) break;
    host = box;
  }
  if (host === document.body) return { host, wrap: null };
  const outer = getComputedStyle(host.parentElement);
  const inRow = (/flex/.test(outer.display) && !/column/.test(outer.flexDirection)) || /grid/.test(outer.display);
  if (!inRow) return { host, wrap: null };
  const own = getComputedStyle(host);
  return { host, wrap: { flex: own.flexGrow + " 1 " + host.offsetWidth + "px", gridArea: own.gridArea, minWidth: "0", maxWidth: "100%" } };
}

function siftling(opts) {
  const list = document.querySelector(opts.list);
  if (!list) return console.warn("SIFTLING: nothing on this page matches " + opts.list);
  const undo = [];
  const make = (tag, props, ...kids) => {
    const el = Object.assign(document.createElement(tag), props);
    el.append(...kids);
    return el;
  };
  const style = make("style", {}, opts.css);
  document.head.append(style);

  // Each item keeps its own element, so its links, buttons and listeners go on working.
  const text = (el, f) => {
    const at = f.at ? el.querySelector(f.at) : el;
    if (!at) return "";
    const raw = f.own ? [...at.childNodes].filter((n) => n.nodeType === 3).map((n) => n.data).join(" ") : at.textContent;
    return raw.replace(/\s+/g, " ").trim();
  };
  const items = [...list.children].filter((el) => el.matches(opts.item)).filter((_, i) => !(opts.skip || []).includes(i));
  const rows = items.map((el) => ({ el, text: Object.fromEntries(opts.fields.map((f) => [f.key, text(el, f)])) }));
  const read = (row, f) => row.text[f.key];
  const mark = document.createComment("siftling");
  list.insertBefore(mark, items[0] || null);

  const state = { query: "", sort: opts.start || "", picks: {}, page: 1 };
  const set = (patch) => { Object.assign(state, { page: 1 }, patch); draw(); };

  const bar = make("div", { className: "siftling-bar", role: "search" });
  //#if search
  const search = make("input", {
    className: "siftling-field", type: "search", ariaLabel: "Search", placeholder: "Search " + rows.length + " items",
    oninput: () => set({ query: search.value }),
  });
  bar.append(search);
  //#end
  //#if filter
  const picks = opts.fields.filter((f) => f.filter).map((f) => {
    const pick = make("select", { className: "siftling-field", ariaLabel: "Filter by " + f.label }, new Option(f.label + ": all", ""));
    pick.append(...choices(rows.map((row) => read(row, f))).map((v) => new Option(v, v)));
    pick.onchange = () => set({ picks: { ...state.picks, [f.key]: pick.value } });
    bar.append(pick);
    return pick;
  });
  //#end
  //#if menu
  const order = make("select", { className: "siftling-field", ariaLabel: "Sort" }, new Option("Original order", ""));
  order.append(...sortChoices(opts.fields).map((c) => new Option(c.label, c.value)));
  order.onchange = () => set({ sort: order.value });
  bar.append(order);
  //#end
  //#if heads
  const heads = opts.fields.filter((f) => f.sort && f.th != null).map((f) => {
    const th = list.closest("table").rows[opts.headRow || 0].cells[f.th];
    const button = make("button", { type: "button", className: "siftling-head" }, ...th.childNodes);
    button.onclick = () => set({ sort: f.key + (state.sort === f.key + ":asc" ? ":desc" : ":asc") });
    th.append(button);
    undo.push(() => { th.append(...button.childNodes); button.remove(); th.removeAttribute("aria-sort"); });
    return { th, key: f.key };
  });
  //#end
  const count = make("span", { className: "siftling-count", role: "status" });
  bar.append(count);

  const end = make("div", { className: "siftling-end" });
  const { host, wrap } = findHost(list);
  if (host === document.body) {
    mark.before(bar);
    mark.after(end);
  } else if (wrap) {
    const box = make("div", { className: "siftling-wrap" });
    Object.assign(box.style, wrap);
    host.before(box);
    box.append(bar, host, end);
    undo.push(() => box.replaceWith(host));
  } else {
    host.before(bar);
    host.after(end);
  }

  function draw() {
    const view = runList(rows, read, opts, state);
    items.forEach((el) => el.remove());
    view.rows.forEach((row) => list.insertBefore(row.el, mark));
    count.textContent = countText(view);
    end.replaceChildren();
    //#if menu
    order.value = state.sort;
    //#end
    //#if heads
    heads.forEach(({ th, key }) => {
      th.setAttribute("aria-sort", { [key + ":asc"]: "ascending", [key + ":desc"]: "descending" }[state.sort] || "none");
    });
    //#end
    //#if empty
    if (!view.total) {
      const clear = make("button", { type: "button", className: "siftling-button" }, "Clear");
      clear.onclick = () => {
        //#if search
        search.value = "";
        //#end
        //#if filter
        picks.forEach((pick) => (pick.value = ""));
        //#end
        set({ query: "", picks: {} });
      };
      end.append(make("p", { className: "siftling-none" }, "Nothing matches. ", clear));
    }
    //#end
    //#if more
    if (view.page < view.pages) {
      const more = make("button", { type: "button", className: "siftling-button" }, "Load more");
      more.onclick = () => { set({ page: view.page + 1 }); end.querySelector("button")?.focus({ preventScroll: true }); };
      end.append(make("div", { className: "siftling-pages" }, more));
    }
    //#end
    //#if numbers
    if (view.pages > 1) {
      const go = (page, label, name) => {
        const button = make("button", { type: "button", className: "siftling-button", ariaLabel: name || "Page " + page, disabled: page < 1 || page > view.pages }, label);
        if (!name && page === view.page) button.setAttribute("aria-current", "page");
        button.onclick = () => {
          set({ page });
          [...end.querySelectorAll("button")].find((b) => b.ariaLabel === button.ariaLabel && !b.disabled)?.focus({ preventScroll: true });
          if (bar.getBoundingClientRect().top < 0) bar.scrollIntoView();
        };
        return button;
      };
      end.append(make("nav", { className: "siftling-pages", ariaLabel: "Pages" },
        go(view.page - 1, "‹", "Previous page"),
        ...pageNumbers(view.page, view.pages).map((n) => (n === "…" ? make("span", {}, n) : go(n, String(n)))),
        go(view.page + 1, "›", "Next page")));
    }
    //#end
  }
  draw();

  return {
    // Puts the page back exactly as it was. Call it, then siftling(...) again, after you add or remove items.
    destroy() {
      items.forEach((el) => list.insertBefore(el, mark));
      undo.forEach((fn) => fn());
      [bar, end, mark, style].forEach((el) => el.remove());
    },
  };
}
