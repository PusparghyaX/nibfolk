import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

const origin='chrome-extension://nibfolk-test/'
let contexts=[], tabCount=0, registered=[], calls=[], messages=[]
let action, receive
globalThis.chrome={
  runtime:{
    id:'nibfolk-test',
    getURL:path=>origin+path,
    getContexts:async()=>contexts,
    sendMessage:async message=>messages.push(message),
    onMessage:{addListener:fn=>{receive=fn}},
  },
  action:{onClicked:{addListener:fn=>{action=fn}}},
  tabs:{
    create:async({url})=>{assert.equal(url,origin+'index.html');tabCount++;calls.push('create');return {id:7}},
    update:async(id,changes)=>{assert.equal(id,7);assert.deepEqual(changes,{active:true});calls.push('activate');return {windowId:8}},
  },
  windows:{
    get:async id=>{assert.equal(id,8);return {id,state:'minimized'}},
    update:async(id,changes)=>{assert.equal(id,8);calls.push(changes.state||'focus')},
  },
  scripting:{
    getRegisteredContentScripts:async()=>registered,
    registerContentScripts:async scripts=>{registered=scripts},
    unregisterContentScripts:async()=>{registered=[]},
  },
}
const worker=readFileSync(new URL('../extension/background.js',import.meta.url),'utf8')
  .replace("import {sites} from './sites.js'","const sites=['https://chatgpt.com/*']")
await import('data:text/javascript;base64,'+Buffer.from(worker).toString('base64'))
const settle=()=>new Promise(resolve=>setTimeout(resolve,0))
const send=(message,url,id='nibfolk-test')=>new Promise(resolve=>receive(message,{id,url},resolve))
const workspace=origin+'index.html'
action()
await settle()
assert.equal(tabCount,1)
contexts=[{documentUrl:workspace,tabId:7}]
action()
await settle()
assert.deepEqual(calls.slice(-3),['activate','normal','focus'])
assert.equal(tabCount,1,'toolbar should reuse its own workspace')
assert.equal(await send({op:'guard'},workspace),true)
assert.equal(registered[0].id,'protect')
assert.equal(await send({op:'incoming',text:'fictional sample'},'https://chatgpt.com/c/example'),true)
assert.deepEqual(messages.at(-1),{op:'review',text:'fictional sample',blob:undefined,name:undefined,target:7})
assert.equal(await send({op:'incoming',text:'not allowed'},'https://other.example/'),undefined)
assert.equal(await send({op:'incoming',text:'not allowed'},'https://chatgpt.com/','other-extension'),undefined)
assert.equal(messages.length,1)
contexts=[]
assert.equal(await send({op:'incoming',text:'new workspace'},'https://chatgpt.com/'),true)
assert.equal((await send({op:'ready'},workspace)).text,'new workspace')
assert.equal(await send({op:'ready'},workspace),null)
assert.equal(await send({op:'off'},workspace),true)
assert.deepEqual(registered,[])
const manifest=JSON.parse(readFileSync(new URL('../manifest.json',import.meta.url),'utf8'))
assert(!manifest.action.default_popup)
assert(!(manifest.optional_permissions||[]).includes('tabs'))
assert(!(manifest.permissions||[]).includes('tabs'))
console.log('PASS: toolbar launch, workspace reuse, authorized paste review, pending delivery, reset and reduced permissions')
