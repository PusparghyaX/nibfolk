import os
from playwright.sync_api import sync_playwright
with sync_playwright() as s:
 b=s.chromium.launch(executable_path=os.getenv('CHROMIUM'),args=['--no-sandbox'])
 p=b.new_page();p.on('pageerror',lambda x:print(x))
 p.set_content('<textarea></textarea><input type=file><button style="margin-top:2000px">Cancel subscription</button>')
 p.evaluate("window.chrome={runtime:{id:'fixture',sendMessage:async m=>{window.last=m;return []}}}")
 p.add_script_tag(path='extension/guard.js')
 p.fill('textarea','dev@acme.example');p.press('textarea','Control+a');p.press('textarea','Control+c');p.fill('textarea','');p.press('textarea','Control+v')
 print('paste',p.evaluate('window.last'),p.input_value('textarea'))
 assert p.evaluate('window.last.text')=='dev@acme.example' and not p.input_value('textarea')
 with p.expect_file_chooser() as fc:p.click('input')
 fc.value.set_files('sample.stackstrip.json')
 p.wait_for_timeout(200);print('file',p.evaluate('window.last'))
 assert 'AcmeBilling' in p.evaluate('window.last.text')
 p.add_script_tag(path='modules/there/match.js');p.add_script_tag(path='modules/there/overlay.js')
 p.keyboard.type('the cancel button');p.wait_for_timeout(200);p.keyboard.press('Enter');p.wait_for_timeout(100)
 print('scroll',p.evaluate('scrollY'))
 assert p.evaluate('scrollY')>0
