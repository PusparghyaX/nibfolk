import { pref } from "../../core/storage.js";
import { jobs, formats, estimate, commands } from "./engine.mjs";
const $ = (id) => document.getElementById(id);
const fmt = (n) => n.toLocaleString("en-US");
const gb = (n) => n.toFixed(2);
const speed = (n) => (n < 10 ? n.toFixed(1) : Math.round(n));
const title = (t) =>
  t === "small/edge" ? "Small / edge" : t[0].toUpperCase() + t.slice(1);
const add = (parent, tag, text, cls = "") => {
  const node = document.createElement(tag);
  node.textContent = text;
  node.className = cls;
  parent.append(node);
  return node;
};
const fields = ["kind", "ram", "cores", "chip", "vram", "bw", "reserve"];
const defaults = { cpu: [50, 4], shared: [100, 4], gpu: [360, 1] };
const questions = {
  coding: "Remove duplicates in Python while preserving order.",
  chat: "Explain caching in one sentence.",
  reasoning: "Two people each do 3 tasks per hour. How long for 24 tasks?",
  vision: "Describe a photo of a bicycle beside a wall.",
  embeddings: "Embed the phrase “a blue bicycle”.",
  "small/edge": "Summarize a release delayed for testing until Monday.",
};
export function fitter(goLean) {
  let catalog,
    hw,
    chosen,
    doc = null,
    job = "coding",
    quant = "Q4",
    started = false,
    scanId = 0;
  const form = $("hardware"),
    results = $("fitResults");
  function advise() {
    const gpu = $("kind").value === "gpu";
    $("vfield").hidden = !gpu;
    $("ram").required = !gpu;
    $("ram").placeholder = gpu ? "Optional" : "";
    $("vram").required = gpu;
    $("vram").disabled = !gpu;
    $("advice").textContent =
      "Confirm actual RAM. Browser hints may be rounded or capped. Check " +
      (gpu
        ? "VRAM and GPU bandwidth. Reserve applies to VRAM."
        : "memory bandwidth. Reserve applies to RAM.") +
      " Bandwidth is an editable assumption.";
  }
  function fill(o) {
    for (const f of fields)
      $(f).value = f === "vram" && !o[f] ? "" : (o[f] ?? "");
    advise();
  }
  let saved = null,
    baseline = {},
    latest = {},
    cycle = 0,
    loading,
    dirty = false;
  const labels = { ram: "RAM hint (GB)", cores: "Logical cores", chip: "GPU" };
  function differences() {
    return Object.keys(labels).filter(
      (k) => latest[k] && baseline[k] && latest[k] !== baseline[k],
    );
  }
  function notice() {
    const changed = differences();
    $("detected").hidden = !saved || !changed.length || !form.hidden;
    $("changeText").textContent = changed
      .map((k) => labels[k] + " " + baseline[k] + " → " + latest[k])
      .join(" · ");
  }
  const auto = $("autoFit");
  const appleProfiles = {
    m1pro: {chip: "Apple M1 Pro", bw: 200},
    m4: {chip: "Apple M4", bw: 120},
    m5: {chip: "Apple M5", bw: 153},
  };
  function profileFor(chip) {
    return Object.values(appleProfiles).find(p =>
      p.chip.toLowerCase() === chip.trim().replace(/^(?:apple\s+)?(?=m\d)/i, "Apple ").toLowerCase());
  }
  let pickedChip = "";
  function chipOptions() {
    const generic = latest.chip === "Apple GPU" || (!latest.chip && /Mac/.test(navigator.platform));
    $("appleChoice").hidden = !generic || !form.hidden || !!profileFor(saved?.chip || "");
    for (const b of $("appleOptions").children)
      b.setAttribute("aria-pressed", b.dataset.chip === pickedChip);
  }
  for (const profile of Object.values(appleProfiles)) {
    const b = add($("appleOptions"), "button", profile.chip);
    b.dataset.chip = profile.chip;
    b.onclick = async () => {
      pickedChip = profile.chip;
      if (saved) {
        fill({...saved, ...profile, kind:"shared"});
        form.requestSubmit();
      } else autoPreview();
    };
  }
  function chipName(info) {
    const parts = [info?.description, info?.device, info?.vendor, info?.architecture]
      .map(x => String(x || "").trim()).filter(Boolean);
    const apple = parts.find(x => /\bapple\b/i.test(x));
    if (apple) {
      const model = parts.join(" ").match(/\bM\d+(?:\s+(?:Pro|Max|Ultra))?\b/ig)?.sort((a,b)=>b.length-a.length);
      return model ? "Apple " + model[0].replace(/^m/, "M") : "Apple GPU";
    }
    return [...new Map(parts.map(x => [x.toLowerCase(), x])).values()]
      .filter(x => !parts.some(y => y.length > x.length && y.toLowerCase().includes(x.toLowerCase())))
      .join(" ").slice(0, 100);
  }
  function automatic(h) {
    const apple = /^Apple\b/i.test(h.chip);
    const discrete = /\b(nvidia|geforce|quadro|rtx|gtx|radeon rx)\b/i.test(h.chip);
    const kind = apple ? "shared" : discrete ? "gpu" : "cpu";
    const bw = profileFor(h.chip)?.bw ?? defaults[kind][0];
    return { ...h, kind, bw, reserve: discrete || !h.ram || h.ram <= 4 ? 1 : 4 };
  }
  function chooseMemory(value) {
    const gpu = $("kind").value === "gpu";
    $(gpu ? "vram" : "ram").value = value;
    $("reserve").value = gpu || value <= 4 ? 1 : 4;
    dirty = true;
    form.requestSubmit();
  }
  for (const n of [4, 8, 12, 16, 24, 32, 48, 64, 96, 128]) {
    const btn = add($("memorySizes"), "button", n + " GB");
    btn.onclick = () => chooseMemory(n);
  }
  const other = add($("memorySizes"), "button", "Other…");
  other.onclick = () => {
    $("manualFit").click();
    $($("kind").value === "gpu" ? "vram" : "ram").focus();
  };
  $("manualFit").onclick = () => {
    dirty = true;
    auto.hidden = true;
    form.hidden = false;
    $("appleChoice").hidden = true;
    $("scanInfo").textContent = hintLine();
    preview();
  };
  function autoPreview() {
    chipOptions();
    const values = automatic({...latest, chip:pickedChip || latest.chip});
    fill(values);
    const gpu = values.kind === "gpu";
    const ready = !gpu && !!values.ram;
    $("autoTitle").textContent = ready ? "Estimated from your browser" :
      gpu ? "How much video memory does your GPU have?" : "How much RAM does your device have?";
    $("autoDetails").textContent = [
      values.chip,
      values.cores && values.cores + " logical cores",
      {shared:"Unified memory", cpu:"CPU estimate", gpu:"Dedicated graphics"}[values.kind],
      values.bw + (profileFor(values.chip) ? " GB/s peak" : " GB/s assumed")
    ].filter(Boolean).join(" · ");
    $("memoryQuick").hidden = false;
    $("memoryQuestion").textContent = ready
      ? "Browser estimate ≈ " + values.ram + " GB. Select your actual RAM to remember it."
      : gpu ? "VRAM is hidden. Choose once to see model estimates." :
      "Your browser hides RAM. Choose once to remember it on this device.";
    for (const button of $("memorySizes").children)
      button.classList.toggle("suggested", ready && parseInt(button.textContent) === values.ram);
    $("manualFit").disabled = false;
    if (ready) preview();
    else { ++cycle; results.hidden = true; }
  }
  async function inspect(first = false) {
    const id = ++scanId;
    const hints = {
      ram: navigator.deviceMemory >= 1 ? navigator.deviceMemory : "",
      cores: navigator.hardwareConcurrency || "",
      chip: "",
    };
    if (first) {
      dirty = false;
      form.hidden = results.hidden = true;
      auto.hidden = false;
      $("preset").value = "";
      $("autoTitle").textContent = "Checking your machine…";
      $("autoDetails").textContent = "";
      $("manualFit").disabled = $("memoryQuick").hidden = true;
    }
    try {
      const adapter = await Promise.race([
        navigator.gpu?.requestAdapter(),
        new Promise((r) => setTimeout(r, 1800)),
      ]);
      const info = adapter?.info || (await adapter?.requestAdapterInfo?.());
      hints.chip = chipName(info);
    } catch {}
    if (id !== scanId) return;
    latest = hints;
    if (!saved && !dirty && !auto.hidden) {
      autoPreview();
      return;
    }
    if (saved) {
      // Establish a baseline when upgrading from an older build or when a hint first appears.
      let added = false;
      for (const k of Object.keys(labels))
        if (hints[k] && !baseline[k]) {
          baseline[k] = hints[k];
          added = true;
        }
      if (added) await pref("fitHints", baseline);
      notice();
      chipOptions();
    }
    if (!form.hidden && !dirty) {
      $("scanInfo").textContent = hintLine();
      if (first && !$("chip").value) {
        $("chip").value = hints.chip;
        preview();
      }
    }
  }
  function hintLine() {
    return (
      "Browser hints · " +
      (latest.ram ? "~" + latest.ram + " GB" : "RAM hidden") +
      " · " +
      (latest.cores ? latest.cores + " logical cores" : "cores hidden") +
      " · " +
      (latest.chip || "GPU hidden") +
      ". Verify exact RAM and VRAM manually."
    );
  }
  function edit(useChanges = false) {
    dirty = false;
    const values = { ...saved };
    const changed = differences();
    if (useChanges) {
      if (changed.includes("chip")) {
        const profile = automatic(latest);
        values.kind = profile.kind;
        values.bw = profile.bw;
        values.reserve = profile.reserve;
      }
      for (const k of changed) values[k] = latest[k];
    }
    $("preset").value = "";
    fill(values);
    form.hidden = false;
    $("appleChoice").hidden = true;
    $("scanInfo").textContent =
      useChanges && changed.length
        ? "Previewing changed browser hints. Check highlighted fields before saving."
        : hintLine();
    for (const k of Object.keys(labels))
      $(k).classList.toggle("updatedHint", useChanges && changed.includes(k));
    notice();
    preview();
  }
  $("reviewChanges").onclick = () => edit(true);
  $("keepMachine").onclick = async () => {
    for (const k of differences()) baseline[k] = latest[k];
    notice();
    await pref("fitHints", baseline);
  };
  $("editMachine").onclick = () => edit();
  $("cancelMachine").onclick = () => {
    hw = saved;
    dirty = false;
    show();
    notice();
  };
  $("rescan").onclick = async () => {
    if (!saved && !dirty) return inspect(true);
    $("rescan").textContent = "Checking…";
    await inspect();
    $("rescan").textContent = "Scan again";
    if (!form.hidden) $("scanInfo").textContent = hintLine();
    else if (!differences().length)
      $("fitStatus").textContent = "No new hardware hints. " + hintLine();
  };
  $("preset").onchange = () => {
    const p = $("preset").value;
    if (!p) {
      $("scanInfo").textContent = hintLine();
      return;
    }
    dirty = true;
    if (p === "m1pro" || p === "m5") {
      const ram = Number($("ram").value) || "";
      fill({...appleProfiles[p], kind:"shared", ram, cores:latest.cores, reserve:ram && ram<=4?1:4});
      $("scanInfo").textContent = "Chip selected. Check your installed RAM before saving.";
      preview();
      return;
    }
    fill(
      p === "m4"
        ? {
            kind: "shared",
            ram: 16,
            cores: 10,
            chip: "Apple M4",
            bw: 120,
            reserve: 4,
          }
        : {
            kind: p,
            ram: 16,
            cores: 8,
            vram: p === "gpu" ? 12 : "",
            bw: defaults[p][0],
            reserve: defaults[p][1],
          },
    );
    $("scanInfo").textContent =
      "Preset values · adjust any field to preview the impact.";
    preview();
  };
  $("kind").onchange = () => {
    const [bw, reserve] = defaults[$("kind").value];
    $("bw").value = bw;
    $("reserve").value = reserve;
    advise();
    preview();
  };
  form.addEventListener("input", (e) => {
    if (e.target.id === "preset") return;
    dirty = true;
    $("preset").value = "";
    if (e.target.id === "chip") {
      const profile = profileFor(e.target.value);
      if (profile) {
        $("kind").value = "shared";
        $("bw").value = profile.bw;
        advise();
      }
    }
    e.target.classList.remove("updatedHint");
    preview();
  });
  function preview() {
    ++cycle;
    $("cancelMachine").hidden = !saved;
    $("confirm").textContent = saved ? "Save changes" : "Confirm machine";
    $("confirm").disabled = false;
    $("editMachine").hidden = true;
    $("fitStatus").textContent = "";
    const values = Object.fromEntries(
      fields.map((k) => [
        k,
        ["kind", "chip"].includes(k) ? $(k).value.trim() : Number($(k).value),
      ]),
    );
    const invalid = fields.find((k) => !$(k).disabled && !$(k).validity.valid);
    if (
      invalid ||
      values.reserve >= (values.kind === "gpu" ? values.vram : values.ram)
    ) {
      results.hidden = true;
      $("confirm").disabled = true;
      $("liveState").textContent = invalid
        ? "Enter a valid " +
          $(invalid).closest("label").firstChild.textContent.trim() +
          " value."
        : "Reserve must be below memory capacity.";
      return false;
    }
    hw = values;
    $("liveState").textContent =
      "Live preview · changes update immediately. Confirm to remember them.";
    show(true);
    return true;
  }
  form.onsubmit = async (e) => {
    e.preventDefault();
    if (!preview()) return;
    auto.hidden = true;
    saved = { ...hw, profileVersion: 2 };
    dirty = false;
    baseline = {
      ...baseline,
      ...Object.fromEntries(Object.entries(latest).filter(([, v]) => v)),
    };
    $("forgetMachine").textContent = "Forget FITCHECK machine";
    await Promise.all([pref("fitMachine", saved), pref("fitHints", baseline)]);
    await show();
  };
  $("forgetMachine").onclick = async () => {
    ++scanId;
    ++cycle;
    hw = saved = null;
    pickedChip = "";
    $("appleChoice").hidden = true;
    baseline = {};
    latest = {};
    dirty = false;
    started = false;
    form.reset();
    auto.hidden = true;
    fill({ kind: "cpu", bw: 50, reserve: 4 });
    for (const k of Object.keys(labels)) $(k).classList.remove("updatedHint");
    for (const id of [
      "pick",
      "summary",
      "scanInfo",
      "liveState",
      "fitStatus",
      "changeText",
      "runners",
    ])
      $(id).replaceChildren();
    form.hidden = false;
    $("appleChoice").hidden = true;
    results.hidden = true;
    $("detected").hidden = true;
    $("forgetMachine").textContent = "Machine forgotten";
    await Promise.all([pref("fitMachine", null), pref("fitHints", null)]);
    if (!$("fit").hidden) {
      started = true;
      inspect(true);
    }
  };
  let timer;
  function recheck() {
    clearTimeout(timer);
    if (!started || $("fit").hidden || document.hidden) return;
    timer = setTimeout(() => {
      if (started && !$("fit").hidden && !document.hidden) inspect();
    }, 250);
  }
  window.addEventListener("focus", recheck);
  window.addEventListener("pageshow", recheck);
  document.addEventListener("visibilitychange", recheck);
  navigator.mediaDevices?.addEventListener?.("devicechange", recheck);
  for (const n of [2048, 4096, 8192, 16384, 32768, 65536, 131072])
    $("ctx").add(new Option(fmt(n), n, false, n === 4096));
  $("ctx").onchange = () => {
    pref("fitContext", +$("ctx").value);
    render();
  };
  $("openLean").onclick = goLean;
  for (const group of [jobs, formats])
    for (const name of group) {
      const b = add(
        $(group === jobs ? "job" : "quants"),
        "button",
        title(name),
      );
      b.dataset.key = name;
      b.onclick = () => {
        if (group === jobs) {
          job = name;
          chosen = null;
        } else quant = name;
        render();
      };
    }
  $("race").onclick = () => {
    // A finished animation is no longer listed on the element, so take it off and put it back.
    const bars = [...$("runners").querySelectorAll("i")];
    for (const bar of bars) bar.style.animation = "none";
    void $("runners").offsetWidth;
    for (const bar of bars) bar.style.animation = "";
  };
  function badge(parent, m) {
    if (m.nonCommercial) add(parent, "span", "Non-commercial", "licWarn");
    else if (m.license.startsWith("llama"))
      add(parent, "span", "Llama community license", "licCustom");
  }
  function pick(row) {
    chosen = row.model.name;
    for (const b of $("runners").children)
      b.setAttribute("aria-pressed", b.dataset.model === chosen);
    const p = $("pick");
    p.replaceChildren();
    const m = row.model,
      v = row.variant;
    add(p, "h3", m.name + " · " + v.tag);
    badge(p, m);
    if (m.nonCommercial) {
      const a = add(p, "a", "Research or evaluation only · read license ↗");
      a.href =
        "https://huggingface.co/" +
        m.source +
        "/blob/" +
        m.revision +
        "/LICENSE";
      a.target = "_blank";
      a.rel = "noreferrer";
    }
    const meta = add(
      p,
      "p",
      fmt(m.parameters) +
        " parameters · " +
        fmt(m.context) +
        " catalog context · " +
        m.license +
        " · ",
    );
    for (const [label, path] of [
      ["Model card ↗", m.source + "/blob/" + m.revision + "/README.md"],
      ["Weights ↗", v.repo + "/blob/" + v.revision + "/" + v.file],
    ]) {
      const a = add(meta, "a", label);
      a.href = "https://huggingface.co/" + path;
      a.target = "_blank";
      a.rel = "noreferrer";
    }
    add(
      p,
      "p",
      gb(row.weights) +
        " weights" +
        (row.projector ? " + " + gb(row.projector) + " vision projector" : "") +
        " + " +
        gb(row.cache) +
        " cache + " +
        gb(row.overhead) +
        " runtime = " +
        gb(row.need) +
        " GiB · " +
        fmt(row.window) +
        " active tokens",
    );
    const c = m.cache;
    const cacheInfo = [
      c.fullLayers + " full attention layers",
      c.localLayers &&
        c.localLayers + " local layers at " + fmt(c.window) + " tokens",
      c.sharedLayers && c.sharedLayers + " shared layers",
      c.recurrentLayers && c.recurrentLayers + " recurrent layers",
    ]
      .filter(Boolean)
      .join(" · ");
    const info = add(p, "details", "");
    add(info, "summary", "Memory and speed calculation");
    add(
      info,
      "p",
      fmt(v.bytes) +
        " weight bytes" +
        (v.projectorBytes
          ? " + " + fmt(v.projectorBytes) + " projector bytes"
          : "") +
        ". " +
        cacheInfo +
        ". " +
        fmt(m.kvBytesPerToken) +
        " full KV bytes/token. Native config: " +
        fmt(m.nativeContext) +
        " tokens.",
    );
    if (!row.embed)
      add(
        info,
        "p",
        row.moe
          ? "Low confidence · All experts count for memory. Traffic uses approximately " +
              (m.activeParameters / 1e9).toFixed(1) +
              "B active parameters with an extra routing allowance."
          : "Bandwidth ceiling at this context: " +
              speed(row.ceiling) +
              " tok/s before efficiency losses." +
              (row.m4 ? " M4 assumption: 68–92% with Metal offload." : ""),
      );
    const config = add(info, "a", "Attention config ↗");
    config.target = "_blank";
    config.rel = "noreferrer";
    config.href =
      "https://huggingface.co/" +
      (m.configSource || m.source) +
      "/blob/" +
      (m.configSource ? "main" : m.revision) +
      "/config.json";
    if (m.configSource)
      add(info, "small", " Config mirror · " + m.configSource);
    if (row.status === "Won’t fit")
      add(
        p,
        "p",
        "Short by " +
          gb(row.need - row.pool) +
          " GiB at this context. Try a smaller model, fewer tokens or lower precision.",
        "docResult",
      );
    if (doc !== null)
      add(
        p,
        "p",
        (row.docFits
          ? "Document fits the context"
          : "Document exceeds the context") +
          " · " +
          fmt(doc) +
          " estimated tokens / " +
          fmt(row.budget) +
          " available for input. Memory verdict is separate.",
        "docResult",
      );
    const comparison = add(p, "div", "", "precision");
    for (const f of formats) {
      if (!m.variants[f]) continue;
      const r = estimate(m, f, hw, +$("ctx").value, doc);
      const option = add(comparison, "button", "");
      option.setAttribute("aria-pressed", f === quant);
      add(option, "b", r.variant.tag + " · " + r.status);
      add(option, "small", gb(r.need) + " GiB total");
      option.onclick = () => {
        quant = f;
        render();
        $("pick").scrollIntoView({ block: "nearest" });
      };
    }
    const sample = add(p, "div", "", "sample");
    add(sample, "b", "Illustrative sample · handwritten");
    add(sample, "p", questions[job]);
    add(sample, "pre", m.sample);
    add(p, "h4", "Run locally");
    add(
      p,
      "p",
      "Requires the relevant CLI. Commands can download large files. Check the variant and runtime support first. LM Studio may prompt for a download or model choice. Ollama uses its own context settings." +
        (v.projector
          ? " Ollama’s GGUF import may omit the vision projector. Use llama.cpp for an explicit projector."
          : "") +
        (row.embed
          ? " Embedding models produce vectors. LM Studio loads the model for local API use."
          : ""),
    );
    for (const [label, cmd] of Object.entries(commands(row))) {
      const line = add(p, "div", "", "command");
      add(line, "b", label);
      const code = add(line, "code", cmd);
      const copy = add(line, "button", "Copy");
      copy.setAttribute("aria-label", "Copy " + label + " command");
      copy.onclick = async () => {
        try {
          await navigator.clipboard.writeText(cmd);
          copy.textContent = "Copied";
        } catch {
          const range = document.createRange();
          range.selectNodeContents(code);
          getSelection().removeAllRanges();
          getSelection().addRange(range);
          copy.textContent = "Selected";
        }
        setTimeout(() => (copy.textContent = "Copy"), 1600);
      };
    }
  }
  function render() {
    if (!hw || !catalog) return;
    const group = catalog.filter(
      (m) => m.category === job || m.also?.includes(job),
    );
    for (const b of $("quants").children)
      b.hidden = !group.some((m) => m.variants[b.dataset.key]);
    if (!group.some((m) => m.variants[quant])) quant = "Q4";
    const rows = group
      .filter((m) => m.variants[quant])
      .map((m) => estimate(m, quant, hw, +$("ctx").value, doc))
      .sort(
        (a, b) =>
          Number(a.need > a.pool) - Number(b.need > b.pool) || b.mid - a.mid,
      );
    for (const el of results.querySelectorAll("[data-key]"))
      el.setAttribute("aria-pressed", [job, quant].includes(el.dataset.key));
    $("summary").textContent =
      (hw.chip ||
        { cpu: "CPU", shared: "Unified GPU", gpu: "Discrete GPU" }[hw.kind]) +
      " · " +
      (hw.kind === "gpu" ? hw.vram + " GB VRAM · " :
        (!auto.hidden ? "≈ " : "") + hw.ram + " GB RAM · ") +
      (hw.cores ? hw.cores + " cores · " : "") +
      hw.bw +
      " GB/s · " +
      gb(rows[0].pool) +
      " GiB available " +
      (hw.kind === "gpu" ? "VRAM" : "RAM");
    $("docCount").textContent =
      doc === null
        ? "Use leantext to check a document against these context windows."
        : "leantext · ≈ " + fmt(doc) + " tokens before masking";
    $("raceTitle").textContent = rows[0].embed
      ? "Estimated weight reads / sec · proxy only"
      : "Estimated decode · tokens / sec";
    $("fitCaption").textContent =
      rows.length +
      " of " +
      group.length +
      " models · " +
      rows.filter((r) => r.status === "Fits").length +
      " fit comfortably · Only catalogued files shown." +
      (rows.some((r) => r.m4) && !rows[0].embed
        ? " M4 Metal estimate, not a benchmark."
        : "") +
      (rows.some((r) => r.moe) ? " MoE speeds are low confidence." : "");
    const runs = $("runners");
    runs.replaceChildren();
    for (const r of rows) {
      const b = add(runs, "button", "", "runner");
      b.dataset.model = r.model.name;
      const name = add(b, "span", "", "modelName");
      add(name, "b", r.model.name.replace("-Instruct", ""));
      badge(name, r.model);
      add(
        name,
        "small",
        r.variant.tag +
          " · " +
          gb(r.need) +
          " GiB · " +
          fmt(r.window) +
          " ctx" +
          (doc === null ? "" : r.docFits ? " · Doc fits" : " · Doc too long"),
      );
      if (r.moe) add(name, "small", "MoE · low confidence");
      const track = add(b, "span", "", "track");
      const fit = r.need <= r.pool;
      if (fit) {
        const bar = add(track, "i", "");
        bar.style.width = (100 * r.mid) / rows[0].mid + "%";
        bar.style.animationDuration =
          Math.min(3, (0.65 * rows[0].mid) / r.mid) + "s";
      }
      add(b, "b", fit ? speed(r.low) + "–" + speed(r.high) : "—", "range");
      add(
        b,
        "span",
        r.status,
        fit ? (r.status === "Fits" ? "good" : "tight") : "bad",
      );
      b.onclick = () => {
        pick(r);
        $("pick").scrollIntoView({ block: "start" });
      };
    }
    pick(rows.find((r) => r.model.name === chosen) || rows[0]);
  }
  async function show(draft = false) {
    const current = ++cycle;
    try {
      loading ??= fetch(new URL("./models.json", import.meta.url)).then((r) =>
        r.json(),
      );
      catalog = await loading;
      if (current !== cycle) return;
      $("fitStatus").textContent = "";
      form.hidden = !draft || !auto.hidden;
      $("editMachine").hidden = draft;
      notice();
      results.hidden = false;
      chipOptions();
      render();
    } catch (e) {
      loading = null;
      if (current !== cycle) return;
      $("fitStatus").textContent =
        "Could not read the local catalog. Open nibfolk using start.py and reload.";
    }
  }
  return {
    async open() {
      if (started) {
        recheck();
        return;
      }
      started = true;
      const machine = await pref("fitMachine"),
        ctx = await pref("fitContext");
      if (ctx) $("ctx").value = ctx;
      if (machine) {
        hw = saved = machine;
        baseline = (await pref("fitHints")) || {};
        if (/^(apple\s+)+apple$/i.test(machine.chip)) machine.chip = "Apple GPU";
        if (/^(apple\s+)+apple$/i.test(baseline.chip)) baseline.chip = "Apple GPU";
        const profile = profileFor(machine.chip);
        if (profile && !machine.profileVersion && [50,100].includes(machine.bw)) {
          Object.assign(machine, profile, {kind:"shared",profileVersion:2});
          await pref("fitMachine", machine);
        }
        inspect();
        await show();
      } else inspect(true);
    },
    document(tokens) {
      doc = tokens;
      if (hw && catalog && !results.hidden) render();
    },
  };
}
