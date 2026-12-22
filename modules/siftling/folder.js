import {addCode,builder,codeIn,decode,hasCode,isBuilt,isPage,isTemplate,removeCode,sameList,skipFolder,targets,wrap} from './site.js'

const esc=value=>String(value).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
const MOST_FILES=20000,MOST_PAGES=400,BIG_PAGE=2e6
const plural=(n,one,many=one+'s')=>n.toLocaleString()+' '+(n===1?one:many)
const TYPES={png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',gif:'image/gif',webp:'image/webp',avif:'image/avif',svg:'image/svg+xml',ico:'image/x-icon',woff:'font/woff',woff2:'font/woff2',ttf:'font/ttf',otf:'font/otf'}

// In a real list nearly every item has the same fields. A dashboard of unlike cards doesn't.
const worthIt=({n,thing,fit,full,all})=>n>4&&fit>.5&&(full>1&&(thing==='rows'||full>=all/2)||n>9&&full===1&&all<3)

// Opens a folder of web pages, finds the ones with a long list and puts SIFTLING's code into them.
// `probe` reads one page in the sandbox, `show` opens it in the preview.
export function siteFolder({$,root,probe,show,leave}){
  let site=null,run=0

  const say=text=>$('sfSiteSay').textContent=text
  const has=page=>hasCode(page.text)
  const lists=()=>site.pages.filter(p=>p.good).sort((a,b)=>b.n-a.n||a.path.localeCompare(b.path))
  const short=page=>page.path.split('/').slice(/^index\./i.test(page.path.split('/').pop())?-2:-1).join('/')

  async function walk(dir,path='',out=[],names=[]){
    for await(const [name,handle] of dir.entries()){
      if(!path||path==='docs/')names.push(path+name)
      if(handle.kind==='directory'){if(!skipFolder(name))await walk(handle,path+name+'/',out,names)}
      else out.push({path:path+name,handle,file:()=>handle.getFile()})
      if(out.length>MOST_FILES)throw Error('big')
    }
    return {files:out,names}
  }
  const fromInput=list=>{
    const files=[],names=new Set()
    for(const file of list){
      const parts=file.webkitRelativePath.split('/').slice(1),path=parts.join('/')
      names.add(path);if(parts.length>1){names.add(parts[0]);names.add(parts.slice(0,2).join('/'))}
      if(!parts.slice(0,-1).some(skipFolder))files.push({path,file:async()=>file})
    }
    if(files.length>MOST_FILES)throw Error('big')
    return {files,names:[...names]}
  }

  async function open(name,read,dir=null){
    const mine=++run
    site=null;root.classList.add('site');$('sfPaste').hidden=true;$('sfSite').hidden=false
    $('sfSiteName').textContent=name;$('sfPages').replaceChildren();$('sfRest').hidden=true;$('sfSiteNote').textContent='';say('Looking through the folder…');show(null)
    let files,names
    try{({files,names}=await read())}
    catch(error){if(mine===run)say(error.message==='big'?`That folder has more than ${MOST_FILES.toLocaleString()} files. Open just the folder that holds your pages.`:'The browser couldn’t read that folder. Try opening it again.');return}
    if(mine!==run)return
    const tool=builder(names),map=new Map(files.map(f=>[f.path,f]))
    const all=files.filter(f=>isPage(f.path)).sort((a,b)=>a.path.split('/').length-b.path.split('/').length||a.path.localeCompare(b.path))
    site={name,dir,map,tool,pages:[],sheets:{},odd:0,templates:[],more:Math.max(0,all.length-MOST_PAGES),code:/\.(jsx|tsx|vue|svelte)$/.test(files.map(f=>f.path).find(p=>/\.(jsx|tsx|vue|svelte)$/.test(p))||'')}
    if(!all.length){say(site.code?'This folder has no HTML pages. For a React or Vue app, close the folder, open one component with Open file, and take the hook.':'No HTML pages in this folder.');return}
    const queue=all.slice(0,MOST_PAGES);let done=0
    const work=async()=>{
      for(let f;(f=queue.shift());){
        const file=await f.file().catch(()=>null)
        const text=file&&file.size<BIG_PAGE?decode(await file.arrayBuffer()):null
        if(mine!==run)return
        if(text===null)site.odd++
        else if(isTemplate(text))site.templates.push({path:f.path,layout:/<\/body\s*>/i.test(text)})
        else{
          const page={path:f.path,handle:f.handle,text,first:text,built:isBuilt(f.path,tool)}
          // The styles matter here: a hidden menu shouldn't count as the page's list.
          const seen=await probe(await dress(page,false))
          if(mine!==run)return
          Object.assign(page,seen,{good:has(page)||worthIt(seen)});site.pages.push(page)
        }
        done++;say(`Reading page ${done} of ${done+queue.length}…`)
        if(done%8===0)draw()
      }
    }
    await Promise.all([work(),work(),work(),work()])
    if(mine!==run)return
    draw()
    const good=lists()
    say(good.length?`${plural(good.length,'page')} with a list. Choose one.`:site.code?'No lists in the HTML. In a React or Vue app they live in the components, so close the folder, open one with Open file, and take the hook.':'No page here has a list of five or more items in its HTML. If a script builds your lists, use Grab on the finished page instead.')
    if(good.length&&!site.page)pick(good.find(p=>!has(p))||good[0])
  }

  function draw(){
    const row=p=>`<button data-p="${esc(p.path)}" aria-pressed="${p===site.page}"><b>${esc(p.path)}</b><span>${has(p)?'<em>✓ Added</em>':p.n?esc(p.n+' '+p.thing):''}</span></button>`
    const good=lists(),rest=site.pages.filter(p=>!p.good).sort((a,b)=>a.path.localeCompare(b.path))
    $('sfPages').innerHTML=good.map(row).join('')
    $('sfRest').hidden=!rest.length
    $('sfRest').querySelector('summary').textContent=plural(rest.length,'other page')
    $('sfRestList').innerHTML=rest.map(row).join('')
    $('sfSiteNote').textContent=[site.templates.length&&plural(site.templates.length,'template')+' skipped, because the items aren’t in them yet.',site.odd&&plural(site.odd,'page')+' skipped: too large, or not saved as UTF-8.',site.more&&`Only the first ${MOST_PAGES} pages were read.`].filter(Boolean).join(' ')
  }

  // ---- the page as it looks in the folder: its own styles, pictures and fonts, read from the folder and nowhere else
  const find=(page,link)=>targets(page,link).map(p=>site.map.get(p)).find(Boolean)
  async function dress(page,pictures=true){
    let room=8e6
    const plain=site.sheets
    const data=async(from,link)=>{
      const entry=find(from,link),type=entry&&TYPES[entry.path.split('.').pop().toLowerCase()]
      if(!type)return null
      const file=await entry.file().catch(()=>null)
      if(!file||file.size>2e6||file.size>room)return null
      room-=file.size
      return new Promise(done=>{const r=new FileReader();r.onload=()=>done(r.result.replace(/^data:[^;,]*/,'data:'+type));r.onerror=()=>done(null);r.readAsDataURL(file)})
    }
    const swap=async(text,pattern,change)=>{
      const parts=[];let at=0
      for(const m of text.matchAll(pattern)){parts.push(text.slice(at,m.index),await change(m));at=m.index+m[0].length}
      return parts.join('')+text.slice(at)
    }
    const sheet=(entry,depth=0)=>pictures?readSheet(entry,depth):plain[entry.path]??=readSheet(entry,depth)
    const readSheet=async(entry,depth)=>{
      let css=decode(await (await entry.file()).arrayBuffer())||''
      css=await swap(css,/@import\s+(?:url\(\s*)?["']?([^"')\s;]+)["']?\s*\)?([^;]*);/g,async m=>{const next=depth<4&&find(entry.path,m[1]);return next?(m[2].trim()?`@media ${m[2]}{`:'')+await sheet(next,depth+1)+(m[2].trim()?'}':''):m[0]})
      return pictures?swap(css,/url\(\s*(["']?)([^"')]+)\1\s*\)/g,async m=>{const d=await data(entry.path,m[2]);return d?`url("${d}")`:m[0]}):css
    }
    const attr=(tag,name)=>{const m=tag.match(new RegExp('\\s'+name+'\\s*=\\s*(?:"([^"]*)"|\'([^\']*)\'|([^\\s>]+))','i'));return m?(m[1]??m[2]??m[3]).replace(/&amp;/g,'&'):''}
    let html=removeCode(page.text)
    page.away=0
    html=await swap(html,/<link\b[^>]*>/gi,async([tag])=>{
      if(!/\bstylesheet\b/i.test(attr(tag,'rel'))||/\balternate\b/i.test(attr(tag,'rel')))return tag
      const entry=find(page.path,attr(tag,'href'))
      if(!entry){page.away++;return tag}
      return `<style${attr(tag,'media')?` media="${esc(attr(tag,'media'))}"`:''}>${(await sheet(entry)).replace(/<\/style/gi,'<\\/style')}</style>`
    })
    if(!pictures)return html
    html=html.replace(/<source\b[^>]*\ssrcset\s*=[^>]*>/gi,'')
    return swap(html,/<img\b[^>]*>/gi,async([tag])=>{
      const d=await data(page.path,attr(tag,'src'))
      return d?tag.replace(/\s(srcset|sizes|loading|src)\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi,'').replace(/^<img/i,()=>`<img src="${d}"`):tag
    })
  }

  async function pick(page){
    // Clear the last page's code at once, so it can never be added to this one.
    const here=site,turn=here.turn=(here.turn||0)+1
    code={text:'',M:null,page:null}
    here.page=page;here.said='';here.also=false;here.alike=null;draw();show(null)
    const html=await dress(page)
    if(site===here&&here.turn===turn)show(html,removeCode(page.text),page.away,page)
  }

  // ---- step 3, for the page that is open
  let code={text:'',M:null,page:null}
  function paint(text,M,from){
    if(!site?.page||from!==site.page)return
    code={text,M,page:from}
    const page=site.page,name=short(page),there=has(page),same=there&&codeIn(page.text)===wrap(text,page.text)
    if(site.alike===null&&!page.built){const parser=new DOMParser();site.alike=site.pages.filter(p=>p!==page&&!p.built&&!has(p)&&p.n>2&&sameList(parser.parseFromString(p.text,'text/html'),M))}
    $('sfPutIn').hidden=page.built;$('sfCopy').classList.toggle('dark',page.built)
    $('sfPutIn').disabled=!text||same
    $('sfPutIn').textContent=same?'✓ Added to '+name:(there?'Update ':'Add to ')+name
    $('sfPutOut').hidden=!there||page.built
    $('sfAlso').hidden=page.built||!site.alike?.length||there
    if(site.alike?.length){$('sfAlsoText').textContent=`Also add it to ${plural(site.alike.length,'page')} with the same kind of list`;$('sfAlsoList').textContent=site.alike.map(p=>p.path).join(', ')}
    $('sfAlsoOn').checked=!!site.also
    const changed=site.pages.filter(p=>!p.handle&&p.text!==p.first)
    $('sfZip').hidden=!changed.length
    $('sfZip').textContent='↓ Download '+plural(changed.length,'changed page')
    const layouts=site.templates.filter(t=>t.layout).map(t=>t.path).slice(0,2)
    $('sfNote').textContent=site.said||(page.built?`${site.tool.name} rebuilds this page, so code added here would be lost. Copy the script and paste it just before </body> in ${layouts.length?layouts.join(' or '):'the layout that makes this page'}.`
      :same?'The code sits just before </body>. Nothing else in the file was changed.'
      :/<meta[^>]+content-security-policy/i.test(page.text)?'This page has a security rule (Content-Security-Policy) that may block added scripts. Test it before you publish.'
      :page.handle?'Puts one script just before </body> and leaves the rest of the file alone. Your browser will ask before anything is saved.'
      :'Puts one script just before </body> and leaves the rest of the file alone. This browser can’t save into your folder, so you’ll download the changed pages.')
  }
  const repaint=()=>{draw();if(code.page)paint(code.text,code.M,code.page)}

  // Reads the file again first, so an edit made in another program is never overwritten.
  async function save(page,change){
    const fresh=page.handle?decode(await (await page.handle.getFile()).arrayBuffer()):page.text
    if(fresh===null||fresh!==page.text){if(fresh!==null)page.text=fresh;return 'moved'}
    const next=change(page.text)
    if(page.handle){const out=await page.handle.createWritable();await out.write(next);await out.close()}
    page.text=next
    return 'saved'
  }
  async function put(change,done){
    const here=site,page=here.page
    if(!page||code.page!==page)return
    try{
      if(page.handle&&await here.dir.requestPermission?.({mode:'readwrite'})==='denied'){here.said='Your browser didn’t allow saving, so nothing was changed. Press the button again to be asked again, or use Copy.';return repaint()}
      const also=here.also&&here.alike||[],saved=[],moved=[]
      for(const p of [page,...also])(await save(p,change)==='saved'?saved:moved).push(p)
      if(here!==site)return
      if(moved.includes(page)){await pick(page);here.said=`${page.path} was changed by another program, so SIFTLING read it again and didn’t save over it. Check the preview, then try again.`;return}
      here.alike=here.alike?.filter(p=>!saved.includes(p));here.also=false
      here.said=done(saved.length>1?plural(saved.length,'page'):page.path,!!page.handle)+(moved.length?` ${plural(moved.length,'page')} changed meanwhile and ${moved.length===1?'was':'were'} left alone.`:'')
      repaint()
    }catch(error){
      here.said=error.name==='NotAllowedError'||error.name==='SecurityError'?'Your browser didn’t allow saving, so nothing more was changed. Use Copy instead.':`${page.path} couldn’t be saved: ${error.message}`
      repaint()
    }
  }
  $('sfPutIn').onclick=()=>{const {text:mine}=code;put(text=>addCode(text,mine),(what,live)=>live?`Saved in ${what}. Open ${/ pages$/.test(what)?'one':'it'} in your browser to try it, then commit and push as usual.`:`Ready in ${what}. Download the changed pages and copy them over your folder.`)}
  $('sfPutOut').onclick=()=>put(removeCode,(what,live)=>`Removed from ${what}. The file is ${live?'back to how it was':'unchanged again'}.`)
  $('sfAlsoOn').onchange=e=>site.also=e.target.checked
  $('sfZip').onclick=async()=>{
    const {zipSync}=await import('../../vendor/fflate.mjs'),changed=site.pages.filter(p=>!p.handle&&p.text!==p.first),files={}
    for(const p of changed)files[p.path]=new TextEncoder().encode(p.text)
    const a=document.createElement('a')
    a.href=URL.createObjectURL(new Blob([zipSync(files)],{type:'application/zip'}));a.download=site.name.replace(/[^\w.-]+/g,'-')+'-siftling.zip';a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),60000)
  }

  const choose=e=>{const b=e.target.closest('button[data-p]');if(b){const page=site.pages.find(p=>p.path===b.dataset.p);if(page){pick(page).then(()=>root.querySelector(`button[data-p="${CSS.escape(page.path)}"]`)?.focus({preventScroll:true}))}}}
  $('sfPages').onclick=choose;$('sfRestList').onclick=choose
  const openHandle=dir=>open(dir.name,()=>walk(dir),dir)
  $('sfFolder').onclick=async()=>{
    if(!window.showDirectoryPicker)return $('sfDir').click()
    let dir
    try{dir=await showDirectoryPicker({id:'siftling',mode:'read'})}
    catch(error){if(error.name!=='AbortError')$('sfDir').click();return}
    openHandle(dir)
  }
  $('sfDir').onchange=e=>{const list=[...e.target.files];e.target.value='';if(list.length)open(list[0].webkitRelativePath.split('/')[0],async()=>fromInput(list))}
  $('sfFolder').hidden=!window.showDirectoryPicker&&!('webkitdirectory' in $('sfDir'))
  $('sfShut').onclick=()=>{run++;site=null;root.classList.remove('site');$('sfPaste').hidden=false;$('sfSite').hidden=true;$('sfCopy').classList.add('dark');leave()}
  return {openHandle,paint,get active(){return root.classList.contains('site')}}
}
