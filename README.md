# nibfolk · 0.6.0 developer preview

## Try THERE! in desktop Chrome

1. Extract the whole ZIP to a folder you can keep. Open `chrome://extensions`, enable Developer mode, choose **Load unpacked** and select the folder containing `manifest.json`. A server is unnecessary for the extension. Check that nibfolk shows **0.6.0**. If you also have an older copy installed, disable that copy during the test.
2. Pin nibfolk and click its purple icon. Choose **Enable tab search** and approve the optional Chrome tabs permission. If the popup closes during consent, click the icon again. **Open nibfolk** takes you to the complete workspace and works even if you decline tab access.
3. Open a few tabs, including two copies of one page in different Chrome windows. Use **Option + Shift + F** on Mac or **Alt + Shift + F** on Windows and Linux. If the shortcut is unassigned, use the toolbar or set it at `chrome://extensions/shortcuts`.
4. Search by title, hostname or URL path. Use ↑ and ↓ to select, then Enter to switch, or click a row. Escape closes the popup. The workspace also has a THERE! card. Filter by window, audio or pinned tabs. Empty search shows open tabs ordered by recent use where available.
5. To test revocation, select **Turn off**. Confirm the search disappears and the other four tools still open.

Window numbers are temporary labels within a search. Tab positions are one-based Chrome positions. Matching uses text, spelling tolerance and simple abbreviations. A result always points to an existing tab ID. Duplicate URLs stay separate. A closed or moved tab is checked again before switching. Search ignores closed tabs, browser history, Incognito, nibfolk’s own extension pages and windows other than normal browser windows.

Tabs permission is separate from site access. Chrome may describe this permission as access to browsing history. THERE! never calls the history or sessions APIs. No remote favicon requests, page scraping or indexing are required to switch tabs. Tab titles and paths may contain sensitive information. The search list lives in memory while the finder is visible. See `trust.html`.

## Run the website

Extract the whole folder. On macOS, run `python3 start.py` from this folder or `bash start.command` in Terminal. The launcher opens http://127.0.0.1:8767/ and serves only on loopback. Ctrl+C stops it. No pip or npm install needed for the app. Do not double-click index.html. For GitHub Pages use the folder contents at the publishing root with .nojekyll. Regenerate sw.js with python3 offline.py after adding assets, and bump the cache version when changing assets.

## Try it
- Try sample under StripSafe. Inspect the result. Click an alias to keep that item visible. Paste the reply into Input and press Restore reply in the same window. Secrets stay redacted. Import sample.stackstrip.json in Settings to test team terms.
- Select leantext and Try sample. For a PDF or image, choose Compress & Protect, open a file and press the action button. The first visit caches about 24 MiB, including OCR. Wait for the service worker to finish installing before going offline. Python starts on demand. Token estimates compare HTML or extracted text with cleaned text, before masking. PDF bytes and image token charges are excluded.
- FITCHECK estimates local model memory and speed. Check model fit connects a leantext result to FITCHECK. Review output before sharing. Some bare private domains can escape masking, and the extension’s one-paste override permits any clipboard content.

## Experimental Chrome MV3 extension
Load this same folder (containing manifest.json) via chrome://extensions → Developer mode → Load unpacked. Choose Open nibfolk in the toolbar popup. Enable AI review in Settings and reload the target chat. Test with fictional data only. Supported origins are listed in extension/sites.js. A review opens in a full tab. Return to the chat, click Allow next paste once, then paste the reviewed text within 30 seconds. This bypass allows any one paste. It does not check clipboard contents. No automatic upload or send. Reload existing chat tabs after permission changes.

The toolbar also offers **Find on this page** on a regular HTTP or HTTPS page after enabling tab search. This optional action requests access to that site separately. It searches up to 5,000 visible DOM candidates. For YouTube, open the transcript first. Segment navigation depends on YouTube’s markup. Chrome UI, restricted pages, iframes and closed shadow roots are outside the page search scope. URL mode in leantext fetches HTML with explicit permission, without credentials or redirects.

## Scope and tests
Playground tested in Chromium with HTML, text and scanned PDFs, PNG, offline reload, masking and restore. Run node tests/engines.cjs for smoke tests. For the local DOM fixture install Python Playwright and its Chromium build and run python3 tests/browser.py here. That fixture mocks extension messaging. Native Chrome installation, host-specific interception, YouTube and system shortcuts still need a desktop check. Use a test profile. Interception cannot guarantee protection, particularly with custom upload handlers. Review output manually. One job at a time. English OCR, no Office, semantic model, regional packs, automatic transcript retrieval or side panel in this preview. No store publication.

### THERE! tests

Run commands from the project root. For browser tests use Python Playwright with full Chromium. `CHROMIUM` can point to a custom executable.

- `node tests/there.mjs` checks permission boundaries, ranking, duplicate addresses, stale tabs, activation, moved tabs and minimized windows using a Chrome API adapter.
- `python3 tests/there-browser.py` runs the popup UI and worker logic against 25 local Chromium pages. It verifies real page focus using a test adapter for tabs, window groups, permission changes and events.
- `python3 tests/there-native.py` is an optional headed smoke test. Use a machine that allows unpacked extensions. It launches a temporary Chromium profile and waits for you to approve tab access. It checks the unmodified extension’s full-page finder, native cross-window switching and tab count. The toolbar shortcut still needs a manual check.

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

## Automatic FITCHECK and extension download · 0.5.2

FITCHECK starts with browser hints. RAM estimates may be rounded or capped. Select actual capacity once to save locally. Apple GPU hints use unified memory. An unidentified Apple GPU does not tell us which Mac you have. Bandwidth is an editable assumption. Dedicated GPU estimates require VRAM. Edit details opens all settings and presets.

Chrome extension → Download extension ZIP packages static assets locally using fflate 0.8.2 (MIT, vendor/fflate.LICENSE). Unzip and select the folder containing manifest.json using Load unpacked in desktop Chrome. Safari can use the website and download the archive. It cannot install this Chrome build. Run python3 offline.py after changing the asset list.

### Apple chip profiles · 0.5.2

Explicit adapter names select the peak bandwidth for the [M1 Pro](https://www.apple.com/newsroom/2021/10/introducing-m1-pro-and-m1-max-the-most-powerful-chips-apple-has-ever-built/) (200 GB/s) and [base M5](https://www.apple.com/macbook-air/specs/) (153 GB/s). Generic Apple hints expose a chip picker. Choose the chip and then actual RAM to save. Use Edit machine to override. Estimates reflect memory traffic, not a measured comparison of compute performance. Equal usable memory can still yield identical fit verdicts.
