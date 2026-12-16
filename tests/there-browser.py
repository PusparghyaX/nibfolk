"""Run from project root with Playwright and full Chromium.

Ordinary web pages run the search UI and worker logic against a Chrome API
adapter. Tab titles, addresses, closing and focus are real Playwright pages.
Window grouping, audio, pin and permission state are simulated. No websites
are contacted. See there-native.py for an unpacked extension smoke test.
"""
import os, http.server, threading
from pathlib import Path
import asyncio
from playwright.async_api import async_playwright

class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args): pass

server=http.server.ThreadingHTTPServer(('127.0.0.1',0),Handler)
threading.Thread(target=server.serve_forever,daemon=True).start()
origin='http://127.0.0.1:%d/'%server.server_port
preview=os.getenv('PREVIEW_DIR')
async def shot(page, name):
    if preview: await page.screenshot(path=str(Path(preview)/(name+'.png')),full_page=True)

adapter = """
const event = () => {
  const listeners = new Set()
  return {addListener:fn=>listeners.add(fn), removeListener:fn=>listeners.delete(fn),
          emit:(...args)=>listeners.forEach(fn=>fn(...args))}
}
window.allow = false
window.permission = false
window.operations = []
const here = name => new URL('/'+name, location.href).href
const runtime = {
  getURL:here, id:'fixture', onMessage:event(),
  sendMessage:msg=>new Promise(resolve=>runtime.onMessage.emit(msg,{id:'fixture',url:location.href},resolve))
}
const permitted = spec => {
  if(JSON.stringify(spec)!=='{"permissions":["tabs"]}') throw Error('Unexpected permission')
}
const permissions = {
  contains:async spec=>{permitted(spec);return window.permission},
  request:async spec=>{permitted(spec);return window.permission=window.allow},
  remove:async spec=>{permitted(spec);window.permission=false;return true},
  onAdded:event(),onRemoved:event()
}
const tabs = {
  query:async opts=>{
    if(!window.permission || opts.windowType!=='normal') throw Error('Unexpected query')
    return window.listOpen()
  },
  get:async id=>{const tab=await window.getOpen(id);if(!tab)throw Error('Closed');return tab},
  update:async (id,opts)=>{
    if(!opts.active)throw Error('Expected activation')
    window.operations.push(['switch',id])
    await window.activate(id)
    return tabs.get(id)
  }
}
for(const key of ['onUpdated','onActivated','onRemoved','onAttached','onDetached','onMoved','onCreated','onReplaced'])
  tabs[key]=event()
const windows = {getCurrent:async()=>({id:1}),get:async id=>({id,state:'normal'}),
  update:async (id,opts)=>window.operations.push(['focus',id,opts.focused])}
Object.assign(window.chrome,{tabs,runtime,windows,permissions,commands:{
  getAll:async()=>[{name:'_execute_action',shortcut:'Alt+Shift+F'}]
}})
"""
async def run(driver):
    browser=await driver.chromium.launch(channel='chromium',executable_path=os.getenv('CHROMIUM'))
    context=await browser.new_context(service_workers='block',viewport={'width':1280,'height':820}, reduced_motion='reduce')
    context.set_default_timeout(8000)
    errors=[]
    context.on('weberror',lambda err:errors.append(str(err.error)))
    await context.route('https://**/*',lambda r:r.fulfill(content_type='text/html',body='<title>Local test</title>'))
    site=await context.new_page()
    await site.goto(origin)
    await site.click('#cards button:nth-child(5)')
    assert await site.locator('#hint').is_visible() and not await site.locator('#query').is_visible()
    await site.click('#enable')
    assert await site.locator('#install').is_visible()
    await site.keyboard.press('Escape')
    await site.set_viewport_size({'width':390,'height':844})
    assert await site.evaluate('document.documentElement.scrollWidth<=innerWidth')
    await shot(site,'mobile')
    await site.close()

    specs=[('nibfolk · Issue #42','github.com/shouvik12/nibfolk/issues/42'),
           ('API reference · Stripe','docs.stripe.com/api?key=neverdisplay#private'),
           ('Production dashboard','grafana.example/dashboards/production'),
           ('nibfolk · Issue #42','github.com/shouvik12/nibfolk/issues/42'),
           ('Research playlist','music.example/playlist'),
           ('Café notes','notes.example/design'),
           ('<img src=x onerror=alert(1)>','a.example/path')]
    specs.extend(('Draft '+str(i),'docs.example/d/'+str(i)) for i in range(7,25))
    pages={}
    async def create(i,title,host):
        p=await context.new_page()
        await p.goto('https://'+host)
        await p.evaluate('s=>document.title=s',title)
        # Disable Playwright's simulated focus so an assertion on the
        # selected document measures the browser's real tab focus.
        session=await context.new_cdp_session(p)
        await session.send('Emulation.setFocusEmulationEnabled',{'enabled':False})
        pages[i]=p
    for i,(title,host) in enumerate(specs):await create(i,title,host)
    async def tab(i):
        p=pages[i]
        if p.is_closed():return None
        return dict(id=i,windowId=2 if i==3 else 1,index=0 if i==3 else i,title=await p.title(),url=p.url,
                    active=i==8,incognito=False,pinned=i==2,audible=i==4,lastAccessed=100-i)
    async def tabs():
        return [t for i in pages if (t:=await tab(i))]
    async def activate(i):
        await pages[i].bring_to_front()
    async def attach(page):
        await page.expose_function('listOpen',tabs)
        await page.expose_function('getOpen',tab)
        await page.expose_function('activate',activate)
        await page.add_init_script(adapter)
        # Use the extension view for a loopback test page. All Chrome API
        # calls on this page are handled by the test adapter above.
        source=Path('modules/there/ui.js').read_text().replace("location.protocol === 'chrome-extension:'","true")
        await page.route('**/modules/there/ui.js',lambda r:r.fulfill(content_type='text/javascript',body=source))
        await page.goto(origin+'extension/popup.html')
        await page.evaluate("import('/extension/background.js').then(()=>true)")
        await page.wait_for_selector('#enable')
        await page.evaluate('() => { window.close=()=>{window.dismissed=true} }')
        await page.set_viewport_size({'width':440,'height':600})
        session=await context.new_cdp_session(page)
        await session.send('Emulation.setFocusEmulationEnabled',{'enabled':False})
    ui=await context.new_page()
    await attach(ui)
    assert not await ui.is_visible('#query') and 'Enable tab search' in await ui.inner_text('#enable'),(await ui.inner_text('body'),errors)
    await ui.click('#enable')
    await ui.wait_for_function("document.querySelector('#thereStatus').textContent.includes('declined')")
    assert not await ui.is_visible('#query') and 'Enable tab search' in await ui.inner_text('#enable'),(await ui.inner_text('body'),errors)
    await ui.evaluate('window.allow=true')
    await ui.click('#enable')
    await ui.wait_for_selector('#query')
    assert await ui.locator('#results [role=option]').count()==25
    assert await ui.evaluate("document.activeElement.id==='query'")
    assert not await ui.locator('#results img').count()
    assert 'neverdisplay' not in await ui.inner_text('#results')
    assert (await ui.locator('body').bounding_box())['height']<=600
    await shot(ui,'popup')
    for name,count in [('This window',24),('Audio',1),('Pinned',1),('All tabs',25)]:
        await ui.locator('.there-scopes button').filter(has_text=name).click()
        assert await ui.locator('#results [role=option]').count()==count
    await ui.fill('#query','nibfolk 42')
    assert await ui.locator('#results [role=option]').count()==2
    await ui.keyboard.press('ArrowDown')
    assert await ui.locator('[aria-selected=true]').get_attribute('id')=='there-tab-3'
    await ui.evaluate("document.body.classList.add('night')")
    await shot(ui,'duplicate')
    await ui.keyboard.press('Enter')
    await ui.wait_for_function("window.dismissed===true")
    assert await ui.evaluate('window.operations')==[['switch',3],['focus',2,True]],await ui.evaluate('window.operations')
    assert await pages[3].evaluate('document.hasFocus()') and not await pages[0].evaluate('document.hasFocus()')
    print('PASS · 25 real pages, permission states, filters, duplicate URL, keyboard and focus')
    await ui.bring_to_front()
    await ui.evaluate("window.dismissed=false; document.body.classList.remove('night')")
    await ui.fill('#query','strpie')
    await ui.click('#there-tab-1')
    await ui.wait_for_function("window.dismissed===true")
    assert await pages[1].evaluate('document.hasFocus()') and not await pages[3].evaluate('document.hasFocus()')
    await ui.bring_to_front()
    await ui.fill('#query','cafe')
    await pages[5].close()
    await ui.keyboard.press('Enter')
    await ui.wait_for_function("document.querySelector('#thereStatus').textContent.includes('closed')")
    assert await ui.locator('.there-empty').is_visible()
    assert len(await ui.evaluate('window.operations'))==4
    await create(25,'Café two','example.test/latest')
    await ui.evaluate('chrome.tabs.onCreated.emit()')
    await ui.wait_for_selector('#there-tab-25')
    await ui.fill('#query','nibfolk 42')
    await pages[0].close()
    await ui.evaluate("chrome.tabs.onRemoved.emit(0,{windowId:1})")
    await ui.wait_for_function("!document.querySelector('#there-tab-0')")
    assert not await ui.locator('[aria-selected=true]').count()
    await ui.keyboard.press('Enter')
    assert len(await ui.evaluate('window.operations'))==4
    await ui.keyboard.press('ArrowDown')
    assert await ui.locator('[aria-selected=true]').get_attribute('id')=='there-tab-3'
    await ui.click('#disableThere')
    await ui.wait_for_selector('#enable')
    assert not await ui.is_visible('#query') and not await ui.locator('[role=option]').count()
    assert not await ui.input_value('#query')
    assert not errors,errors
    print('PASS · typo, mouse, stale result, live refresh, revocation, mobile site and zero browser errors')
    await browser.close()
async def main():
    async with async_playwright() as driver: await run(driver)
    server.shutdown()

if __name__=='__main__':asyncio.run(main())
