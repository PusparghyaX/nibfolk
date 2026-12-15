import {
  estimate,
  commands,
  formats,
  jobs,
} from "../modules/fitcheck/engine.mjs";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const catalog = JSON.parse(
  readFileSync(new URL("../modules/fitcheck/models.json", import.meta.url)),
);
const hw = {
  ram: 16,
  bw: 120,
  kind: "shared",
  reserve: 4,
  chip: "Apple M4",
  cores: 10,
};
for (const job of jobs)
  assert(catalog.filter((m) => m.category === job).length >= 2);
for (const m of catalog) {
  assert(m.parameters > 0 && m.context >= 4096 && m.sample && m.license);
  let previous = 0;
  for (const q of formats) {
    if (!m.variants[q]) continue;
    const r = estimate(m, q, hw, 4096);
    assert(r.need > previous && r.high > r.low && r.low > 0);
    previous = r.need;
    assert.equal(r.pool, 12);
    assert.equal(estimate(m, q, hw, 4096, r.budget).docFits, true);
    assert.equal(estimate(m, q, hw, 4096, r.budget + 1).docFits, false);
    assert.equal(estimate(m, q, hw, 999999).window, m.context);
    assert.equal(estimate(m, q, { ...hw, kind: "gpu", vram: 8 }, 4096).pool, 4);
    assert.equal(
      estimate(m, q, { ...hw, ram: r.need * 0.9 + 4 }, 4096).status,
      "Won’t fit",
    );
    assert.equal(
      estimate(m, q, { ...hw, ram: r.need * 1.05 + 4 }, 4096).status,
      "Tight",
    );
    assert.equal(
      estimate(m, q, { ...hw, ram: r.need * 1.5 + 4 }, 4096).status,
      "Fits",
    );
    const v = r.variant;
    assert(v.file.toLowerCase().endsWith(v.tag.toLowerCase() + ".gguf"));
    assert.match(v.revision, /^[a-f0-9]{40}$/);
    if (m.category === "vision") assert(v.projectorBytes && v.projector);
    const cmds = Object.values(commands(r));
    assert.equal(cmds.length, 3);
    for (const c of cmds)
      assert(
        !c.includes("\n") && c.includes(v.file) && !c.includes("undefined"),
      );
  }
}
const variants = catalog.reduce(
  (n, m) => n + Object.keys(m.variants).length,
  0,
);
const at = (name, ctx = 4096) =>
  estimate(
    catalog.find((m) => m.name === name),
    "Q4",
    hw,
    ctx,
  );
const coder = at("Qwen2.5-Coder-7B-Instruct");
console.log("M4 Coder 7B", coder.low, coder.high, coder.ceiling);
assert(coder.low < 20 && coder.high > 20);
assert(at("Qwen2.5-Coder-7B-Instruct", 128).high >= 22.6);
assert.equal(at("gpt-oss-20b").cache * 2 ** 30, 12 * 8 * 64 * 4 * (4096 + 128));
assert.equal(at("gpt-oss-20b").variant.tag, "MXFP4");
assert.equal(
  at("gemma-4-E4B-it").cache * 2 ** 30,
  4 * 4096 * 512 * 2 * 4 + 20 * 512 * 256 * 2 * 4,
);
assert(at("Qwen2.5-VL-3B-Instruct").model.nonCommercial);
assert.equal(
  at("Qwen3.5-4B").cache * 2 ** 30,
  4096 * 8 * 4 * 256 * 4 + 24 * 4 * (128 * 128 * 32 + 3 * 8192),
);
console.log(
  catalog.length +
    " models, " +
    variants +
    " variants and " +
    variants * 3 +
    " command templates passed",
);
