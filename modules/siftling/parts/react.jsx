function useRows(data = [], opts) {
  const [state, setState] = useState({ query: "", sort: opts.start || "", picks: {}, page: 1 });
  const view = useMemo(() => runList(data, (row, f) => String(row[f.key] ?? ""), opts, state), [data, opts, state]);
  const set = (patch) => setState((old) => ({ ...old, page: 1, ...patch }));
  //#if heads
  const sortBy = (key) => set({ sort: key + (state.sort === key + ":asc" ? ":desc" : ":asc") });
  const ariaSort = (key) => ({ [key + ":asc"]: "ascending", [key + ":desc"]: "descending" })[state.sort] || "none";
  return { ...view, data, opts, state, set, sortBy, ariaSort };
  //#end
  //#if noheads
  return { ...view, data, opts, state, set };
  //#end
}

function RowsBar({ list }) {
  const { data, opts, state, set } = list;
  return (
    <div className="siftling-bar" role="search">
      //#if search
      <input
        className="siftling-field" type="search" aria-label="Search" placeholder={`Search ${data.length} items`}
        value={state.query} onChange={(e) => set({ query: e.target.value })}
      />
      //#end
      //#if filter
      {opts.fields.filter((f) => f.filter).map((f) => (
        <select
          key={f.key} className="siftling-field" aria-label={`Filter by ${f.label}`}
          value={state.picks[f.key] || ""} onChange={(e) => set({ picks: { ...state.picks, [f.key]: e.target.value } })}
        >
          <option value="">{f.label}: all</option>
          {choices(data.map((row) => String(row[f.key] ?? ""))).map((v) => <option key={v}>{v}</option>)}
        </select>
      ))}
      //#end
      //#if menu
      <select className="siftling-field" aria-label="Sort" value={state.sort} onChange={(e) => set({ sort: e.target.value })}>
        <option value="">Original order</option>
        {sortChoices(opts.fields).map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
      </select>
      //#end
      <span className="siftling-count" role="status">{countText(list)}</span>
    </div>
  );
}

function RowsEnd({ list }) {
  const { page, pages, total, set } = list;
  return (
    <div className="siftling-end">
      //#if empty
      {!total && (
        <p className="siftling-none">
          Nothing matches.{" "}
          <button type="button" className="siftling-button" onClick={() => set({ query: "", picks: {} })}>Clear</button>
        </p>
      )}
      //#end
      //#if more
      {page < pages && (
        <div className="siftling-pages">
          <button type="button" className="siftling-button" onClick={() => set({ page: page + 1 })}>Load more</button>
        </div>
      )}
      //#end
      //#if numbers
      {pages > 1 && (
        <nav className="siftling-pages" aria-label="Pages">
          <button type="button" className="siftling-button" aria-label="Previous page" disabled={page === 1} onClick={() => set({ page: page - 1 })}>‹</button>
          {pageNumbers(page, pages).map((n, i) => n === "…" ? <span key={"gap" + i}>…</span> : (
            <button key={n} type="button" className="siftling-button" aria-label={`Page ${n}`} aria-current={n === page ? "page" : undefined} onClick={() => set({ page: n })}>{n}</button>
          ))}
          <button type="button" className="siftling-button" aria-label="Next page" disabled={page === pages} onClick={() => set({ page: page + 1 })}>›</button>
        </nav>
      )}
      //#end
    </div>
  );
}
