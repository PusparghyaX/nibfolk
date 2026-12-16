"""PUSHCHECK browser UI regression. Requires Playwright and Chromium."""
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_): pass

server = ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(root)))
Thread(target=server.serve_forever, daemon=True).start()
try:
    with TemporaryDirectory() as temp:
        fixture = Path(temp) / 'corp-example'
        (fixture / 'src').mkdir(parents=True)
        (fixture / 'fixtures').mkdir()
        (fixture / '.gitignore').write_text('node_modules/\ndist/\n')
        (fixture / '.pushcheckignore').write_text('fixtures/\n')
        (fixture / 'README.md').write_text('# Example\n')
        (fixture / 'LICENSE').write_text('Apache-2.0\n')
        (fixture / '.env').write_text('API_KEY=demo-secret-value-123456\n')
        (fixture / 'src/app.js').write_text('<<<<<<< HEAD\nconsole.log("one")\n=======\nconsole.log("two")\n>>>>>>> branch\n')
        (fixture / 'fixtures/detectors.js').write_text('test.only("fixture",()=>{}); const token="sk-example-abcdefghijklmnopqrstuvwxyz123456"\n')
        with sync_playwright() as pw:
            browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM'), args=['--no-sandbox'])
            page = browser.new_page()
            errors = []
            page.on('pageerror', lambda error: errors.append(str(error)))
            page.goto(f'http://127.0.0.1:{server.server_port}/')
            page.locator('#cards button').filter(has_text='PUSHCHECK').click()
            page.locator('#pcSample').click()
            assert page.locator('#pcVerdict').inner_text() == 'BLOCK PUSH'
            assert page.locator('.pcfinding.block').count() >= 3
            page.locator('[data-filter="pass"]').click()
            assert page.locator('.pcfinding.pass').count() >= 1
            page.locator('[data-filter="all"]').click()
            first = page.locator('.pcfinding [data-ignore]').first
            before = page.locator('.pcfinding').count()
            first.click()
            assert page.locator('.pcfinding').count() == before - 1
            page.locator('#pcFolder').set_input_files(str(fixture))
            page.wait_for_function("document.querySelector('#pcVerdict').textContent === 'BLOCK PUSH'")
            assert page.locator('.pcfinding code').filter(has_text='.env').count() >= 1
            assert '1 excluded' in page.locator('#pcMeta').inner_text()
            assert page.locator('.pcfinding code').filter(has_text='fixtures/detectors.js').count() == 0
            assert 'Nothing is uploaded' in page.locator('#pcDrop').inner_text()
            assert not errors, errors
            browser.close()
            print('PASS: PUSHCHECK card, sample, filters, dismiss and local folder selection')
finally:
    server.shutdown()
