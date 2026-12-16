"""Optional headed test for a computer that supports unpacked extensions.

Run python3 tests/there-native.py from the project root. Approve the tab
permission in the temporary Chromium profile when prompted. The script uses
the actual manifest and worker. It never attaches to an existing profile.
"""
from pathlib import Path
from tempfile import TemporaryDirectory
import os
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
with sync_playwright() as pw, TemporaryDirectory() as profile:
    ctx = pw.chromium.launch_persistent_context(
        profile, channel='chromium', headless=False, executable_path=os.getenv('CHROMIUM'),
        ignore_default_args=['--disable-extensions'],
        args=[f'--disable-extensions-except={root}', f'--load-extension={root}'])
    try:
        worker = next((w for w in ctx.service_workers if w.url.startswith('chrome-extension:')),None)
        if not worker: worker = ctx.wait_for_event('serviceworker',timeout=12000)
        base = worker.url.split('/extension/')[0]
        assert base.startswith('chrome-extension://')
        assert not worker.evaluate("chrome.permissions.contains({permissions:['tabs']})")
        ctx.route('https://*.example/**',lambda route: route.fulfill(
            content_type='text/html',body='<title>nibfolk duplicate 7451</title>'))
        here = ctx.pages[0]
        here.goto('https://demo.example/sample')
        first_window = worker.evaluate("chrome.windows.getLastFocused().then(w=>w.id)")
        other = worker.evaluate("""async () => {
            const w = await chrome.windows.create({url:'https://demo.example/sample',focused:true})
            return {id:w.id,tab:w.tabs[0].id}
        }""")
        worker.evaluate('id=>chrome.windows.update(id,{focused:true})',first_window)
        app = ctx.new_page()
        app.goto(base + '/index.html#there')
        app.wait_for_selector('#enable')
        print('In the test window, approve the Chrome prompt to continue.',flush=True)
        app.click('#enable')
        app.wait_for_selector('#query',timeout=60000)
        app.fill('#query','duplicate 7451')
        app.wait_for_function("document.querySelectorAll('#results [role=option]').length===2")
        remote = app.locator('#there-tab-'+str(other['tab']))
        total = app.evaluate("chrome.tabs.query({}).then(ts=>ts.length)")
        remote.click()
        app.wait_for_function("""async t => {
            const win=await chrome.windows.getLastFocused()
            const tab=await chrome.tabs.get(t.tab)
            return win.id===t.id && tab.active
        }""",arg=other)
        assert app.evaluate("chrome.tabs.query({}).then(ts=>ts.length)")==total
        assert not app.evaluate("chrome.permissions.getAll().then(p=>p.origins.length)")
        print('PASS · native Chrome permission, worker, duplicate, cross-window switch, no new tab')
    finally:
        ctx.close()
