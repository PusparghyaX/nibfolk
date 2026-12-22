"""SIFTLING browser checks. Requires Playwright and Chromium."""
import os
import socket
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_): pass

server = ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(root)))
Thread(target=server.serve_forever, daemon=True).start()
trap = socket.create_server(('127.0.0.1', 0))
contacted = []
def listen():
    while True:
        try: contacted.append(trap.accept()[1])
        except OSError: return
Thread(target=listen, daemon=True).start()
away = f'http://127.0.0.1:{trap.getsockname()[1]}/'
home = f'http://127.0.0.1:{server.server_port}/'
CARDS = '<div class="grid">' + ''.join(
    f'<div class="card"><h3>{name}</h3><p class="team">{team}</p><p><small>$</small><b>{whole}</b><span>.{cents}</span></p>{badge}</div>'
    for name, team, whole, cents, badge in [
        ('Ana', 'Red', 12, 50, ''), ('Bo', 'Blue', 9, 99, '<i class="badge">Sold out</i>'), ('Cy', 'Red', 120, '00', ''),
        ('Di', 'Blue', 40, 10, '<i class="badge">Sold out</i>'), ('Ed', 'Red', 7, 25, ''), ('Flo', 'Blue', 31, '00', '')]) + '</div>'

def preview(page):
    page.wait_for_function("document.querySelector('#sfNum').textContent !== '0'", timeout=15000)
    page.wait_for_timeout(250)
    return [f for f in page.frames if f.parent_frame == page.main_frame][-1]

def paste(page, text):
    page.evaluate("text=>{const b=document.querySelector('#sfSrc');b.value=text;b.dispatchEvent(new Event('input'))}", text)
    page.wait_for_timeout(600)

try:
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM'), args=['--no-sandbox'])
        context = browser.new_context(locale='en-GB')
        page = context.new_page()
        errors, offsite = [], []
        blocked = lambda r: (r.failure or '') == 'csp'
        page.on('pageerror', lambda e: errors.append(str(e)))
        outside = lambda r: not r.url.startswith((home, 'data:', 'blob:', 'about:'))
        page.on('requestfinished', lambda r: offsite.append(r.url) if outside(r) else None)
        page.on('requestfailed', lambda r: offsite.append(r.url) if outside(r) and not blocked(r) else None)
        page.goto(home)
        page.locator('#cards button').filter(has_text='SIFTLING').click()
        assert page.locator('#siftling').is_visible() and page.locator('#desk').is_hidden()
        assert page.locator('#sfTake').is_hidden()

        # Every sample, React and Tailwind included, with nothing fetched from the web
        for expected in ('24', '12', '8'):
            page.locator('#sfSample').click()
            page.wait_for_function("n=>document.querySelector('#sfNum').textContent===n", arg=expected, timeout=15000)

        # Finds the list, joins a split price, spots an occasional badge
        paste(page, CARDS)
        frame = preview(page)
        names = page.eval_on_selector_all('.sfField input[type=text]', 'a=>a.map(x=>x.value)')
        assert names == ['Name', 'Team', 'Price', 'Sold out'], names
        titles = lambda: frame.eval_on_selector_all('.card h3', 'a=>a.map(x=>x.textContent).join()')
        frame.locator('select[aria-label=Sort]').select_option('price:desc')
        assert titles() == 'Cy,Di,Flo', titles()
        frame.locator('[aria-label="Page 2"]').click()
        assert titles() == 'Ana,Bo,Ed'
        frame.locator('input[type=search]').fill('blue')
        assert titles() == 'Di,Flo,Bo'
        page.locator('#sfAdd').click(); page.locator('#sfOn-filter').check(); page.keyboard.press('Escape')
        page.wait_for_timeout(200)
        frame.locator('select[aria-label="Filter by Sold out"]').select_option('Sold out')
        assert titles() == 'Bo,Di'

        # The copied page works on its own
        page.locator('#sfOut').select_option('html')
        code = page.locator('#sfCode').text_content()
        assert CARDS in code
        alone = context.new_page(); alone.set_content(code)
        alone.locator('select[aria-label=Sort]').select_option('price:asc')
        assert alone.locator('.card h3').first.text_content() == 'Ed'
        alone.close()
        for kind, needle in (('script', '<script>'), ('react', 'export default function'), ('hook', 'export function RowsBar'), ('vue', '<script setup>')):
            page.locator('#sfOut').select_option(kind)
            assert needle in page.locator('#sfCode').text_content(), kind

        # Pasted scripts do not run and pasted addresses are not contacted until the person allows it
        paste(page, f'<script>document.title="ran"</script><img src="{away}x.png" onerror="document.title=\'ran\'">'
              f'<link rel=stylesheet href="{away}x.css"><link rel=preconnect href="{away}"><style>.card{{background:url({away}b.png)}}</style>'
              f'<iframe src="{away}f"></iframe><meta http-equiv=refresh content="0;url={away}r"><a href="{away}a">Leave</a>' + CARDS)
        frame = preview(page)
        frame.get_by_text('Leave').click()
        page.wait_for_timeout(1500)
        assert frame.evaluate('document.title') != 'ran'
        assert contacted == [] and offsite == [], (contacted, offsite)
        page.locator('#sfNet').check()
        page.wait_for_timeout(2500)
        assert contacted, 'the tick box lets the preview load pictures'
        page.locator('#sfNet').uncheck()
        offsite.clear()

        # Friendly stops, then a long paste
        paste(page, '<p>one</p>'); assert 'No repeating items' in page.locator('#sfMsg').inner_text()
        paste(page, '<li v-for="x in y">{{x}}</li>'); assert 'template' in page.locator('#sfMsg').inner_text()
        paste(page, 'const App = () => <div'); assert 'compile' in page.locator('#sfMsg').inner_text()
        took = page.evaluate("""text=>{const d=new DataTransfer();d.setData('text/plain',text);const b=document.querySelector('#sfSrc');b.value='';const t=performance.now();b.dispatchEvent(new ClipboardEvent('paste',{clipboardData:d,bubbles:true,cancelable:true}));return performance.now()-t}""", CARDS + ' ' * 400000)
        assert took < 1500, took
        preview(page)

        # Offline after the first visit
        page.wait_for_function("navigator.serviceWorker.ready.then(r=>r.active?.state==='activated')", timeout=60000)
        page.reload(); page.wait_for_function('!!navigator.serviceWorker.controller', timeout=20000)
        context.set_offline(True)
        page.reload()
        page.locator('#cards button').filter(has_text='SIFTLING').click()
        for _ in range(3): page.locator('#sfSample').click(); page.wait_for_timeout(300)
        page.wait_for_function("document.querySelector('#sfNum').textContent==='8'", timeout=15000)
        context.set_offline(False)
        assert errors == [], errors

        # Phone width
        phone = browser.new_page(viewport={'width': 390, 'height': 844})
        phone.goto(home); phone.locator('#cards button').filter(has_text='SIFTLING').click(); phone.locator('#sfSample').click(); preview(phone)
        assert phone.evaluate('document.documentElement.scrollWidth') <= 390
        browser.close()
finally:
    server.shutdown()
    trap.close()
print('SIFTLING browser checks passed')
