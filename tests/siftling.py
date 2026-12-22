"""SIFTLING browser checks. Requires Playwright and Chromium."""
import os
import socket
import tempfile
import zipfile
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
        message = lambda words: page.wait_for_function("w=>document.querySelector('#sfMsg').textContent.includes(w)", arg=words, timeout=15000)
        paste(page, '<p>one</p>'); message('No repeating items')
        paste(page, '<li v-for="x in y">{{x}}</li>'); message('template')
        paste(page, 'const App = () => <div'); message('compile')
        took = page.evaluate("""text=>{const d=new DataTransfer();d.setData('text/plain',text);const b=document.querySelector('#sfSrc');b.value='';const t=performance.now();b.dispatchEvent(new ClipboardEvent('paste',{clipboardData:d,bubbles:true,cancelable:true}));return performance.now()-t}""", CARDS + ' ' * 400000)
        assert took < 1500, took
        preview(page)

        # A whole site folder. The browser's private storage stands in for the folder picker, with real file handles.
        item = lambda n: f'<li class="tool"><h3><a href="{n}.html">Tool {n}</a></h3><img src="../pic.svg"><b class="stars">{n * 37 % 50} stars</b></li>'
        tools = lambda ids: '<!doctype html>\r\n<html><head><link rel="stylesheet" href="/css/site.css?v=1"></head>\r\n<body>\r\n<nav><a href="/">Home</a><a href="/a">A</a><a href="/b">B</a></nav>\r\n<ul class="tools">' + ''.join(map(item, ids)) + '</ul>\r\n</body>\r\n</html>\r\n'
        folder = {
            'index.html': tools(range(1, 13)), 'more/tools.html': tools(range(20, 31)), 'about.html': '<nav><a>1</a><a>2</a></nav><p>One</p><p>Two</p>',
            'layout.html': '<body><ul>{% for x in y %}<li>{{ x }}</li>{% endfor %}</ul></body>', 'css/site.css': '@import "deep.css";', 'css/deep.css': '.tool{color:rgb(1, 2, 3)}',
            'pic.svg': '<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"/>', 'node_modules/x/index.html': tools(range(1, 40)),
        }
        site = context.new_page(); site.on('pageerror', lambda e: errors.append(str(e))); site.goto(home)
        site.locator('#cards button').filter(has_text='SIFTLING').click()
        site.evaluate('''async files=>{
          const root=await(await navigator.storage.getDirectory()).getDirectoryHandle('my-site',{create:true})
          const place=async(path,make)=>{const parts=path.split('/');let dir=root;for(const p of parts.slice(0,-1))dir=await dir.getDirectoryHandle(p,{create:make});return dir.getFileHandle(parts.at(-1),{create:make})}
          window.write=async(path,text)=>{const w=await(await place(path,true)).createWritable();await w.write(text);await w.close()}
          window.read=async path=>new TextDecoder('utf-8',{ignoreBOM:true}).decode(await(await(await place(path,false)).getFile()).arrayBuffer())
          for(const [p,t] of Object.entries(files))await write(p,t)
          window.answer='granted';root.requestPermission=async()=>answer;window.showDirectoryPicker=async()=>root
        }''', folder)
        read = lambda path: site.evaluate('p=>read(p)', path)
        said = lambda words: site.wait_for_function("w=>document.querySelector('#sfNote').textContent.includes(w)", arg=words, timeout=15000)
        opened = lambda: site.wait_for_function("!document.querySelector('#sfTake').hidden", timeout=20000)
        site.locator('#sfFolder').click(); opened()
        assert site.eval_on_selector_all('#sfPages b', 'a=>a.map(x=>x.textContent)') == ['index.html', 'more/tools.html']
        assert '1 template skipped' in site.locator('#sfSiteNote').inner_text() and '1 other page' in site.locator('#sfRest summary').inner_text()
        inside = preview(site)
        assert inside.evaluate("getComputedStyle(document.querySelector('.tool')).color") == 'rgb(1, 2, 3)', 'local styles, through an @import'
        assert inside.evaluate("document.querySelector('.tool img').src.startsWith('data:image/svg+xml')"), 'local pictures'
        site.evaluate("answer='denied'"); site.locator('#sfPutIn').click(); said('didn’t allow')
        assert read('index.html') == folder['index.html']
        site.evaluate("answer='granted'"); site.locator('#sfAlsoOn').check(); site.locator('#sfPutIn').click(); said('Saved in 2 pages')
        for path in ('index.html', 'more/tools.html'):
            text = read(path)
            assert text.count('siftling:start') == 1 and text.index('siftling:end') < text.index('</body>') and '\n' not in text.replace('\r\n', ''), path
        assert all(read(p) == folder[p] for p in folder if p not in ('index.html', 'more/tools.html'))
        alone = context.new_page(); alone.set_content(read('more/tools.html')); alone.locator('input[type=search]').fill('tool 25')
        assert alone.locator('.tool').count() == 1
        alone.close()
        site.locator('#sfSet #sfPer').select_option('4'); site.locator('#sfPutIn').filter(has_text='Update').click(); said('Saved in index.html')
        assert read('index.html').count('siftling:start') == 1 and 'pageSize: 4' in read('index.html')
        site.locator('#sfPutOut').click(); said('Removed')
        assert read('index.html') == folder['index.html'], 'back to the original, byte for byte'
        # Someone else saves the file in between: their work wins
        site.evaluate("write('index.html','<p>mine</p>')"); site.locator('#sfPutIn').click()
        site.wait_for_function("document.querySelector('#sfMsg').textContent.includes('No repeating')", timeout=15000)
        assert read('index.html') == '<p>mine</p>'
        # Pages that a site generator rebuilds are shown, but never written
        site.evaluate('''async t=>{await write('_config.yml','title: x');await write('_site/list.html',t);await write('_layouts/default.html','---\\n---\\n<body>{{ content }}</body>')}''', folder['index.html'])
        site.locator('#sfFolder').click(); site.locator('[data-p="_site/list.html"]').click(); opened(); said('Jekyll rebuilds this page')
        assert site.locator('#sfPutIn').is_hidden() and '_layouts/default.html' in site.locator('#sfNote').inner_text()
        # Browsers without folder saving get the changed pages as a ZIP
        with tempfile.TemporaryDirectory() as tmp:
            for path, text in folder.items():
                (Path(tmp) / path).parent.mkdir(parents=True, exist_ok=True); (Path(tmp) / path).write_bytes(text.encode())
            site.evaluate('window.showDirectoryPicker=undefined')
            with site.expect_file_chooser() as chooser: site.locator('#sfFolder').click()
            chooser.value.set_files(tmp); site.wait_for_function("document.querySelector('#sfPages').children.length===2", timeout=20000); opened()
            site.locator('#sfPutIn').click(); said('Ready in index.html')
            with site.expect_download() as download: site.locator('#sfZip').click()
            with zipfile.ZipFile(download.value.path()) as z:
                assert z.namelist() == ['index.html'] and z.read('index.html').decode().count('siftling:start') == 1
        site.locator('#sfShut').click()
        assert site.locator('#sfSrc').is_visible() and site.locator('#sfPutIn').is_hidden() and site.locator('#sfCopy').text_content() == 'Copy'
        site.close()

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
