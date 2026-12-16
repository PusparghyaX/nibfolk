import {finder} from '../modules/there/ui.js'
import {diffy} from '../modules/diffy/ui.js'
import {fitter} from '../modules/fitcheck/ui.js'
import {draw} from '../core/folk.js'
import {pref} from '../core/storage.js'
import {clean} from '../modules/leantext/index.js'
import {protect,restore} from '../modules/stripsafe/index.js'
const $=id=>document.getElementById(id),ext=location.protocol==='chrome-extension:',src=$('src'),out=$('out'),status=$('receipt')
let mode=0,file,rules=await pref('rules')||{},keep=[],raw='',stats='',busy=false
const tools=[['StripSafe','Hide private details'],['leantext','Clean up documents'],['FITCHECK','Fit local models'],['DIFFY','See what changed'],['THERE!',ext?'Find open tabs':'Find tabs in Chrome']]
$('cards').innerHTML=tools.map(([name,job],i)=>'<button>'+draw(i)+'<span><b>'+name+'</b>'+job+'</span></button>').join('')
const tabFinder=finder($('finder'),{install:()=>$('install').showModal()})
const cardModes=[0,1,3,5,4]
const fit=fitter(()=>select(1))
diffy(s=>protect(s,rules,[],$('ops').checked).text,()=>src.value)
$('checkDoc').onclick=()=>select(3)
function reset(){ $('checkDoc').hidden=true;out.value='';status.textContent='';$('details').replaceChildren();keep=[];stats=''}
function select(i){
 if(busy)return
 $('diffy').hidden=i!==5;$('fit').hidden=i!==3;$('desk').hidden=i>=3;$('finder').hidden=i!==4
 Array.from($('cards').children).forEach((b,j)=>b.classList.toggle('on',cardModes[j]===i||(i===2&&j<2)))
 if(i===4){tabFinder.open();return}
 tabFinder.close()
 if(i===5)return; if(i===3){fit.open();return}
 mode=i;$('ops').parentElement.hidden=i===1;reset()
 document.querySelectorAll('nav button').forEach((b,j)=>b.classList.toggle('on',i===j))
 $('run').textContent=['Protect text →','Clean text →','Compress & Protect →'][i]
 $('title').textContent=['Protected text','Markdown','Protected Markdown'][i]
}
Array.from($('cards').children).forEach((b,i)=>b.onclick=()=>select(cardModes[i]))
document.querySelectorAll('nav button').forEach((b,i)=>b.onclick=()=>select(i))
select(0)
src.oninput=()=>{fit.document(null);file=null;reset();$('meter').textContent=src.value.length+' characters'}
$('wipe').onclick=()=>{src.value='';src.oninput()}
$('example').onclick=()=>{
 src.value=mode?'<main><h1>Acme incident report</h1>\n<p>Contact dev@acme.example about a timeout on db.acme.internal at 10.1.2.3.</p><div hidden>Internal navigation</div></main>':'09:41:07 ERROR  Connection timed out\n\nHost: db.acme.internal:5432\nClient: 10.1.2.3\nOwner: dev@acme.example\npassword=demoOnly123456\n\nRetrying db.acme.internal…'
 src.oninput();execute()
}
async function attach(f){
 if(!f||busy)return
 if(/\.(docx?|xlsx?|pptx?|zip|exe)$/i.test(f.name)){status.textContent='Unsupported file. Office documents require the CLI.';return}
 $('wipe').click()
 if(/\.(pdf|png|jpe?g|webp|bmp)$/i.test(f.name)){file=f;src.value=f.name;select(mode===1?1:2);$('meter').textContent='Document selected'}
 else{src.value=await f.text();src.oninput()}
}
$('upload').onclick=()=>$('file').click()
$('file').onchange=e=>{attach(e.target.files[0]);e.target.value=''}
document.ondragover=e=>e.preventDefault()
document.ondrop=e=>{if($('desk').hidden){e.preventDefault();return}e.preventDefault();attach(e.dataTransfer.files[0])}
src.onpaste=e=>{if(e.clipboardData.files.length){e.preventDefault();attach(e.clipboardData.files[0])}}
$('ops').onchange=()=>{if(!busy)reset()}
function mask(){
 let {text,report:r}=protect(raw,rules,keep,$("ops").checked)
 out.value=text
 status.textContent=stats+(r.state==='unchanged'?'Nothing masked · Review before sharing':(r.kinds.includes('log')?'Log · ':'')+[r.secrets+' secret'+(r.secrets===1?'':'s'),...Object.entries(r.replacements.reduce((a,x)=>{a[x.kind]=(a[x.kind]||0)+x.count;return a},{})).map(([k,n])=>n+' '+(k==='record'?'record ID'+(n===1?'':'s'):k==='directory'&&n!==1?'directories':k+(n===1?'':'s')))].join(' · ')+' · Review before sharing')
 $('details').replaceChildren()
 for(const x of r.replacements){
 const b=document.createElement('button')
 b.textContent=x.original+' → '+x.alias+' · Show this one'
 b.onclick=()=>{keep.push(x.original);mask()}
 $('details').append(b)
 }
}
async function execute(){
 if(busy||!src.value.trim())return
 busy=true;reset();src.readOnly=true
 for(const b of document.querySelectorAll('button'))b.disabled=true
 try{
 raw=src.value
 if(mode&&/^https?:\/\/\S+$/.test(raw.trim())){
 if(!ext)throw Error('Paste HTML here, or fetch the URL in the extension.')
 const u=new URL(raw.trim())
 if(!await chrome.permissions.request({origins:[u.origin+'/*']}))throw Error('Site access declined.')
 const res=await fetch(u,{credentials:'omit',redirect:'error'})
 if(!res.ok)throw Error('Page unavailable')
 raw=await res.text()
 }
 if(mode||file){
 status.textContent='Waking up leantext…'
 const r=await clean(raw,file)
 if(r.flags.length){status.textContent='Check failed. Original retained. '+r.flags.join(', ');if(mode===1)out.value=r.out;return}
 fit.document(r.after);$('checkDoc').hidden=false;raw=r.out;stats=(r.ocr?'OCR · ':'')+'≈ '+r.before+' → '+r.after+' tokens · '+Math.round(100*(1-r.after/Math.max(1,r.before)))+'% saved'
 if(mode===1){out.value=raw;status.textContent=stats;return}
 stats+=' · '
 }
 mask()
 }catch(e){status.textContent=String(e.message).slice(-220)}
 finally{busy=false;src.readOnly=false;for(const b of document.querySelectorAll('button'))b.disabled=false}
}
$('run').onclick=execute
document.onkeydown=e=>{if((e.ctrlKey||e.metaKey)&&e.key==='Enter'&&!$('desk').hidden)execute()}
$('restore').onclick=()=>{let r=restore(src.value);reset();out.value=r.text;status.textContent=r.count+' aliases restored · Secrets stay hidden'}
$('copy').onclick=async()=>{if(out.value){await navigator.clipboard.writeText(out.value);$('copy').textContent='Copied';setTimeout(()=>$('copy').textContent='Copy',1300)}}
$('save').onclick=()=>{if(!out.value)return;const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([out.value],{type:'text/plain'}));a.download=mode?'nibfolk.md':'nibfolk.txt';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)}
$('night').checked=!!await pref('night')
document.body.classList.toggle('night',$('night').checked)
$('night').onchange=e=>{document.body.classList.toggle('night',e.target.checked);pref('night',e.target.checked)}
$('rules').onchange=async e=>{try{
 const obj=JSON.parse(await e.target.files[0].text())
 if(!Object.values(obj).every(a=>Array.isArray(a)&&a.every(s=>typeof s==='string')))throw Error()
 await pref('rules',obj);rules=obj;$('info').textContent='Rules saved';reset()
}catch{$('info').textContent='Invalid file. Use arrays of strings.'}}
$('settings').onclick=()=>$('prefs').showModal()
$('get').onclick=()=>ext?$('prefs').showModal():$('install').showModal()
$('clear').onclick=async()=>{await pref();if(ext){await chrome.runtime.sendMessage({op:'off'});await chrome.permissions.remove(await chrome.permissions.getAll().then(x=>({origins:x.origins,permissions:x.permissions.filter(k=>k==='tabs')})))}else{for(const k of await caches.keys())if(k.startsWith('nibfolk-')&&k.endsWith(new URL('.',location.href).pathname))await caches.delete(k);await (await navigator.serviceWorker.getRegistration())?.unregister()}location.reload()}
$('guard').hidden=!ext
if(ext){
 $('get').textContent='Permissions'
 const {sites}=await import('../extension/sites.js')
 $('guard').onclick=async()=>{if(await chrome.permissions.request({origins:sites})){await chrome.runtime.sendMessage({op:'guard'});$('guard').textContent='Enabled · reload AI tabs'}}
 const ownTab=await chrome.tabs.getCurrent()
 function incoming(m){if(busy)return;select(0);if(m.blob){fetch(m.blob).then(r=>r.blob()).then(b=>attach(new File([b],m.name,{type:b.type}))).then(execute)}else{src.value=m.text;src.oninput();execute()}}
 chrome.runtime.onMessage.addListener(m=>{if(m.op==='review'&&ownTab?.id===m.target)incoming(m)})
 if(location.hash==='#there')select(4)
 const item=await chrome.runtime.sendMessage({op:'ready'})
 if(item)incoming(item)
}else if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js')

// Package the same local files that power the site. No workspace data is included.
$('safariNote').hidden=!(/Safari/i.test(navigator.userAgent)&&!/Chrome|Chromium|CriOS|Edg|FxiOS/i.test(navigator.userAgent))
$('downloadExt').onclick=async()=>{
 const button=$('downloadExt'),note=$('downloadStatus')
 button.disabled=true
 note.textContent='Preparing the extension…'
 try{
  const {zipSync}=await import('../vendor/fflate.mjs')
  async function read(path){
   const response=await fetch(path)
   if(!response.ok)throw Error(path)
   return response
  }
  const names=await (await read('web/assets.json')).json()
  const files={}
  for(let i=0;i<names.length;i+=6){
   await Promise.all(names.slice(i,i+6).map(async name=>{
    files[name]=new Uint8Array(await (await read(name)).arrayBuffer())
   }))
   note.textContent='Preparing files · '+Object.keys(files).length+' / '+names.length
  }
  const zip=zipSync(files,{level:0})
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([zip],{type:'application/zip'}))
  a.download='nibfolk-chrome-0.6.0.zip'
  document.body.append(a);a.click();a.remove()
  setTimeout(()=>URL.revokeObjectURL(a.href),60000)
  note.textContent='ZIP ready. Check Downloads, then follow the steps below.'
 }catch{
  note.textContent='Could not prepare the ZIP. Reload while online or download the source from GitHub below.'
 }finally{button.disabled=false}
}
