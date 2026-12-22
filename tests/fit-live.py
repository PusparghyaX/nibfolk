import http.server,threading,os
from playwright.sync_api import sync_playwright
server=http.server.ThreadingHTTPServer(('127.0.0.1',8198),http.server.SimpleHTTPRequestHandler);threading.Thread(target=server.serve_forever,daemon=True).start()
with sync_playwright() as s:
 b=s.chromium.launch(executable_path=os.getenv('CHROMIUM'),args=['--no-sandbox'])
 p=b.new_page();p.set_default_timeout(8000)
 p.on('pageerror',lambda e:print('ERROR',e))
 p.add_init_script("""window.ramHint=8;window.coreHint=10;window.gpuHint='Device A';
 Object.defineProperty(navigator,'deviceMemory',{get:()=>window.ramHint})
 Object.defineProperty(navigator,'hardwareConcurrency',{get:()=>window.coreHint})
 Object.defineProperty(navigator,'gpu',{value:{requestAdapter:async()=>({info:{description:window.gpuHint}})}})""")
 p.goto('http://127.0.0.1:8198/');click=p.click
 click('#cards button:nth-child(3)');p.wait_for_selector('.runner');click('#manualFit');p.select_option('#preset','m4')
 click('#confirm');p.wait_for_selector('#editMachine');print(p.inner_text('#summary'))
 p.wait_for_timeout(1300);width="()=>document.querySelector('#runners i').getBoundingClientRect().width";full=p.evaluate(width)
 click('#race');start=p.evaluate(width);p.wait_for_timeout(1300);assert start<full*.6 and abs(p.evaluate(width)-full)<1,('Replay race',start,full)
 click('#editMachine');p.fill('#ram','8');p.wait_for_timeout(100);print(p.inner_text('#summary'),p.inner_text('#liveState'),p.input_value('#ram'),p.is_visible('#hardware'));assert '8 GB RAM' in p.inner_text('#summary')
 assert 'Won’t fit' in p.locator('.runner').nth(1).inner_text()
 p.fill('#bw','55');assert '55 GB/s' in p.inner_text('#summary')
 p.fill('#reserve','9');assert not p.is_visible('#fitResults')
 click('#cancelMachine');p.wait_for_selector('#editMachine');assert '16 GB' in p.inner_text('#summary')
 p.evaluate("window.coreHint=6;window.gpuHint='Device B';window.ramHint=4;window.dispatchEvent(new Event('focus'))")
 p.wait_for_selector('#detected');print(p.inner_text('#changeText'));assert 'Apple M4' in p.inner_text('#summary')
 click('#reviewChanges');assert p.input_value('#cores')=='6';assert p.input_value('#chip')=='Device B'
 p.fill('#ram','24');click('#confirm');p.wait_for_selector('#editMachine')
 p.evaluate("window.dispatchEvent(new Event('focus'))");p.wait_for_timeout(500);assert not p.is_visible('#detected')
 p.evaluate("navigator.serviceWorker.ready.then(()=>true)");p.context.set_offline(True);p.reload()
 click('#cards button:nth-child(3)');p.wait_for_selector('#detected');assert '24 GB' in p.inner_text('#summary')
 click('#keepMachine');assert not p.is_visible('#detected')
 click('#editMachine');p.select_option('#preset','gpu');p.fill('#vram','6');assert '5.00 GiB available VRAM' in p.inner_text('#summary')
 click('#settings');click('#forgetMachine');click('#prefs button');assert p.is_visible('#autoFit');print('PASS')
