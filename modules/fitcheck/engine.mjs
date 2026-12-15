export const jobs = [
  "coding",
  "chat",
  "reasoning",
  "vision",
  "embeddings",
  "small/edge",
];
export const formats = ["Q4", "Q5", "Q8", "FP16", "BF16"];
export function cacheBytes(model, window) {
  const c = model.cache;
  return (
    window * model.kvBytesPerToken +
    (c.localLayers
      ? 4 *
        c.localLayers *
        c.localHeads *
        c.localDim *
        Math.min(window, c.window)
      : 0) +
    (c.stateBytes || 0)
  );
}
export function estimate(model, q, hw, context, tokens = null) {
  const variant = model.variants[q],
    pool = (hw.kind === "gpu" ? hw.vram : hw.ram) - hw.reserve;
  if (!variant) throw new Error("No published variant in catalog");
  const weights = variant.bytes / 2 ** 30,
    projector = (variant.projectorBytes || 0) / 2 ** 30;
  const window = Math.min(model.context, context);
  const cache = cacheBytes(model, window) / 2 ** 30;
  const overhead = Math.max(0.75, weights * 0.08);
  const need = weights + projector + cache + overhead;
  const status =
    need > pool ? "Won’t fit" : need > 0.85 * pool ? "Tight" : "Fits";
  const embed = model.category === "embeddings";
  const m4 = hw.kind === "shared" && /\bm4\b/i.test(hw.chip || "");
  const [low, high] = {
    cpu: [0.22, 0.48],
    shared: m4 ? [0.68, 0.92] : [0.4, 0.68],
    gpu: [0.45, 0.75],
  }[hw.kind];
  // All experts stay resident. Active-parameter share approximates traffic, not capacity.
  const moe = Boolean(model.activeParameters);
  const activeShare = moe ? model.activeParameters / model.parameters : 1;
  const traffic = variant.bytes * activeShare + (embed ? 0 : cache * 2 ** 30);
  const scale = (hw.bw * 1e9) / traffic;
  const lower = scale * low * (moe ? 0.55 : 1);
  const upper = scale * high * (moe ? 0.85 : 1);
  const budget = Math.max(0, window - (embed ? 0 : 512));
  return {
    model,
    variant,
    window,
    weights,
    projector,
    cache,
    overhead,
    need,
    pool,
    status,
    embed,
    budget,
    docFits: tokens == null ? null : tokens <= budget,
    low: lower,
    m4,
    moe,
    ceiling: scale,
    high: upper,
    mid: (lower + upper) / 2,
  };
}
export function commands(row) {
  const { variant: v, embed, window } = row;
  const id = v.repo + "/" + v.file;
  if (
    !/^[a-zA-Z0-9_.\/-]+$/.test(id) ||
    !Number.isInteger(window) ||
    !/^[\w-]+$/.test(v.tag)
  )
    throw Error("Invalid catalog entry");
  return {
    Ollama:
      "ollama run hf.co/" +
      v.repo +
      ":" +
      v.file +
      (embed ? ' "A short document"' : ""),
    "LM Studio":
      "lms get " +
      v.repo +
      "@" +
      v.tag.toLowerCase() +
      " --gguf && lms load " +
      v.file +
      " --context-length " +
      window,
    "llama.cpp":
      "llama-server -hf " +
      v.repo +
      " --hf-file " +
      v.file +
      " -c " +
      window +
      (embed ? " --embedding --pooling last" : "") +
      (v.projector
        ? " --mmproj-url https://huggingface.co/" +
          v.repo +
          "/resolve/" +
          v.revision +
          "/" +
          v.projector
        : ""),
  };
}
