<p align="center">
  <img src=".github/readme/banner.svg" width="100%" alt="nibfolk: little creatures, useful jobs. A made-up error log with a class name, hostname, username, password and trace ID goes in, StripSafe swaps them for aliases, and a safe-to-share log comes out. Six creatures stand in a row: StripSafe hides, leantext cleans, FITCHECK fits, DIFFY compares, PUSHCHECK checks, SIFTLING sorts.">
</p>

<p align="center">
  <b>Little creatures. Useful jobs.</b><br>
  Six free developer tools that live in your browser tab, work offline and never phone home.
</p>

<p align="center">
  <a href="https://shouvik12.github.io/nibfolk/"><b>▶ Open nibfolk</b></a>
  &nbsp;·&nbsp; <a href="#adopt-the-chrome-extension">Get the Chrome extension</a>
  &nbsp;·&nbsp; <a href="https://shouvik12.github.io/nibfolk/trust.html">What stays on your device</a>
</p>

<p align="center"><sub>v0.9.2 developer preview · Apache-2.0 · no account · no analytics · no cloud AI</sub></p>

---

It's 2 a.m. and production is on fire. You copy 300 lines of logs into an AI chat, along with your company's hostnames, a teammate's username and, somewhere around line 212, a password.

**nibfolk is the friend who grabs your wrist before you hit paste.** It's a small crew of creatures, each with exactly one job, and all of them work inside your browser. Your text and files never get uploaded, there's no sign-up, and there's no "we value your privacy" pop-up. After the first visit, the whole thing works offline.

## Meet the folk

| | Who | Job | What they actually do |
|:---:|---|---|---|
| <img src=".github/readme/stripsafe.svg" width="84" alt="StripSafe, an orange creature wearing a mask and holding a shield"> | **StripSafe**<br><sub>the protector</sub> | Hides private details | Swaps hostnames, usernames, IDs, file paths and secrets for harmless aliases like `host1` and `Name2` before anything reaches an AI chat. Paste the AI's reply back and your real names return. Secrets never do. |
| <img src=".github/readme/leantext.svg" width="84" alt="leantext, a green creature munching a page"> | **leantext**<br><sub>the cleaner</sub> | Cleans up documents | Turns web pages, PDFs (scanned ones too) and images into lean text that costs fewer tokens. Runs real Python and English OCR right in your tab. **Compress & Protect** hands the result straight to StripSafe. |
| <img src=".github/readme/fitcheck.svg" width="84" alt="FITCHECK, a yellow creature with ruler marks"> | **FITCHECK**<br><sub>the measurer</sub> | Fits local models | A yellow ruler with opinions. It sizes up your machine (RAM, GPU, memory bandwidth) and shows which of 34 local models fit and roughly how fast they'd run. It never downloads or runs a model; it hands you the Ollama, LM Studio or llama.cpp command instead. |
| <img src=".github/readme/diffy.svg" width="84" alt="DIFFY, a teal spiky creature with a curly tail"> | **DIFFY**<br><sub>the comparer</sub> | Sees what changed | Lines up before and after: logs, JSON, YAML, Markdown, HTML, plain text, even screenshots pixel by pixel. **Mask both with StripSafe** first, and you can share the diff without sharing the secrets. |
| <img src=".github/readme/pushcheck.svg" width="84" alt="PUSHCHECK, a blue creature holding a checklist"> | **PUSHCHECK**<br><sub>the inspector</sub> | Checks before you push | Sniffs a repository folder for secrets, stray `.env` files, merge markers, focused tests, debug leftovers and machine-specific paths before they go public. Also comes as a zero-dependency CLI. |
| <img src=".github/readme/siftling.svg" width="84" alt="SIFTLING, a purple creature holding a sieve"> | **SIFTLING**<br><sub>the sorter</sub> | Adds search to lists | Paste a page, a table or a React component and it finds the repeating items by itself. Pick search, sorting, pages or filters from a drop-down, try them on your own design, then copy the result as HTML, a script tag, React, a React hook or Vue. Got a whole site? Open its folder and SIFTLING adds the code to the right pages for you. No library to install. |

## A 60-second tour

1. Open **[the website](https://shouvik12.github.io/nibfolk/)**. There's nothing to install.
2. **StripSafe:** press **Try sample** and look at what got masked. Click an alias to keep that item visible. Paste an AI reply into Input and press **Restore reply** in the same window to get your real names back. To test team terms, import `sample.stackstrip.json` in Settings.
3. **leantext:** press **Try sample**. For a PDF or image, choose **Compress & Protect**, open a file and press the action button.
4. **FITCHECK:** confirm your machine, pick a category and watch the models race. After a leantext run, **Check model fit** shows which models can swallow that document.
5. **DIFFY:** pick a mode, press **Try sample**, then **Compare**. **Changes only** hides the matching rows.
6. **PUSHCHECK:** choose a repository folder, or press **Try sample** to watch it catch a secret, an unignored `.env`, merge markers, a focused test, debug output and machine-specific config.
7. **SIFTLING:** press **Try sample**, sort and search the list in the preview, then choose a format and press **Copy**. Press **Another sample** for a table and a React component. For a real site, press **Open site folder**.

> [!TIP]
> The first visit caches about 25 MiB, OCR included. Let the offline install finish before you take nibfolk on a plane.

## Adopt the Chrome extension

Optional, but it gives the folk superpowers. StripSafe gets to review what you paste or attach on six AI chat sites before it leaves your machine (ChatGPT, Claude, Gemini, Microsoft Copilot, Perplexity and DeepSeek), and leantext can fetch a URL for you. All six tools also work on the website without it.

This is a developer preview, so it isn't on the Chrome Web Store yet. Installing takes about two minutes, and you don't need a server, Node.js, an account or an API key.

**1. Download and extract**

1. Open the [nibfolk website](https://shouvik12.github.io/nibfolk/), click **Chrome extension** at the top, then **Download extension ZIP**.
2. Save `nibfolk-chrome-0.9.2.zip` in Downloads.
3. Extract it into its own folder named `nibfolk-chrome-0.9.2`. The files sit at the root of the archive, so don't extract it straight into Downloads.

macOS (Terminal):

```bash
cd ~/Downloads
mkdir -p nibfolk-chrome-0.9.2
unzip nibfolk-chrome-0.9.2.zip -d nibfolk-chrome-0.9.2
```

If Finder already extracted it into a folder, use that folder. **Windows:** right-click the ZIP, choose **Extract All** and pick a dedicated folder. **Linux:** use your archive manager, or `unzip -d` as above.

**2. Load it into Chrome**

1. Open desktop Chrome and go to `chrome://extensions`.
2. Turn on **Developer mode** in the top-right corner.
3. Click **Load unpacked** and select the extracted folder that contains `manifest.json`.
4. Check that nibfolk **0.9.2** appears and is enabled. If an older unpacked version is installed, disable it while you test.
5. Click the puzzle-piece icon in the toolbar and pin nibfolk.

Keep the extracted folder where it is while the extension is installed. This build is for desktop Chrome. Safari can use the website but can't install the extension.

**3. Switch on AI paste review (optional)**

1. Click the nibfolk toolbar icon to open the full workspace.
2. Open Settings (or Permissions), click **Enable AI paste & file review** and approve the site permission.
3. Reload your open AI chat tabs.

From then on, a paste or supported attachment on those sites opens a review in a full nibfolk tab. Copy the protected result, go back to the chat, click **Allow next paste once** and paste within 30 seconds. That one-time pass lets any single paste through without checking your clipboard, and nibfolk never uploads or sends anything for you. The extension doesn't ask to read your other tabs.

<details>
<summary><b>Troubleshooting and updates</b></summary>

- **"Manifest is missing":** select the extracted folder that contains `manifest.json`.
- **Updating:** extract the new ZIP into its own folder, disable the older unpacked extension and load the new folder. Developer previews don't update automatically.
- **Turning review off:** **Clear everything** in nibfolk Settings removes site grants (and clears your settings). You can also remove permissions in Chrome and reload the affected tabs.
- **Uninstalling:** choose **Remove** at `chrome://extensions`.

</details>

## Run it on your own machine

Grab the whole folder (clone the repo or download it), then from inside it:

```bash
python3 start.py        # or: bash start.command
```

It opens http://127.0.0.1:8767/ and listens on loopback only. Ctrl+C stops it. No pip or npm install needed. Don't double-click `index.html`; the app has to be served.

Hosting your own copy on GitHub Pages? Publish the folder contents at the root along with `.nojekyll`. After adding assets, regenerate `sw.js` with `python3 offline.py`, and bump the cache version whenever assets change.

## The honest bit

The folk are good at their jobs, but they aren't magic.

- Detection and OCR can miss things. Look over every result before you share it.
- Some bare private domains can slip past masking, and the extension's one-time paste pass lets any clipboard content through.
- Paste interception can't guarantee protection, especially on sites with custom upload handlers.
- There's no compliance guarantee. For personal data covered by GDPR or India's DPDP Act, follow your organization's rules.
- This preview does one job at a time, reads English only for OCR, and doesn't yet handle Office files, a semantic model, regional packs, automatic transcript retrieval or a side panel.
- Try the extension with made-up data and a separate Chrome profile.

The [trust page](https://shouvik12.github.io/nibfolk/trust.html) spells out what gets saved and exactly when anything leaves your device.

## Deep dives

<details>
<summary><b>StripSafe: extra log masking</b></summary>

The original StackStrip v0.5.5 engine runs first and stays byte-for-byte unchanged. **Extra log masking** is on by default in nibfolk; switch it off to use the original StackStrip masking alone. The extra in-memory pass hides:

- recognized shell and log filenames, keyed directories and database names
- signed IDs in labelled lists and hexadecimal range labels
- S3 bucket names and object paths, and Elasticsearch snapshot index identifiers
- labelled trace, span, correlation, transaction and request IDs

Aliases are reversible within the same open workspace, consistent across repeated values, and keep the snapshot shard number, file type prefix, common file extensions and path separators. Generic counters, PIDs and timing details stay visible. Standard Java and Bouncy Castle crypto exceptions (including the bare `AEADBadTagException`) stay visible while private exceptions are masked; explicit team rules can still override that allowance. Secrets found by the original engine are never restored.

These are contextual rules, not arbitrary S3 or URL parsing, and no guarantee of complete anonymization. "No recognized matches" doesn't mean the input is safe, so review the output, especially for custom log formats. Try the fictional log in `tests/fixtures/storage.log` (paste it or open the file).

</details>

<details>
<summary><b>leantext: what happens inside your tab</b></summary>

leantext's Python runs in your browser through Pyodide and starts on demand. PDFs go through PDF.js and images through Tesseract.js English OCR. Token estimates compare the HTML or extracted text with the cleaned text, before masking; PDF bytes and image token charges are excluded.

With the extension, URL mode fetches HTML only with your explicit permission, without credentials or redirects. The fetch sends the address, including its query, but no cookies.

</details>

<details>
<summary><b>FITCHECK: how the estimates work</b></summary>

FITCHECK starts from browser hardware hints, then asks you to confirm your memory type, RAM, logical cores, GPU, VRAM (if discrete), bandwidth and memory reserve. The M4 Air preset is an editable example. RAM readings may be rounded or capped, so pick your actual capacity once and it's saved locally. Apple GPU hints use unified memory, and an unidentified Apple GPU doesn't reveal which Mac you have, so generic Apple hints show a chip picker. Explicit adapter names select the peak bandwidth for the [M1 Pro](https://www.apple.com/newsroom/2021/10/introducing-m1-pro-and-m1-max-the-most-powerful-chips-apple-has-ever-built/) (200 GB/s) and [base M5](https://www.apple.com/macbook-air/specs/) (153 GB/s). Bandwidth stays an editable assumption, and dedicated GPU estimates need VRAM.

**Using it.** Select a category, quantization and context, then click any race bar to see its file, available formats, memory estimates, an illustrative sample and command templates. Run leantext on a document and choose **Check model fit** to use that document's token count; the last count lives only in memory. The active window is capped at the conservative catalog context, and input estimates assume a single turn. Core count describes the machine and doesn't predict performance.

**Live updates.** Edit machine updates the preview immediately, Save changes remembers the profile locally, and Cancel restores the last confirmed profile. FITCHECK rechecks RAM, logical processor and GPU hints when it opens, when you return to the tab and when the browser signals a device change, and offers a preview or the option to keep your settings. The first visit after an upgrade sets a baseline. Hidden and rounded readings can't reveal every hardware change, and the browser can't reliably report free memory, actual VRAM or current bandwidth. **Forget FITCHECK machine** clears the profile and the hint baseline.

**The catalog (December 2026).** 34 unique models and 128 weight variants. Chat and Vision overlap for some multimodal models. Entries use the base repository license and parameter metadata, plus published GGUF file lengths and, for vision paths, projector lengths. The source, revision, variant repo, filename and revision fields identify each artifact. Llama architecture settings come from the indicated public Unsloth configuration mirrors, and the original Qwen2.5-VL-3B license takes precedence over converter tags. Review upstream terms before deployment; model metadata and compiler support may change.

Q4 groups Q4_K_M, UD-Q4_K_M and native MXFP4 with explicit labels. The gpt-oss-20b record intentionally excludes EAGLE draft weights. Missing files and split variants are omitted, and BF16 has its own filter. Native config context is separate from the selectable window.

**The math.** Fit covers the selected weights, a vision projector where needed, an estimated 16-bit KV cache (layers × KV heads × head dimension × 4 bytes per token), any recurrent state, and runtime overhead of 0.75 GiB or 8% of the weights, whichever is larger. Local layers are capped at the configured sliding window, shared layers reuse prior state, and hybrid layers include estimated FP32 convolution history and recurrent state. Embeddings use the cache figure as an approximate working-memory allowance, and embedding speed is a weight-read proxy only. Mixture-of-experts models keep full weights resident; their speed uses an approximate active-parameter share with an extra routing discount, which makes uneven quantization especially uncertain. Actual allocation, cache rounding, vision buffers and context handling depend on the runtime.

**A sanity check.** The M4 Metal heuristic uses 68–92% of the bandwidth ceiling for single-stream dense generation. At 120 GB/s, Qwen2.5-Coder-7B Q4_K_M uses 4,683,074,336 bytes of weights and 234,881,024 bytes of estimated 4,096-token cache. That gives a ceiling of 24.40 tok/s and an estimate of 16.59–22.45 tok/s. A short-context comparison point is [22.6 tok/s from a 24 GB Mac mini](https://llamaperf.com/model/qwen2-5-coder). That's one plausibility check, not validation across models or an Air measurement; see [this llama.cpp discussion](https://github.com/ggml-org/llama.cpp/discussions/4167) for broader Apple Silicon comparisons. Estimates reflect memory traffic, not measured compute performance, so equal usable memory can still give identical fit verdicts.

**The commands.** The Ollama command requests the exact GGUF through hf.co, LM Studio uses `lms get` and `lms load`, and llama.cpp uses `llama-server`. Confirm architecture, projector and quant support in your installed version; some commands may need interactive selection. They're templates that haven't been executed. References: [Ollama with Hugging Face](https://huggingface.co/docs/hub/ollama), [lms get](https://lmstudio.ai/docs/cli/local-models/get), [lms load](https://lmstudio.ai/docs/cli/local-models/load), [llama-server](https://github.com/ggml-org/llama.cpp/blob/master/tools/server/README.md).

**Contributing models.** The editable catalog lives in `modules/fitcheck/models.json`, and each record cites Hugging Face model and GGUF snapshots. Update it by pull request: check parameter count and license against the original model card and configuration, use exact file sizes in bytes, include the F16 vision projector where required, keep context values as conservative working caps, and run `node tests/fitcheck.mjs` first.

</details>

<details>
<summary><b>DIFFY: matching rules and limits</b></summary>

Choose Logs, JSON, YAML, Markdown, HTML, Text or Images and click **Try sample**, or paste or open Before and After and press **Compare**. **Changes only** hides matching rows, and grouped events expand to show their raw lines. **Mask both with StripSafe** replaces both text inputs using the same session aliases. Review results before copying; **Clear both** removes both inputs.

- **Logs** use ordered line matching with optional normalization of leading timestamps, labelled PIDs, request IDs and UUIDs. Turn normalization off, or use Text mode, to see precise ID changes. Adjacent equal events are grouped, duration comparisons need matching message templates, and replacements pair up by position between matching lines. These heuristics can't determine root cause.
- **JSON and YAML** compare parsed fields by path and arrays by index. Use Text mode to inspect comments, formatting, duplicate keys and precise numeric literals.
- **Markdown and HTML** show source differences and sanitized static previews. Previews are sandboxed and block remote assets.
- **Images** compare rendered screenshots pixel by pixel from the top left.

The text limit is one million combined characters. Very large edit distances and canvases above ten megapixels are rejected.

</details>

<details>
<summary><b>PUSHCHECK: what it checks, plus the CLI</b></summary>

PUSHCHECK scans a repository folder in your browser. It checks visible source files and `.gitignore` patterns for recognized secrets, unignored environment files, merge markers, focused or skipped tests, debugger statements, noisy debug output, internal addresses, machine-specific paths, generated folders, temporary files, local data, oversized files and missing repository basics. Secret recognition reuses the unchanged StackStrip v0.5.5 engine. Findings come with a severity, the file, the line where available and a suggested fix, and you can copy or save the Markdown report. File contents stay in memory and are never stored or uploaded.

The scan is deliberately conservative. A browser folder selection doesn't reliably expose Git's index, so the website can't prove whether a file is tracked or staged. It doesn't run builds, tests or hooks, inspect executable bits, or replace a secret scanner in CI. Dismiss affects only the current result.

For an exact tracked and untracked scan, run the zero-dependency CLI from the nibfolk folder:

```bash
node pushcheck.mjs /path/to/repository
```

It asks Git for tracked files plus untracked, non-ignored files, runs the same checks, adds `git diff --check`, prints a Markdown report and exits with status 2 when blockers remain. It never modifies the target repository.

**Intentional fixtures?** For detector fixtures or committed third-party sources, add a root `.pushcheckignore` using the same path-pattern syntax as `.gitignore`. Matching files are excluded from the content and repository-hygiene checks, and the report shows how many were excluded. It can't suppress tracked `.env` detection or file-size blockers. Keep exclusions narrow: don't ignore a whole test tree just to hide a real focused test or credential. nibfolk's own `.pushcheckignore` is a working example.

</details>

<details>
<summary><b>SIFTLING: what you can paste, and what you get back</b></summary>

Paste HTML, a React component (JSX or TSX) or cells copied from a spreadsheet, or open a file along with its `.css`. SIFTLING looks for the largest group of similar items, reads the fields in each one (names, prices, dates, badges) and takes its colors and corners from your design. If it picks the wrong list or field, change it in the options under the drop-down.

- **HTML page** and **script tag** leave your markup exactly as it was and add one script at the end, about 14 KB with no libraries.
- **React component** and **Vue component** turn the items into a data array and a loop. Click handlers and state from the original aren't carried over.
- **React hook** is the one for an app with live data: keep your component, pass in your own array and render what comes back.

**Open site folder** does it for a whole HTML site. SIFTLING reads the pages in the folder, lists the ones with a real list, and previews each with its own styles and pictures. **Add to page** puts one script just before `</body>`, between two `siftling` comments, and changes nothing else in the file. It can add the same code to other pages with the same kind of list. **Remove** puts the file back exactly as it was, and `git diff` shows every change. Chrome and Edge can save into the folder after you say yes. Other browsers give you the changed pages as a ZIP.

- Pages that Jekyll, Hugo, Astro and similar tools rebuild are previewed but never written. Copy the script into the layout instead.
- Lists that a script builds in the browser aren't in the HTML, so the folder scan can't see them.

Everything works on the items already in the page. For thousands of rows on a server, searching and paging belong in your API.

The preview runs in a sandboxed frame. By default, pasted scripts don't run and nothing is loaded from the web, so remote pictures show as grey boxes. Tick **Let the preview load pictures, styles and scripts from the web** to change that. Lists built by a script have to be on the page first: open the page in your browser and copy the list's HTML, or use **Grab**, an optional bookmark that copies one list along with only the CSS it uses.

It works best on lists where every item has the same shape. Boards with several columns, invoices with total rows and pages with no real list can fool it.

</details>

<details>
<summary><b>Running the tests</b></summary>

From the project root:

```bash
node tests/engines.cjs          # smoke tests
node tests/extension.mjs        # toolbar launch and review-message worker (local Chrome API adapter)
node tests/operational.mjs      # StripSafe extra log masking, fictional fixture
node tests/storage.mjs          # storage and trace masking
node tests/fitcheck.mjs         # variants, thresholds and cache arithmetic
node tests/diffy.mjs
node tests/pushcheck.mjs
node tests/pushcheck-cli.mjs
node tests/pushcheck-self.mjs   # PUSHCHECK scans nibfolk itself: no blockers, exclusions reported
node tests/siftling.mjs         # prices and dates, searching, sorting, paging, adding and removing code, no web addresses
```

Browser tests need Python Playwright and its Chromium build (set `CHROMIUM` to use a different executable):

```bash
python3 tests/browser.py             # paste and file interception fixture (mocks extension messaging)
python3 tests/storage-browser.py
python3 tests/fit-live.py            # FITCHECK live updates, simulated hardware changes
python3 tests/diffy.py
python3 tests/pushcheck-browser.py
python3 tests/siftling.py            # samples, exports, a site folder, offline use, and a trap server that must never be contacted
python3 tests/siftling-extension.py  # the same trap inside the real extension; needs full Chromium and a display (or xvfb-run)
```

The playground has been tested in Chromium with HTML, text and scanned PDFs, PNG, offline reload, masking and restore. Browser QA for FITCHECK covered all six categories, offline loading, the license badge, the native MXFP4 pick, BF16, copy and the leantext handoff. Native Chrome installation and site-specific interception still need a desktop check, so use a test profile.

</details>

## Recent adventures

- **0.9.2** The first fixes from outside contributors. Dismissing one PUSHCHECK finding no longer hides others, thanks to [haseemajaz](https://github.com/haseemajaz). SIFTLING sorts "0 days ago" as today, thanks to [PusparghyaX](https://github.com/PusparghyaX).
- **0.9.1** DIFFY dims the timestamps and IDs it ignores, so the real change stands out. FITCHECK's **Replay race** button races again.
- **0.9** SIFTLING opens whole site folders and adds the code to your pages itself. Its preview in the extension no longer opens a connection when a pasted page contains a frame.
- **0.8** SIFTLING climbs in with a sieve. Paste a list, get search, sorting and pages in your own design.
- **0.7.2** PUSHCHECK stops flagging nibfolk's own test fixtures, and a `.pushcheckignore` file lets you exclude intentional fixtures and vendored code from your scans.
- **0.7** PUSHCHECK joins the crew. THERE!, the tab finder, retires after finding out Chrome already finds your tabs.
- **0.6.1** StripSafe learns to hide S3 buckets, snapshot indexes and trace IDs.
- **0.5** DIFFY arrives. FITCHECK learns to read your hardware, the extension ZIP downloads straight from the website, and Apple chip profiles (M1 Pro, base M5) land.
- **0.4.2** StripSafe gets extra log masking, and FITCHECK starts noticing when your hardware changes.

## Credits and licenses

nibfolk is licensed under Apache-2.0. Upstream repositories ship unchanged:

- [StackStrip](https://github.com/shouvik12/stackstrip) at `2553a7f5e0876306225c908fb19e8b10adf09ba9`: `vendor/engine.js` is `src/engine.js` v0.5.5, verbatim.
- [leantext](https://github.com/shouvik12/leantext) at `06dbcaf2d3865d35018158bf7bc1a9b166bb2e20`: `vendor/packages.zip` contains the unmodified leantext 0.2.0 package plus unpacked pure-Python wheels (inspect it with `unzip`). The browser adapter uses extractor helpers and checks directly, and a no-result trafilatura adapter selects the upstream markdownify fallback. The desktop router, native OCR, CLI and subprocess paths are skipped.
- [Pyodide 0.29.3](https://github.com/pyodide/pyodide/tree/0.29.3) (MPL-2.0), the Python stdlib and locked lxml and Pillow wheels, PDF.js 4.10.38, and Tesseract.js 6 with English best-int data. See `notices/`, the wheel metadata and `vendor/pyodide-lock.json` for upstream licensing and versions.
- DIFFY bundles jsdiff 8.0.4, js-yaml 4.1.1, Marked 17.0.5 and DOMPurify 3.5.1 under `vendor/diffy`, with their license files.
- SIFTLING bundles React and ReactDOM 18.3.1, Sucrase 3.35.0 and the Tailwind CSS browser build 4.1.13 (all MIT) under `vendor/siftling` for its preview, with their license files.
- The extension ZIP is packaged in your browser with fflate 0.8.2 (MIT, `vendor/fflate.LICENSE`).
- FITCHECK is an independent implementation written from the spec, because the supplied fit-check repository wasn't available, so its model set and speed assumptions are new. No model weights ship with nibfolk.

<p align="center"><sub>Made with care, and a slightly alarming number of creatures.</sub></p>
