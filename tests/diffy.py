import http.server,threading,os
from playwright.sync_api import sync_playwright
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args): pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),Quiet)
threading.Thread(target=server.serve_forever,daemon=True).start()
with sync_playwright() as s:
 b=s.chromium.launch(executable_path=os.getenv('CHROMIUM'))
 p=b.new_page(viewport={'width':1350,'height':940})
 errors=[]
 p.on('pageerror',lambda e:(print(e),errors.append(e)))
 p.set_default_timeout(6000)
 p.goto('http://127.0.0.1:%s/'%server.server_port)
 p.wait_for_function('!!navigator.serviceWorker.controller')
 p.context.set_offline(True);p.reload()
 p.click('#cards button:nth-child(4)')
 for name,want in [('JSON','2 changed'),('YAML','-50.0%'),('Markdown','five'),('HTML','Buy now'),('Text','1 changed'),('Images','pixels changed'),('Logs','171.9%')]:
  p.select_option('#dType',name);p.click('#dSample')

  print(name,p.inner_text('#dSummary'))
  if name in ('Markdown','HTML'):
   if name=="HTML":assert p.frame_locator("#dVisual iframe").nth(1).locator("button").evaluate("e=>getComputedStyle(e).backgroundColor")=="rgb(0, 128, 128)"
   assert want in p.frame_locator('#dVisual iframe').nth(1).locator('body').inner_text()
  else:assert want in p.inner_text('#dReport'),p.inner_text('#dReport')
  if name=='Images':
   file={'name':'same.png','mimeType':'image/png','buffer':p.locator('#dImg0 canvas').screenshot()}
   for i in range(2):p.set_input_files('#dFile'+str(i),file)
   p.wait_for_timeout(150);p.click('#dRun');assert '0 pixels changed · 0.00%' in p.inner_text('#dSummary')
 assert '2×' in p.inner_text('#dRows')
 # What it ignores is dimmed, and only the real change is marked
 marks=p.eval_on_selector_all('#dRows mark','a=>a.map(x=>x.textContent.trim()).filter(Boolean)');dim=p.eval_on_selector_all('#dRows .dSkip','a=>a.map(x=>x.textContent)')
 assert '10:01:04' in dim and '11:32:03' in dim,dim
 assert marks and not any(':' in m or m.isdigit() for m in marks) and '8700ms' in marks,marks
 p.uncheck('#dIgnore');assert p.locator('#dRows .dSkip').count()==0 and p.locator('#dRows mark').count()>len(marks);p.check('#dIgnore')
 p.check('#dChanges');assert 'Database' not in p.inner_text('#dRows')
 p.click('#dSummary button')
 p.evaluate('scrollTo(0,0)');p.screenshot(full_page=True,path='/tmp/diffy.png')
 p.uncheck('#dIgnore');assert 'Database' in p.inner_text('#dRows')
 for i in range(2):p.fill('#dText'+str(i),'dev@acme.example ERROR '+str(i))
 p.click('#dMask');a,both=[p.input_value('#dText'+str(i)) for i in range(2)]
 assert 'dev@acme.example' not in a and a[:-1]==both[:-1],(a,both)
 p.click('#dSwap');assert p.input_value('#dText0')==both
 p.select_option('#dType','JSON');p.click('#dRun');assert not p.inner_text('#dRows')
 p.select_option('#dType','HTML');p.fill('#dText0','<script>throw Error(1)</script><img src="https://example.invalid/"><h2>Safe</h2>');p.click('#dRun')
 f=p.frame_locator('#dVisual iframe').first
 assert f.locator('h2').inner_text()=='Safe' and f.locator('img,script').count()==0
 p.set_viewport_size({'width':390,'height':844});p.click('#dSample')
 assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
 p.click('#dClear');assert not p.inner_text('#dReport')
 assert not errors
 print('Browser checks passed')
