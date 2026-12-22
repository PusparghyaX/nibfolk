"""SIFTLING inside the real extension. Its preview and folder scan must contact nothing.
Needs full Chromium (not the headless shell) and a display, for example: xvfb-run python3 tests/siftling-extension.py"""
import os
import socket
import tempfile
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright

root = str(Path(__file__).resolve().parents[1])
trap, contacted = socket.create_server(('127.0.0.1', 0)), []
def listen():
    while True:
        try: contacted.append(trap.accept()[1])
        except OSError: return
Thread(target=listen, daemon=True).start()
away = f'http://127.0.0.1:{trap.getsockname()[1]}/'
cards = '<div>' + ''.join(f'<div class="card"><img src="{away}{i}.png"><h3><a href="{away}{i}">Item {i}</a></h3><p>{i * 3} pts</p></div>' for i in range(8)) + '</div>'
html = (f'<!doctype html><html><head><link rel="stylesheet" href="{away}x.css"><link rel=preconnect href="{away}"><link rel="dns-prefetch" href="{away}"><script src="{away}x.js"></script>'
        f'<meta http-equiv=refresh content="0;url={away}r"></head><body><iframe title="a > b" src="{away}f"></iframe><embed src="{away}e"><object data="{away}o"></object><video src="{away}v.mp4"></video>'
        f'<style>.card{{background:url({away}b.png)}}</style>{cards}</body></html>')
jsx = f'export default function App(){{return <div><iframe src="{away}j"/><ul>{{[1,2,3,4,5].map(n=><li key={{n}}><b>Item {{n}}</b></li>)}}</ul></div>}}'

with sync_playwright() as pw, tempfile.TemporaryDirectory() as profile:
    context = pw.chromium.launch_persistent_context(profile, headless=False, executable_path=os.getenv('CHROMIUM'), args=['--no-sandbox', f'--disable-extensions-except={root}', f'--load-extension={root}'])
    page = context.new_page()
    page.goto('chrome://extensions')
    page.wait_for_timeout(700)
    found = page.evaluate('()=>new Promise(r=>chrome.developerPrivate.getExtensionsInfo(x=>r(x.map(e=>[e.id,e.manifestErrors.length]))))')
    assert len(found) == 1 and found[0][1] == 0, found
    page.goto(f'chrome-extension://{found[0][0]}/index.html')
    page.locator('#cards button').filter(has_text='SIFTLING').click()
    for text, count in ((html, '8'), (jsx, '5')):
        page.evaluate("t=>{const b=document.querySelector('#sfSrc');b.value=t;b.dispatchEvent(new Event('input'))}", text)
        page.wait_for_function("n=>document.querySelector('#sfNum').textContent===n", arg=count, timeout=15000)
        page.wait_for_timeout(1500)
        assert contacted == [], (count, contacted)
    page.evaluate("""async t=>{
      const root=await(await navigator.storage.getDirectory()).getDirectoryHandle('my-site',{create:true})
      for(const name of ['a.html','b.html']){const w=await(await root.getFileHandle(name,{create:true})).createWritable();await w.write(t);await w.close()}
      root.requestPermission=async()=>'granted';window.showDirectoryPicker=async()=>root
    }""", html)
    page.locator('#sfFolder').click()
    page.wait_for_function("()=>!document.querySelector('#sfTake').hidden", timeout=20000)
    page.wait_for_timeout(1500)
    assert page.locator('#sfPages button').count() == 2 and contacted == [], contacted
    page.locator('#sfPutIn').click()
    page.wait_for_function("()=>document.querySelector('#sfNote').textContent.includes('Saved in a.html')", timeout=9000)
    page.locator('#sfNet').check()
    page.wait_for_timeout(2500)
    assert contacted, 'the tick box lets the preview load pictures'
    context.close()
trap.close()
print('SIFTLING extension checks passed')
