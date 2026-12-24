# Contributing to nibfolk

Thanks for wanting to help the folk. You can fix a bug, improve a creature, or suggest a new one. You don't need to know the whole project to start.

- [Report a bug](#report-a-bug)
- [Good first tasks](#good-first-tasks)
- [Suggest a new creature](#suggest-a-new-creature)
- [Set it up](#set-it-up)
- [Rules that don't bend](#rules-that-dont-bend)
- [Send a pull request](#send-a-pull-request)

## Report a bug

Open an issue and include:

1. Which creature it was, and whether you used the website or the Chrome extension.
2. What you pasted or opened, what you expected, and what you got.
3. Your browser and its version.

**Never put real logs, secrets, hostnames or company names in an issue.** Issues are public. Rebuild the problem with made-up values, such as `acme` or `corp-example`. If StripSafe missed something, keep the shape of the text and change the words.

If you find a security problem, open an issue that only says you found one, without the details. We'll agree on a private way to share them.

## Good first tasks

These are real and small. Comment on the issue, or open one, so two people don't fix the same thing.

- **PUSHCHECK: dismissing one finding can hide three.** Press **Try sample**, then dismiss a missing `.gitignore` pattern. The other two disappear with it, because all three share the same ID (`rule|file|line` in `modules/pushcheck/ui.js`). `tests/pushcheck-browser.py` fails until this is fixed.
- **SIFTLING: "0 days ago" sorts as yesterday.** See `parseValue` in `modules/siftling/parts/core.js`.
- **SIFTLING: `2026-03-12` in a day-first date column is read as 26 March 2012.** It's the same function. Dates that start with a four-digit year should be read as year, month, day.

Add a check for the fix to `tests/siftling.mjs` or the matching PUSHCHECK test.

## Suggest a new creature

Open an issue before you write code. A creature earns its place when it does **one job developers already have**, and hands back something they can use: a clear answer, a test result, or changed code.

Tell us:

1. **The job.** What does a developer paste or open, and what do they get back?
2. **How often it comes up.** Once a week beats once a year.
3. **What already exists.** Link the closest tools and say what this one does better.
4. **How it works without cloud AI.** Plain code that gives the same answer every time is the whole idea.

## Set it up

You need Git, Python 3 and a desktop browser. The tests also need Node.js. There's nothing to install and no build step.

```bash
git clone https://github.com/shouvik12/nibfolk.git
cd nibfolk
python3 start.py
```

This opens http://127.0.0.1:8767/. Press Ctrl+C to stop it. Don't double-click `index.html`, because the app has to be served.

**If your edits don't show up,** you're seeing the offline copy. In Chrome, open DevTools, go to **Application**, then **Service workers**, and tick **Bypass for network**. Keep DevTools open while you work.

To try the extension, load the project folder with **Load unpacked** at `chrome://extensions`. Use a separate Chrome profile and made-up data.

### Where things live

| Folder or file | What's in it |
|---|---|
| `modules/<creature>/` | Each creature's code and styles |
| `web/app.js`, `web/style.css`, `index.html` | The main page and the cards |
| `core/` | The creature drawings and saved settings |
| `extension/` | The Chrome extension's own scripts |
| `vendor/`, `notices/` | Other people's code and licenses |
| `tests/` | Tests, one or more per creature |
| `trust.html` | What stays on the device, in plain words |

### Run the tests

```bash
for t in tests/*.cjs tests/*.mjs; do node "$t" || echo "FAILED: $t"; done
```

The browser tests need Playwright for Python:

```bash
pip install playwright
python3 -m playwright install chromium
python3 tests/browser.py
```

Run the browser tests for the creature you changed. The [README](README.md) lists what each one covers. If a test fails before you've changed anything, mention it in your pull request.

## Rules that don't bend

- **Nothing gets uploaded.** What people paste or open stays in their browser. No accounts, analytics, backend or cloud AI.
- **It works offline.** Don't load scripts, fonts or data from another site.
- **No build step, no npm packages.** It's plain HTML, CSS and JavaScript. If you really need a library, ask first. It has to go in `vendor/` with its license file.
- **Don't edit files in `vendor/`.** They're exact copies. StripSafe's engine comes from [StackStrip](https://github.com/shouvik12/stackstrip) and leantext comes from [leantext](https://github.com/shouvik12/leantext), so send fixes for those there.
- **Only made-up data** in samples, tests and screenshots.
- **Be honest on the page.** If a creature can miss something, say so. Don't promise that a result is safe or complete.

## Send a pull request

1. Keep it to one fix or one feature.
2. Match the code around it, and add or update a test.
3. **If you added, renamed or removed a file, run `python3 offline.py`.** Commit the updated `sw.js` and `web/assets.json`, or the file will be missing offline and from the extension download.
4. Update `README.md` if people will notice the change, and `trust.html` if it changes what is read, saved or sent.
5. Check your copy before you push: `node pushcheck.mjs .`
6. In the pull request, say what changed, how you tested it and in which browser. Add a screenshot if it changes how something looks.

Leave the version number alone. It's changed at release time.

### Adding a creature

Once the idea is agreed in an issue, a new creature also needs:

- its own folder in `modules/`, with its stylesheet linked in `index.html`
- a drawing in `core/folk.js`
- a card and a section, wired up in `web/app.js` and `index.html`
- a **Try sample** button that uses made-up data
- a test, a row in the README, and a paragraph in `trust.html`

## License

nibfolk is licensed under [Apache-2.0](LICENSE). By contributing, you agree that your work is shared under the same license.
