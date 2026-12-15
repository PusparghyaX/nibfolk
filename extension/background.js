import {sites} from './sites.js'
import '../modules/there/match.js'
const url=chrome.runtime.getURL('index.html')
let pending
async function open(hash=''){
 const tab=(await chrome.tabs.query({url:url+'*'}))[0]
 if(!tab)return chrome.tabs.create({url:url+hash})
 await chrome.windows.update(tab.windowId,{focused:true})
 await chrome.tabs.update(tab.id,{active:true})
 if(pending){await chrome.tabs.sendMessage(tab.id,{op:'review',...pending}).catch(()=>chrome.runtime.sendMessage({op:'review',...pending}));pending=null}
 if(hash)await chrome.runtime.sendMessage({op:'showFinder'}).catch(()=>{})
}
chrome.action.onClicked.addListener(()=>open())
const allowed=()=>chrome.permissions.contains({permissions:['tabs','history','sessions'],origins:['https://*/*','http://*/*']})
chrome.commands.onCommand.addListener(async(_,tab)=>{
 if(!await allowed()||!/^https?:/.test(tab?.url))return open('#there')
 await chrome.scripting.executeScript({target:{tabId:tab.id},files:['modules/there/match.js','modules/there/overlay.js']}).catch(()=>open('#there'))
})
async function handle(m,s){
 const own=s.url?.startsWith(url)
 if(m.op==='incoming'&&sites.includes(new URL(s.url).origin+'/*')){
 pending={text:m.text,blob:m.blob,name:m.name}
 await open();return true
 }
 if(own&&m.op==='ready'){const p=pending;pending=null;return p}
 if(own&&m.op==='guard'){
 if(!(await chrome.scripting.getRegisteredContentScripts({ids:['protect']})).length)
 await chrome.scripting.registerContentScripts([{id:'protect',matches:sites,js:['extension/guard.js'],runAt:'document_start'}])
 return true
 }
 if(own&&m.op==='off'){pending=null;await chrome.scripting.unregisterContentScripts();return true}
 if(!await allowed())return []
 if(m.op==='find'&&m.q){
 const [tabs,hist,closed]=await Promise.all([chrome.tabs.query({}),chrome.history.search({text:'',startTime:0,maxResults:400}),chrome.sessions.getRecentlyClosed()])
 const rows=[]
 function add(t,extra){if(t&&/^https?:/.test(t.url))rows.push({title:(t.title||'')+' · '+t.url,url:t.url,...extra})}
 tabs.forEach(t=>add(t,{id:t.id,win:t.windowId}));closed.forEach(x=>add(x.tab,{session:x.tab?.sessionId}));hist.forEach(t=>add(t,{}))
 return rankFolk(m.q,rows.filter((x,i)=>rows.findIndex(y=>y.url===x.url)===i))
 }
 if(m.op==='go'){
 const x=m.x
 if(x.id){
 await chrome.windows.update(x.win,{focused:true});await chrome.tabs.update(x.id,{active:true})
 await chrome.scripting.executeScript({target:{tabId:x.id},func:()=>{
 const el=document.createElement('aside');el.textContent='☝ THERE!  '+document.title.slice(0,60)
 el.style.cssText='position:fixed;top:10px;left:20px;z-index:2147483647;background:#e1d5ff;color:#221b33;padding:14px;border:2px solid;border-radius:16px;font:bold 17px sans-serif'
 document.documentElement.append(el);setTimeout(()=>el.remove(),2600)
 }})
 }else if(x.session)await chrome.sessions.restore(x.session)
 else if(/^https?:/.test(x.url))await chrome.tabs.create({url:x.url})
 return true
 }
}
chrome.runtime.onMessage.addListener((m,s,reply)=>{handle(m,s).then(reply,()=>reply(null));return true})
