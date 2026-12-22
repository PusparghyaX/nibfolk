import {pref} from '../../core/storage.js'
import {OUTPUTS,cssOf,engineOf,flagsOf,loadParts,optsOf,pascal} from './codegen.mjs'
import {samples} from './samples.js'
import {siteFolder} from './folder.js'

const ext=location.protocol==='chrome-extension:'
const esc=value=>String(value).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
const FEATURES={
  search:['Search','One box that matches words in the fields you choose'],
  sort:['Sorting','A menu for cards, clickable headings for tables'],
  page:['Pages','Numbered pages or a Load more button'],
  filter:['Filters','A menu for each field with a few repeated values'],
}
const TYPES={text:'Text',number:'Number',date:'Date',dmy:'Date, d/m/y'}
const ORDER={text:['A to Z','Z to A'],number:['low to high','high to low'],date:['oldest first','newest first']}
const TAILWIND=/\b(flex|grid|rounded(-\w+)?|(p|m|px|py|mt|mb|gap)-\d+|text-(xs|sm|lg|xl|\dxl)|(bg|text|border)-\w+-\d{2,3})\b/g
const libs={}
const lib=name=>libs[name]??=fetch(new URL('../../vendor/siftling/'+name,import.meta.url)).then(r=>{if(!r.ok)throw Error('Could not load '+name);return r.text()})
const script=(code,nonce)=>`<script nonce="${nonce}">${code.replace(/<\/script/gi,'<\\/script')}<\/script>`

export function siftling(root){
  root.innerHTML=`
    <div class="sfTop"><div><h2>SIFTLING</h2><p>Adds search, sorting and pages to a list you already have.</p></div>
      <div class="sfRow"><button id="sfSample">Try sample</button><button id="sfOpen">Open file</button><button id="sfFolder">Open site folder</button><input type="file" id="sfFile" accept=".html,.htm,.jsx,.tsx,.js,.txt,.css" multiple hidden><input type="file" id="sfDir" webkitdirectory multiple hidden></div></div>
    <div class="sfGrid">
      <div>
        <div id="sfSite" hidden>
          <div class="sfSiteTop"><span class="sfStep">1 &nbsp; Choose a page</span><button id="sfShut">Close folder</button></div>
          <p class="sfSiteName"><b id="sfSiteName"></b> <span id="sfSiteSay" role="status"></span></p>
          <div id="sfPages" class="sfPages"></div>
          <details id="sfRest" hidden><summary></summary><div id="sfRestList" class="sfPages"></div></details>
          <p id="sfSiteNote"></p>
        </div>
        <div id="sfPaste">
        <label class="sfStep" for="sfSrc">1 &nbsp; Paste your page or list</label>
        <textarea id="sfSrc" spellcheck="false" autocapitalize="off" autocomplete="off" placeholder="HTML, a React component, or a table copied from a web page or spreadsheet"></textarea>
        <p id="sfSay" role="status"></p>
        <details id="sfGrab"><summary>Optional: grab one list with its styling</summary>
          <p>Use this on your own site, on a computer.</p>
          <ol><li>Drag this to your bookmarks bar: <a id="sfGrabLink" href="#" draggable="true">Grab for SIFTLING</a></li><li>Open your site, press the bookmark, then click your list.</li><li>Come back and paste.</li></ol>
          <p>No bookmarks bar? Run the code in your page's Console instead.</p><button id="sfGrabCopy">Copy the Grab code</button></details>
        </div>
        <div id="sfOptions" hidden>
          <span class="sfStep" id="sfAddLabel">2 &nbsp; Choose what to add</span>
          <div class="sfMenu"><button id="sfAdd" class="dark" aria-expanded="false" aria-controls="sfPanel" aria-describedby="sfAddLabel"></button><div id="sfPanel" hidden></div></div>
          <div id="sfSet"></div>
          <details id="sfFieldBox"><summary id="sfFieldTitle"></summary><div id="sfFields"></div><button id="sfReset" hidden>Undo my changes</button></details>
        </div>
      </div>
      <div>
        <div class="sfFound"><b id="sfNum">0</b><div><span id="sfWhat"></span><select id="sfWhich" aria-label="Which list to use" hidden></select></div></div>
        <div class="sfStage"><div id="sfSlot"></div><div id="sfMsg" hidden></div></div>
        <p id="sfWarn"></p>
        <label class="sfCheck"><input type="checkbox" id="sfNet"> Let the preview load ${ext?'pictures and styles':'pictures, styles and scripts'} from the web</label>
      </div>
    </div>
    <div id="sfTake" hidden>
      <div class="sfRow"><span class="sfStep" id="sfThree">3 &nbsp; Take the code</span><button id="sfPutIn" class="dark sfPut"></button><button id="sfPutOut" class="sfPut">Remove</button><button id="sfZip" class="sfPut"></button><select id="sfOut" aria-label="Code format"></select><button id="sfCopy" class="dark">Copy</button><button id="sfSave">↓ Save</button><small id="sfSize"></small></div>
      <label class="sfCheck sfPut" id="sfAlso"><input type="checkbox" id="sfAlsoOn"><span><span id="sfAlsoText"></span><small id="sfAlsoList"></small></span></label>
      <p id="sfNote" role="status"></p><pre id="sfCode" tabindex="0"></pre>
    </div>`
  const $=id=>root.querySelector('#'+id)
  let S={src:'',css:'',on:{search:true,sort:true,page:true,filter:false},size:0,more:false,start:'',pick:0,edits:{},out:'html',web:false,view:'',away:0}
  let found=null,M=null,frame=null,typing=0,slow=0,result='',ready=null,ticket=0,folder=null
  const probes=new Map()

  function message(title,...lines){
    clearTimeout(slow)
    $('sfMsg').hidden=!title
    $('sfMsg').innerHTML=title?`<b>${esc(title)}</b>`+lines.map(l=>`<p>${esc(l)}</p>`).join(''):''
  }
  function stop(title,...lines){
    M=found=null;message(title,...lines)
    $('sfNum').textContent='0';$('sfWhat').textContent='Nothing to work with yet';$('sfWhich').hidden=true
    $('sfSay').textContent=S.src.trim()?title+'.':'';paint()
  }

  // Until the person allows it, pasted scripts don't run and nothing is fetched. Only our own nonced scripts work.
  function stage(body,{parts,nonce,job,head='',css='',web=false,margin='16px'}){
    const all={search:1,sort:1,filter:1,heads:1,menu:1,numbers:1,more:1,empty:1}
    // Browsers can connect to a frame or a hinted address before they apply the policy, so those addresses are taken out too.
    if(!web)body=body.replace(/<(?:iframe|frame|embed)\b(?:[^>"']|"[^"]*"|'[^']*')*>/gi,tag=>tag.replace(/([\s"'])src\s*=/gi,'$1data-src=')).replace(/<link\b(?:[^>"']|"[^"]*"|'[^']*')*>/gi,tag=>/\brel\s*=\s*["']?[^"'>]*\b(preconnect|dns-prefetch|prefetch|preload|modulepreload|prerender)\b/i.test(tag)?'':tag)
    const rule=web?'':`<meta http-equiv="x-dns-prefetch-control" content="off"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'nonce-${nonce}'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; form-action 'none'">`
    return '<!DOCTYPE html><meta charset="utf-8">'+rule+'<meta name="viewport" content="width=device-width"><style>:where(body){margin:'+margin+';font-family:system-ui,sans-serif}img[data-siftling-gone]{background:#d9d9d9;min-width:24px;min-height:24px;content:url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' width=\'4\' height=\'3\'/%3E")}</style>'
      +(css?`<style>${css.replace(/<\/style/gi,'<\\/style')}</style>`:'')+head
      +`<script type="application/json" id="siftling-job">${JSON.stringify(job).replace(/</g,'\\u003c')}<\/script>`+script(parts.harness.replace('/*CORE*/',()=>engineOf(all)),nonce)
      +body.replace(/^\s*<!doctype[^>]*>/i,'').replace(/<meta[^>]+http-equiv=["']?(refresh|content-security-policy|x-dns-prefetch-control)[^>]*>/gi,'')
  }
  const onceOnly=()=>[...crypto.getRandomValues(new Uint8Array(12))].map(n=>n.toString(16).padStart(2,'0')).join('')
  function framed(page,props){
    const el=Object.assign(document.createElement('iframe'),props)
    el.setAttribute('sandbox','allow-scripts')
    if(ext){el.src=new URL('./stage.html',import.meta.url).href;el.page=page}else el.srcdoc=page
    return el
  }
  // Reads one page of a folder out of sight, with the same finder the preview uses.
  async function probe(html){
    const parts=await(ready??=loadParts()),el=framed(stage(html,{parts,nonce:onceOnly(),job:{scan:1}}),{className:'sfProbe',tabIndex:-1,ariaHidden:'true'})
    return new Promise(done=>{
      const end=m=>{clearTimeout(late);probes.delete(el);el.remove();done({n:m.n||0,thing:m.thing||'',fit:m.fit||0,full:m.full||0,all:m.all||0})}
      const late=setTimeout(end,8000,{})
      probes.set(el,end);root.append(el)
    })
  }

  async function load(){
    const mine=++ticket
    S.pick=0;S.edits={};S.size=0;S.start='';M=found=null
    $('sfWarn').textContent='';frame?.remove();frame=null
    let src=(S.view||S.src).trim()
    if(!src)return folder.active?stop('Your page will show here'):stop('Paste a page, a list or a table to start','Or press Try sample. Have a whole site? Press Open site folder. Everything stays in this browser.')
    if(!/<[a-z!]/i.test(src))return stop('That doesn’t look like markup','Paste HTML or a React component, or copy a table from a web page or spreadsheet and paste it here.')
    if(!S.view&&/\bv-for=|<script setup|\{#each|\*ngFor|@for\s*\(|\{%\s*for|<\?php/.test(src))return stop('This is a template, so the items aren’t in it yet','Open your page in a browser, right-click the list, choose Inspect, then Copy outerHTML, and paste that here.')
    S.jsx=!S.view&&/className=|=>\s*\(?\s*<|\.map\(\s*\(|export\s+default|^\s*import\s.+from\s/m.test(src)&&!/<!doctype|<html/i.test(src)
    if(!S.jsx&&/^\s*<(tr|t[dh]|tbody|thead)\b/i.test(src))src='<table>\n'+src+'\n</table>'
    if(!S.jsx&&/^\s*<li\b/i.test(src))src='<ul>\n'+src+'\n</ul>'
    S.html=src
    const own=/tailwindcss/.test(src)
    S.tailwind=!S.view&&!own&&new Set(src.match(TAILWIND)||[]).size>4&&(S.jsx||!/<style|rel=["']?stylesheet/i.test(src))
    $('sfSay').textContent=$('sfWhat').textContent=S.jsx?'Rendering your component…':'Reading your page…'
    message('')
    try{
      const parts=await(ready??=loadParts())
      const nonce=onceOnly()
      const job={tailwind:S.tailwind||(own&&S.web),web:S.web}
      let head=''
      if(S.jsx){
        const {transform}=await import('../../vendor/siftling/sucrase.min.mjs')
        const code=/export|function\s+[A-Z]|(const|let|var|class)\s+[A-Z]/.test(src)?src:'export default () => (<>'+src+'</>)'
        job.react={code:transform(code,{transforms:['jsx','typescript','imports'],production:true}).code,last:[...code.matchAll(/(?:function|const|let|class)\s+([A-Z]\w*)/g)].pop()?.[1]}
        head+=script(await lib('react.min.js'),nonce)+script(await lib('react-dom.min.js'),nonce)
      }
      if(S.tailwind)head+=script(await lib('tailwind.min.js'),nonce)
      if(mine!==ticket)return
      const page=stage(S.jsx?'':src,{parts,nonce,job,head,css:S.css,web:S.web,margin:S.tailwind?0:'16px'})
      frame=framed(page,{id:'sfFrame',title:'Live preview of your page'})
      $('sfSlot').replaceChildren(frame)
      if(S.view&&S.away&&!S.web)$('sfWarn').textContent='Some of this page’s styling comes from the web. Tick the box below to see it with that too.'
      const sheets=S.jsx||S.css||S.web||S.view?[]:[...new DOMParser().parseFromString(src,'text/html').querySelectorAll('link[rel~="stylesheet"][href]')].map(l=>l.getAttribute('href').split(/[?#]/)[0].split('/').pop()).filter(Boolean)
      S.sheets=sheets.length
      if(sheets.length)$('sfWarn').textContent=sheets[0]+(sheets.length>1?` and ${sheets.length-1} more`:'')+' isn’t part of what you pasted, so some styling may be missing. Add the .css file with Open file and the controls will match your page.'
      slow=setTimeout(()=>stop('Couldn’t read that','Check for an unclosed tag, or paste just the list on its own.'),20000)
    }catch(error){
      if(mine===ticket)stop(S.jsx?'Your component didn’t compile':'Couldn’t read that',String(error.message||error).split('\n')[0].slice(0,300))
    }
  }

  addEventListener('message',e=>{
    if(!e.data||!e.source)return
    const m=e.data,from=[frame,...probes.keys()].find(el=>el&&el.contentWindow===e.source)
    if(!from)return
    if(m.siftlingStage&&from.page){const page=from.page;from.page=null;from.contentWindow.postMessage({siftlingPage:page},'*');return}
    if(from!==frame){if(m.siftling&&/scanned|error/.test(m.type))probes.get(from)(m);return}
    if(!m.siftling)return
    if(m.type==='images'&&!S.sheets)$('sfWarn').textContent=(S.view?'Pictures that aren’t in the folder':'Pictures from the web')+' show as grey boxes here. They’re unchanged in your '+(S.view?'page.':'code.')
    if(m.type==='size'&&m.h>0)frame.style.height=Math.max(280,Math.min(620,Math.ceil(m.h)))+'px'
    if(m.type==='error')stop(S.jsx?'Your component didn’t render':'Something in that page stopped',String(m.text).slice(0,300),...(S.jsx?['If it needs props or live data, open it in your browser, right-click the list, choose Inspect, then Copy outerHTML, and paste that instead.']:[]))
    if(m.type==='none'&&S.view)stop('No repeating items on this page','Choose another page. If a script builds the list, use Grab on the finished page instead.')
    else if(m.type==='none')stop('No repeating items found','Paste at least two cards, rows or list items that share the same structure.',...(!S.web&&/<script/i.test(S.src)?['If a script on the page builds the list, tick the box below to let it run.']:[]))
    if(m.type==='found'){
      found=m;S.pick=m.chosen
      const n=m.picks.length
      if(!S.size)S.size=(m.thing==='cards'||m.grid)&&n>8?(n>60?24:n>20?12:6):n>60?20:n>20?10:n>8?5:Math.max(1,Math.ceil(n/2))
      message('');run()
    }
  })

  // The preview runs the same code the person copies.
  function run(quiet){
    if(!found)return paint()
    M={...found,fields:found.fields.map(f=>({...f,...S.edits[f.key]}))}
    const on=flagsOf(M,S)
    frame.contentWindow.postMessage({type:'run',code:on.any?engineOf(on):'',opts:{...optsOf(M,S,on,true),css:cssOf(M)}},'*')
    paint(quiet)
    pref('siftling',{on:S.on,out:S.out,more:S.more})
  }

  function paint(quiet){
    $('sfAdd').textContent=Object.keys(FEATURES).filter(k=>S.on[k]).map(k=>FEATURES[k][0]).join(', ')||'Choose what to add'
    $('sfOptions').hidden=$('sfTake').hidden=!M
    if(!M)return
    const things=M.picks.length+' '+M.thing
    $('sfNum').textContent=M.picks.length
    $('sfWhat').textContent=`${M.thing} found, ${M.fields.length} field${M.fields.length===1?'':'s'} read from each`
    $('sfSay').textContent=things+' found. Try the preview.'
    $('sfWhich').hidden=M.choices.length<2
    $('sfWhich').innerHTML=M.choices.map((c,i)=>`<option value="${i}"${i===M.chosen?' selected':''}>${esc(c)}</option>`).join('')
    $('sfReset').hidden=!Object.keys(S.edits).length
    $('sfFieldTitle').textContent=`Fields it found (${M.fields.length})`
    const starts=M.fields.filter(f=>f.sort).flatMap(f=>['asc','desc'].map((d,i)=>[f.key+':'+d,f.label+', '+(ORDER[f.type]||ORDER.date)[i]]))
    const sizes=[...new Set([1,2,3,4,5,6,8,9,10,12,15,20,24,25,50,100,S.size])].sort((a,b)=>a-b)
    $('sfSet').innerHTML=(S.on.sort&&starts.length?`<label>Start sorted by<select id="sfStart"><option value="">Original order</option>${starts.map(([v,l])=>`<option value="${esc(v)}"${v===S.start?' selected':''}>${esc(l)}</option>`).join('')}</select></label>`:'')
      +(S.on.page?`<label>Items per page<select id="sfPer">${sizes.map(n=>`<option${n===S.size?' selected':''}>${n}</option>`).join('')}</select></label><label>Page control<select id="sfMore"><option value="">Numbered pages</option><option value="1"${S.more?' selected':''}>Load more button</option></select></label>`:'')
      +(S.on.filter&&!M.fields.some(f=>f.filter)?'<p>No field has a few repeated values. Open the fields below and tick Filter to use one anyway.</p>':'')
    if(!quiet)$('sfFields').innerHTML=M.fields.map(f=>`<div class="sfField" data-k="${esc(f.key)}"><input type="text" value="${esc(f.label)}" aria-label="Name of this field" maxlength="28"><select aria-label="Type of ${esc(f.label)}">${Object.entries(TYPES).map(([v,l])=>`<option value="${v}"${v===f.type?' selected':''}>${l}</option>`).join('')}</select><small>${esc(f.sample)}</small><span>${['search','sort','filter'].filter(k=>S.on[k]).map(k=>`<label><input type="checkbox" data-f="${k}"${f[k]?' checked':''}>${{search:'Search',sort:'Sort',filter:'Filter'}[k]}</label>`).join('')}</span></div>`).join('')
    const kind=S.view?'script':S.out,on=flagsOf(M,S),[,,make,note]=OUTPUTS[kind]
    $('sfOut').value=kind
    try{result=on.any?make(M,S,on):''}catch(error){result='';console.error(error)}
    $('sfCode').textContent=result||(on.any?'This page can’t be turned into a component. HTML page and Script tag still work.':'Choose at least one thing to add.')
    $('sfCopy').disabled=$('sfSave').disabled=!result
    const left=(kind==='react'||kind==='vue')&&M.left
    $('sfNote').textContent=note+(S.jsx&&S.out!=='hook'?' Click handlers and state from your component aren’t carried over. Use the hook option to keep them.':'')
      +(left&&left.handlers+left.scripts?` Left out: ${[left.handlers&&left.handlers+' inline handler'+(left.handlers>1?'s':''),left.scripts&&left.scripts+' script'+(left.scripts>1?'s':'')].filter(Boolean).join(' and ')}.`:'')
      +(S.out==='script'&&S.jsx?' For a React app use the hook option, because React owns that list.':'')
    $('sfSize').textContent=result?(new Blob([result]).size/1024).toFixed(1)+(S.out==='html'&&S.tailwind?' KB, loads Tailwind from the web':' KB, no libraries added'):''
    if(S.view)folder.paint(result,M,S.page)
  }

  $('sfPanel').innerHTML=Object.entries(FEATURES).map(([k,[l,d]])=>`<label><input type="checkbox" id="sfOn-${k}"><b>${l}</b><small>${d}</small></label>`).join('')
  $('sfOut').innerHTML=Object.entries(OUTPUTS).map(([k,[l]])=>`<option value="${k}">${l}</option>`).join('')
  const toggle=on=>{$('sfPanel').hidden=!on;$('sfAdd').setAttribute('aria-expanded',on)}
  $('sfAdd').onclick=()=>toggle($('sfPanel').hidden)
  $('sfPanel').onchange=e=>{S.on[e.target.id.slice(5)]=e.target.checked;run()}
  addEventListener('pointerdown',e=>{if(!e.target.closest?.('.sfMenu'))toggle(false)})
  addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('sfPanel').hidden){toggle(false);$('sfAdd').focus()}})

  const use=(text,css='')=>{if(folder.active)$('sfShut').click();S.src=$('sfSrc').value=text;S.css=css;load()}
  folder=siteFolder({$,root,probe,
    show(view,source='',away=0,page=null){S.view=view||'';S.src=source;S.css='';S.away=away;S.page=page;$('sfThree').innerHTML='3 &nbsp; Add it to your site';$('sfCopy').textContent='Copy script';load()},
    leave(){S.view='';S.src=$('sfSrc').value;$('sfThree').innerHTML='3 &nbsp; Take the code';$('sfCopy').textContent='Copy';load()}})
  let next=0
  $('sfSample').onclick=()=>{const list=Object.values(samples);use(list[next++%list.length][1]());$('sfSample').textContent='Another sample'}
  $('sfSrc').oninput=()=>{S.src=$('sfSrc').value;clearTimeout(typing);typing=setTimeout(load,450)}
  $('sfSrc').addEventListener('paste',e=>{
    const plain=e.clipboardData.getData('text/plain'),rich=e.clipboardData.getData('text/html'),box=$('sfSrc')
    const insert=text=>{e.preventDefault();box.setRangeText(text,box.selectionStart,box.selectionEnd,'end');box.oninput()}
    // Browsers insert a long paste very slowly, so put big ones in directly.
    if(/<[a-z]/i.test(plain)||!/<(table|li|article|div)\b/i.test(rich)){if(plain.length>15000)insert(plain);return}
    const part=(rich.match(/<!--StartFragment-->([\s\S]*?)<!--EndFragment-->/)||[,rich])[1]
    let text=/<table/i.test(rich)&&!/<table/i.test(part)?'<table>'+part+'</table>':part
    const table=new DOMParser().parseFromString(text,'text/html').querySelector('table')
    // Spreadsheets copy headings as plain cells. Words on top of a column with numbers means a heading row.
    if(table&&!table.querySelector('th')&&table.rows.length>2){
      const cell=(r,i)=>table.rows[r].cells[i]?.textContent.trim()||'',first=[...table.rows[0].cells]
      if(first.every(c=>c.textContent.trim()&&!/\d/.test(c.textContent))&&first.some((_,i)=>/\d/.test(cell(1,i))&&/\d/.test(cell(2,i)))){
        const head=table.createTHead().appendChild(table.rows[0])
        for(const c of [...head.cells]){const th=c.ownerDocument.createElement('th');th.textContent=c.textContent;c.replaceWith(th)}
      }
      text=table.outerHTML
    }
    insert(text)
  })
  async function take(list){
    const files=[...list],css=files.filter(f=>/\.css$/i.test(f.name)),page=files.find(f=>!css.includes(f))
    if(!files.length)return
    const styles=css.length?(await Promise.all(css.map(f=>f.text()))).join('\n'):S.css
    use(page?await page.text():S.src,styles)
  }
  $('sfOpen').onclick=()=>$('sfFile').click()
  $('sfFile').onchange=async e=>{const files=[...e.target.files];e.target.value='';await take(files)}
  root.addEventListener('drop',async e=>{
    e.preventDefault();e.stopPropagation()
    const files=[...e.dataTransfer.files],handle=await e.dataTransfer.items[0]?.getAsFileSystemHandle?.().catch(()=>null)
    if(handle?.kind==='directory')folder.openHandle(handle);else take(files)
  })
  $('sfNet').onchange=e=>{S.web=e.target.checked;if((S.view||S.src).trim())load()}
  $('sfWhich').onchange=e=>{S.edits={};S.start='';S.size=0;frame.contentWindow.postMessage({type:'choose',i:+e.target.value},'*')}
  $('sfSet').onchange=e=>{const {id,value}=e.target;if(id==='sfPer')S.size=+value;if(id==='sfMore')S.more=!!value;if(id==='sfStart')S.start=value;run();$(id)?.focus()}
  const edit=(el,patch)=>{const k=el.closest('.sfField').dataset.k;S.edits[k]={...S.edits[k],...patch};run(true)}
  $('sfFields').onchange=e=>{const t=e.target;if(t.dataset.f)edit(t,{[t.dataset.f]:t.checked});else if(t.localName==='select')edit(t,{type:t.value})}
  $('sfFields').oninput=e=>{if(e.target.type==='text'&&e.target.value.trim())edit(e.target,{label:e.target.value.trim()})}
  $('sfReset').onclick=()=>{S.edits={};run()}
  $('sfOut').onchange=e=>{S.out=e.target.value;run(true)}
  const flash=(button,text,back)=>{button.textContent=text;setTimeout(()=>button.textContent=back,1500)}
  $('sfCopy').onclick=async()=>{
    const label=S.view?'Copy script':'Copy'
    let ok=true
    try{await navigator.clipboard.writeText(result)}catch{const range=document.createRange();range.selectNodeContents($('sfCode'));getSelection().removeAllRanges();getSelection().addRange(range);ok=document.execCommand('copy')}
    flash($('sfCopy'),ok?'Copied':'Copy blocked',label)
  }
  $('sfSave').onclick=()=>{
    const a=document.createElement('a')
    a.href=URL.createObjectURL(new Blob([result],{type:'text/plain'}));a.download=OUTPUTS[S.out][1]||pascal(M)+(S.out==='vue'?'.vue':'.jsx');a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),5000)
  }
  $('sfGrabLink').onclick=e=>{e.preventDefault();flash($('sfGrabLink'),'Drag me, don’t click','Grab for SIFTLING')}
  $('sfGrabCopy').onclick=async()=>{let ok=true;try{await navigator.clipboard.writeText((await(ready??=loadParts())).grab)}catch{ok=false}flash($('sfGrabCopy'),ok?'Copied':'Copy blocked, drag the button instead','Copy the Grab code')}

  let opened=false
  return {async open(){
    if(opened)return
    opened=true
    const saved=await pref('siftling')
    if(saved?.on)Object.assign(S.on,saved.on)
    if(OUTPUTS[saved?.out])S.out=saved.out
    S.more=!!saved?.more
    for(const k in FEATURES)$('sfOn-'+k).checked=S.on[k]
    if(!S.src)stop('Paste a page, a list or a table to start','Or press Try sample. Have a whole site? Press Open site folder. Everything stays in this browser.')
    try{$('sfGrabLink').href='javascript:'+encodeURIComponent((await(ready??=loadParts())).grab)}
    catch{ready=null;stop('SIFTLING could not load its files','Reload the page while online, then try again.')}
  }}
}
