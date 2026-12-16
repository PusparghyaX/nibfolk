import http.server, threading, os, json, zipfile
from pathlib import Path
from playwright.sync_api import sync_playwright

class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args): pass

server=http.server.ThreadingHTTPServer(('127.0.0.1',0),Quiet)
threading.Thread(target=server.serve_forever,daemon=True).start()
with sync_playwright() as s:
    browser=s.webkit.launch() if os.getenv('WEBKIT') else s.chromium.launch(executable_path=os.getenv('CHROMIUM'))
    rates={}
    for chip,ram in [('apple',None),('Apple M1 Pro',16),('Apple M5',16),('Apple M4',8),('NVIDIA GeForce RTX',None),('',8)]:
        page=browser.new_page()
        errors=[]
        page.on('pageerror',lambda err:errors.append(err))
        page.set_default_timeout(12000)
        page.add_init_script("""Object.defineProperty(navigator,'deviceMemory',{value:%s})
        Object.defineProperty(navigator,'hardwareConcurrency',{value:8})
        Object.defineProperty(navigator,'gpu',{value:{requestAdapter:async()=>({info:%s})}})"""%
          (json.dumps(ram),json.dumps(dict(description=chip,vendor=chip,architecture=chip))))
        page.goto('http://127.0.0.1:%d/'%server.server_port)
        click=page.click
        card='#cards button:nth-child(3)'
        click(card)
        page.wait_for_selector('#memorySizes')
        print(chip,ram,page.inner_text('#autoDetails'))
        assert not page.is_visible('#hardware')
        if ram:
            page.wait_for_selector('.runner')
            assert f'≈ {ram} GB' in page.inner_text('#summary')
        else:
            assert not page.is_visible('#fitResults')
        if chip=='apple':
            assert 'Apple GPU' in page.inner_text('#autoDetails') and 'Unified memory' in page.inner_text('#autoDetails')
            assert 'apple apple' not in page.inner_text('#fit').lower()
            click('#appleOptions button:text-is("Apple M1 Pro")')
            assert '200 GB/s' in page.inner_text('#autoDetails')
            click('#appleOptions button:text-is("Apple M5")')
            assert '153 GB/s' in page.inner_text('#autoDetails')
            page.screenshot(path='/tmp/auto-'+browser.browser_type.name+'.png')
        if chip in ('Apple M1 Pro','Apple M5'):
            assert ('200 GB/s' if chip.endswith('Pro') else '153 GB/s') in page.inner_text('#summary')
            rates[chip]=page.locator('[data-model="Qwen2.5-Coder-7B-Instruct"] .range').inner_text()
        if chip=='Apple M4':assert '120 GB/s' in page.inner_text('#summary')
        click('#memorySizes button:text-is("16 GB")')
        page.wait_for_selector('#editMachine')
        assert '16 GB '+('VRAM' if 'NVIDIA' in chip else 'RAM') in page.inner_text('#summary')
        if chip=='apple':
            page.evaluate('navigator.serviceWorker.ready.then(()=>true)')
            page.wait_for_function("!!navigator.serviceWorker.controller")
            server.shutdown()
            page.reload()
            click(card)
            page.wait_for_selector('#editMachine')
            assert '153 GB/s' in page.inner_text('#summary') and '16 GB RAM' in page.inner_text('#summary')
            click('#get')
            assert page.is_visible('#safariNote') == bool(os.getenv('WEBKIT'))
            with page.expect_download(timeout=20000) as dl:click('#downloadExt')
            with zipfile.ZipFile(dl.value.path()) as z:
                assert sorted(z.namelist())==json.loads(Path('web/assets.json').read_text())
                for name in z.namelist():assert z.read(name)==Path(name).read_bytes(),name
                print('Offline ZIP verified',len(z.namelist()))
            threading.Thread(target=server.serve_forever,daemon=True).start()
            if os.getenv("SAVE_ZIP"):dl.value.save_as(os.environ['SAVE_ZIP'])
        assert not errors,errors
        page.close()
    print(rates);assert len(set(rates.values()))==2
    print('PASS',browser.browser_type.name)
