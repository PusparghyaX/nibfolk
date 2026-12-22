"""Open the real nibfolk web UI, using a local fictional storage log."""
import os
from pathlib import Path
from threading import Thread
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
original = (root / 'tests/fixtures/storage.log').read_text().strip()
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_): pass
server = ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(root)))
Thread(target=server.serve_forever, daemon=True).start()
try:
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM'),args=['--no-sandbox'])
        page = browser.new_page()
        page_errors = []
        page.on('pageerror',lambda error:page_errors.append(str(error)))
        page.goto(f'http://127.0.0.1:{server.server_port}/')
        page.wait_for_function("document.querySelector('#cards').children.length===6")
        page.fill('#src',original)
        page.click('#run')
        page.wait_for_function("document.querySelector('#out').value.includes('trace_')")
        masked = page.input_value('#out')
        assert 'AEADBadTagException' in masked
        assert 'acme-elk-monitoring-v9-c1' not in masked
        assert 'DemoIndexABC1234567_XYZ' not in masked
        assert 'trace ID' in page.locator('#receipt').inner_text()
        page.locator('#details button').filter(has_text='DemoIndexABC1234567_XYZ').click()
        assert 'DemoIndexABC1234567_XYZ' in page.input_value('#out')
        assert 'acme-elk-monitoring-v9-c1' not in page.input_value('#out')
        page.fill('#src',masked)
        page.click('#restore')
        assert page.input_value('#out') == original
        page.uncheck('#ops')
        page.fill('#src',original)
        page.click('#run')
        page.wait_for_function("document.querySelector('#out').value.length>0")
        assert 'DemoIndexABC1234567_XYZ' in page.input_value('#out')
        page.check('#ops')
        page.set_input_files('#file',str(root/'tests/fixtures/storage.log'))
        page.wait_for_function("document.querySelector('#src').value.includes('S3Servlet')")
        page.click('#run')
        page.wait_for_function("document.querySelector('#out').value.includes('trace_')")
        assert 'DemoIndexABC1234567_XYZ' not in page.input_value('#out')
        assert '0.8.0 preview' in page.locator('footer').inner_text()
        assert not page_errors, page_errors
        browser.close()
        print('PASS: real Chromium UI, paste, file, receipt, show-one, restore, extra-masking toggle and version')
finally:
    server.shutdown()
