# nibfolk · 0.5.0 developer preview

Extract the whole folder. On macOS, run `python3 start.py` from this folder or `bash start.command` in Terminal. The launcher opens http://127.0.0.1:8767/ and serves only on loopback. Ctrl+C stops it. No pip or npm install needed for the app. Do not double-click index.html. For GitHub Pages use the folder contents at the publishing root with .nojekyll. Regenerate sw.js with python3 offline.py after adding assets, and bump the cache version when changing assets.

## Try it
- Try sample under StripSafe. Inspect the result. Click an alias to keep that item visible. Paste the reply into Input and press Restore reply in the same window. Secrets stay redacted. Import sample.stackstrip.json in Settings to test team terms.
- Select leantext and Try sample. For a PDF or image, choose Compress & Protect, open a file and press the action button. The first visit caches about 24 MiB, including OCR. Wait for the service worker to finish installing before going offline. Python starts on demand. Token estimates compare HTML or extracted text with cleaned text, before masking. PDF bytes and image token charges are excluded.
- FITCHECK estimates local model memory and speed. Check model fit connects a leantext result to FITCHECK. Review output before sharing. Some bare private domains can escape masking, and the extension’s one-paste override permits any clipboard content.

## Experimental Chrome MV3 extension
Load this same folder (containing manifest.json) via chrome://extensions → Developer mode → Load unpacked. Open nibfolk via the toolbar. Enable AI review in Settings and reload the target chat. Test with fictional data only. Supported origins are listed in extension/sites.js. A review opens in a full tab. Return to the chat, click Allow next paste once, then paste the reviewed text within 30 seconds. This bypass allows any one paste. It does not check clipboard contents. No automatic upload or send. Reload existing chat tabs after permission changes.

Select THERE! in the extension footer and enable it separately. On an ordinary web page use Alt+Space (Option+Space on Mac). Reassign in chrome://extensions/shortcuts if reserved. Use Enter for a unique strong result or click a suggestion. History searches the latest 400 entries plus recent closed tabs. Page search scans up to 5,000 visible DOM candidates. For YouTube open the transcript first. Segment navigation depends on YouTube's markup. Browser UI, restricted pages, iframes and closed shadow roots are outside the search scope. Only the destination page can display the pointer. URL mode in leantext fetches HTML with explicit permission, without credentials or redirects.

## Scope and tests
Playground tested in Chromium with HTML, text and scanned PDFs, PNG, offline reload, masking and restore. Run node tests/engines.cjs for smoke tests. For the local DOM fixture install Python Playwright and its Chromium build and run python3 tests/browser.py here. That fixture mocks extension messaging. Full Chrome installation, host-specific interception, live history, YouTube and end-to-end shortcut latency with 50 real tabs remain unverified. Use a test profile. Interception cannot guarantee protection, particularly with custom upload handlers. Review output manually. One job at a time. English OCR, no Office, semantic model, regional packs, automatic transcript retrieval or side panel in this preview. No store publication.

## Source and dependencies
Apache-2.0 for nibfolk. Upstream repositories unchanged.
- https://github.com/shouvik12/stackstrip at 2553a7f5e0876306225c908fb19e8b10adf09ba9. vendor/engine.js is src/engine.js v0.5.5 verbatim.
- https://github.com/shouvik12/leantext at 06dbcaf2d3865d35018158bf7bc1a9b166bb2e20. vendor/packages.zip contains the unmodified leantext 0.2.0 package plus unpacked pure Python wheels. Inspect with unzip. The browser adapter uses extractor helpers and checks directly. A no-result trafilatura adapter selects upstream markdownify fallback. Desktop router, native OCR, CLI and subprocess paths are skipped.
- Pyodide 0.29.3 (MPL-2.0, https://github.com/pyodide/pyodide/tree/0.29.3), Python stdlib and locked lxml / Pillow wheels. PDF.js 4.10.38, Tesseract.js 6 and English best-int data. See notices, wheel metadata and vendor/pyodide-lock.json for upstream licensing and versions.

## FITCHECK

Open the yellow ruler creature and verify your memory type, RAM, logical cores, GPU, VRAM if discrete, bandwidth and memory reserve. The M4 Air preset is an editable example. The app never benchmarks or runs a model. This is an independent implementation from the spec because the supplied fit-check repository was unavailable. The model set and speed assumptions are new.

Select a category, quantization and context. Click any race bar to see its file, available formats and memory estimates, illustrative sample and command templates. Run leantext on a document, then choose Check model fit. The last document token count lives only in memory. The active window is capped at the conservative catalog context. Input estimates assume a single turn. The browser may report rounded, capped or missing hardware data. Core count describes the machine and does not predict performance.

The editable catalog lives in modules/fitcheck/models.json. Each record cites Hugging Face model and GGUF snapshots. Update by pull request. Check parameter count and license against the original model card and configuration, use exact file sizes in bytes, and include the F16 vision projector where required. Context values are conservative working caps. Estimate a 16-bit KV cache with layers × KV heads × head dimension × 4 bytes/token. Embeddings use this as an approximate working-memory allowance. Embedding speed is a weight-read proxy only. Run node tests/fitcheck.mjs before contributing.

The Ollama command requests the exact GGUF through hf.co. LM Studio uses lms get and lms load. llama.cpp uses llama-server. Confirm architecture, projector and quant support in the installed version. Commands may require interactive selection. Runtime commands are templates and have not been executed. CLI references: https://huggingface.co/docs/hub/ollama , https://lmstudio.ai/docs/cli/local-models/get , https://lmstudio.ai/docs/cli/local-models/load , https://github.com/ggml-org/llama.cpp/blob/master/tools/server/README.md .

### December 2026 data and estimation notes

34 unique models, 128 weight variants. Chat and Vision overlap for some multimodal models. The entries use the base repository license and parameter metadata, plus published GGUF file lengths and, for vision paths, projector lengths. The source, revision, variant repo, filename and revision fields identify each artifact. Llama architecture settings come from the indicated public Unsloth configuration mirrors. The original Qwen2.5-VL-3B license takes precedence over converter tags. Review upstream terms before deployment. Model metadata and compiler support may change.

Q4 groups Q4_K_M, UD-Q4_K_M and native MXFP4 with explicit labels. The gpt-oss-20b record intentionally excludes EAGLE draft weights. Missing files and split variants are omitted. BF16 has its own filter. Native config context is separate from the selectable window. The estimator assumes 16-bit keys and values for full-attention layers and caps local layers at the configured sliding window. Shared layers reuse prior state. Hybrid layers include estimated FP32 convolution history and recurrent state. Actual allocation, cache rounding, vision buffers and context handling depend on the runtime. For mixture-of-experts models full weights remain resident. Speed uses approximate active-parameter share with an extra routing discount. Uneven quantization makes that estimate particularly uncertain.

The M4 Metal heuristic uses 68–92% of the bandwidth ceiling for single-stream dense generation. At 120 GB/s, Qwen2.5-Coder-7B Q4_K_M uses 4,683,074,336 bytes of weights and 234,881,024 bytes of estimated 4,096-token cache. The resulting ceiling is 24.40 tok/s, yielding 16.59–22.45 tok/s. A short-context comparison point is 22.6 tok/s from a 24 GB Mac mini at https://llamaperf.com/model/qwen2-5-coder . This is one plausibility check, not validation across models or an Air measurement. See https://github.com/ggml-org/llama.cpp/discussions/4167 for broader Apple Silicon comparisons.

Run node tests/fitcheck.mjs to check variants, thresholds and cache arithmetic. Browser QA covered all six categories, offline loading, the license badge, the native MXFP4 pick, BF16, copy and the leantext handoff. Commands have only been checked structurally. No model weights ship in nibfolk.

### FITCHECK live updates in 0.4.2

Edit machine updates the preview immediately. Save changes remembers the profile locally. Cancel restores the last confirmed profile. FITCHECK checks available RAM, logical processor and GPU hints on opening or returning to the tab and when the browser signals a device change. A changed hint offers a preview or the option to keep your settings. The first visit after upgrade establishes a baseline. Hidden and rounded readings cannot reveal every hardware change. The browser cannot reliably report free memory, actual VRAM or current bandwidth. Forget FITCHECK machine clears the profile and hint baseline.

For the browser regression test run python3 tests/fit-live.py from the extracted project root with Playwright and Chromium installed. Hardware changes are simulated.

### StripSafe log handling in 0.4.2

Extra log masking is enabled by default in nibfolk. Switch it off before running to use the original StackStrip masking alone. The unchanged engine runs first. A separate in-memory pass masks recognized shell/log filenames, keyed directories and database names, signed IDs in labelled lists, and hexadecimal range labels. Aliases retain extensions and repeated values. Generic counters, PIDs and timing details remain visible. Review output before sharing, especially for custom log formats. No recognized matches does not mean the input is safe. Run node tests/operational.mjs to check the wrapper with a fictional fixture.

## DIFFY · v0.5.0

Choose Logs, JSON, YAML, Markdown, HTML, Text or Images and click Try sample. Paste or open Before and After, then Compare. Use Changes only to hide matching rows. Expand grouped events to inspect their raw lines. Mask both with StripSafe replaces both text inputs using the same session aliases. Review the results before copying. Clear both removes both inputs.

Logs use ordered line matching with optional normalization of leading timestamps, labelled PIDs and request IDs, and UUIDs. Disable this option or use Text mode for precise ID changes. Adjacent equal events are grouped. Duration comparisons require matching message templates. Replacements are paired by position between matching lines. These heuristics cannot determine root cause.

JSON and YAML compare parsed fields by path and arrays by index. Use Text mode to inspect comments, formatting, duplicate keys and precise numeric literals. Markdown and HTML show source differences and sanitized static previews. Use Images mode to compare rendered screenshots pixel by pixel from the top left. Text limit is one million combined characters. Large edit distances and canvases above ten megapixels are rejected.

Tests from the project root use node tests/diffy.mjs and python3 tests/diffy.py (Playwright with Chromium). Set CHROMIUM to override the browser executable. Bundled dependencies under vendor/diffy include jsdiff 8.0.4, js-yaml 4.1.1, Marked 17.0.5 and DOMPurify 3.5.1 with license files.
