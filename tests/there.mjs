import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {describeTab,searchTabs} from '../modules/there/tabs.mjs'

const manifest = JSON.parse(readFileSync(new URL('../manifest.json', import.meta.url)))
assert.deepEqual(manifest.optional_permissions, ['tabs'])
assert(!manifest.permissions.includes('tabs'))
assert(!manifest.host_permissions)
assert.equal(manifest.action.default_popup, 'extension/popup.html')
assert.equal(manifest.incognito, 'not_allowed')
const tabs = [
  ['Stripe API docs', 'https://docs.stripe.com/api'],
  ['Stripe dashboard', 'https://dashboard.stripe.com/charges'],
  ['Café notes – sprint', 'https://example.org/plan%20v2'],
  ['Review · nibfolk', 'https://github.com/shouvik12/nibfolk/pull/42'],
  ['Review · nibfolk', 'https://github.com/shouvik12/nibfolk/pull/42'],
  ['東京の天気', 'https://example.org/jp'],
  ['Docs search', 'https://example.org/stripe'],
  ['Settings', 'chrome://settings/privacy'],
  ['The GitHub tab', 'https://example.org/path'],
  ['Example', 'https://name:pass@web.test/path?code=SECRET#HIDDEN'],
  ['Open', 'https://test.example'],
  ['Audio', 'https://a.test/%FF']
].map(([title,url],i) => ({title,url,id:i,windowId:i===4?2:1,index:i,incognito:false,lastAccessed:i+1}))
const rows = tabs.map(describeTab)
const ids = q => searchTabs(rows,q,1).map(r=>r.id)
assert.equal(ids('the stripe docs')[0], 0)
assert.equal(ids('find the strpie docs tab')[0], 0)
assert.equal(ids('strp dash')[0], 1)
assert.deepEqual(ids('cafe plan'), [2])
assert.deepEqual(ids('東京'), [5])
assert.deepEqual(ids('review nibfolk'), [3,4])
assert.deepEqual(ids('github 42'), [3,4])
assert.deepEqual(ids('privacy'), [7])
assert.deepEqual(ids('https://www.github.com/shouvik12/nibfolk/pull/42?extra=true#note'), [3,4])
assert.deepEqual(ids('https://example.org/plan%20v2'), [2])
assert.equal(searchTabs(rows.map(t=>({...t,active:t.id===3})), 'review nibfolk',1)[0].id,4)
assert.deepEqual(ids('secret'), [])
assert.deepEqual(ids('hidden'), [])
assert.deepEqual(ids('Open'), [10])
assert.deepEqual(ids('nibfolk nonexistent'), [])
assert(!JSON.stringify(rows).includes('pass@'))
assert.equal(ids('').length, tabs.length)
const many = Array.from({length:250},(_,id)=>describeTab({id,title:'Ticket '+id,url:'https://work.test/issue/'+id,windowId:1,index:id}))
assert.equal(searchTabs(many,'ticket 184',1)[0].id,184)
assert.equal(searchTabs(many,'ticket',1).length,250)
console.log('PASS · local search, duplicate URLs, accents, typos, filters on sensitive URL components and 250 results')

// Exercise the actual worker with a minimal Chrome API adapter.
let dispatch, allowed = true
const calls = []
const getURL = name => 'chrome-extension://test/' + name
globalThis.chrome = {
  runtime:{getURL,id:'test',onMessage:{addListener(fn){dispatch=fn}}},
  permissions:{contains:async spec=>{assert.deepEqual(spec,{permissions:['tabs']}); return allowed}},
  tabs:{
    get:async id=>{const t=tabs.find(t=>t.id===id);if(!t)throw Error('Closed');return t},
    update:async (id,opts)=>{calls.push(['tab',id,opts]);return chrome.tabs.get(id)}
  },
  windows:{
    get:async id=>({id,state:id===5?'minimized':'normal'}),
    update:async (id,opts)=>{calls.push(['win',id,opts])}
  }
}
await import('../extension/background.js')
const call = (m,url=getURL('extension/popup.html')) => new Promise(resolve => dispatch(m,{url,id:'test'},resolve))
const target = id => ({op:'switchTab',id,host:rows[id].host,path:rows[id].path})
assert.equal(await call(target(4),'https://example.org/'), undefined)
allowed = false
assert.equal((await call(target(4))).error, 'access')
allowed = true
assert.equal((await call({...target(4),id:736})).error,'stale')
assert.equal((await call({...target(4),path:'/changed'})).error,'stale')
tabs[4].incognito=true
assert.equal((await call(target(4))).error,'stale')
tabs[4].incognito=false
assert.equal(await call({op:'go',x:{url:'https://test.example'}}), undefined)
assert.deepEqual(calls,[])
tabs[4].windowId=5
assert((await call(target(4))).ok)
assert.deepEqual(calls,[['tab',4,{active:true}],['win',5,{state:'normal'}],['win',5,{focused:true}]])
calls.length = 0
assert((await call(target(0),getURL('index.html#there'))).ok)
assert.deepEqual(calls,[['tab',0,{active:true}],['win',1,{focused:true}]])
console.log('PASS · sender checks, revocation, private, closed, moved and minimized targets, exact tab ID and focus order')

allowed = false
calls.length = 0
chrome.runtime.getContexts = async () => [{documentUrl:getURL('index.html#there'),tabId:3}]
assert.equal(await call({op:'workspace'}),true)
assert.deepEqual(calls,[['tab',3,{active:true}],['win',1,{focused:true}]])
console.log('PASS · other utilities still open without a tabs grant')
