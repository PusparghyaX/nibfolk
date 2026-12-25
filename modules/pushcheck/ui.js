import {isTextCandidate,markdownReport,scanRepo} from './engine.mjs'

const esc=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const findingId=item=>item.rule+'|'+item.file+'|'+item.line+'|'+item.title
const formatBytes=n=>n<1024?`${n} B`:n<1048576?`${(n/1024).toFixed(1)} KiB`:`${(n/1048576).toFixed(1)} MiB`

async function readSelection(list,onProgress){
  const selected=[...list]
  const root=selected[0]?.webkitRelativePath?.split('/')[0]||'repository'
  const files=[]
  for(let i=0;i<selected.length;i++){
    const file=selected[i]
    let path=file.webkitRelativePath||file.name
    if(path.startsWith(root+'/'))path=path.slice(root.length+1)
    if(!path||/(^|\/)\.git\//.test(path))continue
    let text=null
    if(isTextCandidate(path,file.size)){
      try{text=await file.text()}catch{}
    }
    files.push({path,size:file.size,text})
    if(i%50===0)onProgress?.(i+1,selected.length)
  }
  return {root,files}
}

const sampleFiles=()=>[
  {path:'.gitignore',size:24,text:'node_modules/\ndist/\n'},
  {path:'README.md',size:36,text:'# corp-example\n\nRun npm test.\n'},
  {path:'LICENSE',size:12,text:'Apache-2.0'},
  {path:'package.json',size:90,text:'{"name":"corp-example","scripts":{"test":"node --test"}}'},
  {path:'.env',size:60,text:'DATABASE_URL=postgres://localhost/app\nAPI_KEY=demo-secret-value-123456'},
  {path:'src/server.js',size:180,text:'<<<<<<< HEAD\nconst host = "payments.corp.internal";\n=======\nconst host = "10.17.2.9";\n>>>>>>> branch\nconsole.log(host);'},
  {path:'tests/server.test.js',size:80,text:'test.only("starts", () => { console.log("debug"); });'},
  {path:'.DS_Store',size:6148,text:null},
]

export function pushcheck(root){
  let result=null,repoName='repository',ignored=new Set(),filter='all'
  root.innerHTML=`
    <div class="pctop"><div><h2>PUSHCHECK</h2><p>A local sanity check before you push.</p></div><div class="pcactions"><button id="pcSample">Try sample</button><label class="pcpick">Choose repository<input id="pcFolder" type="file" webkitdirectory directory multiple></label></div></div>
    <div class="pcdrop" id="pcDrop"><b>Choose a repository folder</b><span>Files are read in this browser. Nothing is uploaded.</span><small>Best for source repositories under 10,000 files. The .git directory is skipped.</small></div>
    <div id="pcProgress" role="status"></div>
    <div id="pcReport" hidden>
      <div class="pcsummary"><div><span id="pcVerdict"></span><h3 id="pcHeading"></h3><p id="pcMeta"></p></div><div class="pcnumbers"><b id="pcBlocks"></b><b id="pcReviews"></b><b id="pcPasses"></b></div></div>
      <div class="pcscope"><b>What this check knows</b><span>It scans selected files and visible .gitignore rules. Optional .pushcheckignore patterns exclude intentional fixtures and bundled code from content checks. It cannot reliably know staged/tracked state or run tests from a web page.</span></div>
      <div class="pcfilters"><button data-filter="all" class="on">All findings</button><button data-filter="block">Blockers</button><button data-filter="review">Review</button><button data-filter="pass">Passed</button><span></span><button id="pcCopy">Copy report</button><button id="pcSave">Save .md</button><button id="pcClear">Clear</button></div>
      <div id="pcFindings"></div>
      <details class="pclimits"><summary>Limits of this browser check</summary><ul id="pcLimits"></ul><p>For exact Git state, also run <code>git status --short</code>, <code>git diff --check</code>, <code>git ls-files .env</code> and your project test command.</p></details>
    </div>`
  const $=id=>root.querySelector('#'+id)
  const folder=$('pcFolder'),progress=$('pcProgress'),report=$('pcReport'),findings=$('pcFindings')

  function secretScan(text){
    const table=StackStrip.createAliasTable()
    const scanned=StackStrip.strip(text,{noCut:true},table).report
    return scanned.secretList||[]
  }
  function render(){
    if(!result)return
    const visible=result.findings.filter(item=>!ignored.has(findingId(item)))
    const blocks=visible.filter(item=>item.severity==='block').length
    const reviews=visible.filter(item=>item.severity==='review').length
    const status=blocks?'block':reviews?'review':'ready'
    const labels={block:['BLOCK PUSH','Fix blockers before pushing'],review:['REVIEW','Check these items before pushing'],ready:['LOOKS READY','No blockers in the browser scan']}
    $('pcVerdict').className=status;$('pcVerdict').textContent=labels[status][0]
    $('pcHeading').textContent=labels[status][1]
    $('pcMeta').textContent=`${repoName} · ${result.files} files${result.excluded?` · ${result.excluded} excluded`:''} · ${formatBytes(result.bytes)} selected`
    $('pcBlocks').innerHTML=`${blocks}<small>block</small>`
    $('pcReviews').innerHTML=`${reviews}<small>review</small>`
    $('pcPasses').innerHTML=`${result.passes.length}<small>passed</small>`
    let html=''
    if(filter==='all'||filter==='block'||filter==='review'){
      const list=visible.filter(item=>filter==='all'||item.severity===filter)
      html+=list.map(item=>`<article class="pcfinding ${item.severity}"><span>${item.severity==='block'?'!':'?'}</span><div><b>${esc(item.title)}</b>${item.file?`<code>${esc(item.file)}${item.line?':'+item.line:''}</code>`:''}<p>${esc(item.detail)}</p><small>${esc(item.fix)}</small></div><button data-ignore="${esc(findingId(item))}" title="Dismiss this finding">Dismiss</button></article>`).join('')
    }
    if(filter==='all'||filter==='pass')html+=result.passes.map(item=>`<article class="pcfinding pass"><span>✓</span><div><b>${esc(item)}</b></div></article>`).join('')
    if(!html)html='<div class="pcempty">No findings in this view.</div>'
    findings.innerHTML=html
    findings.querySelectorAll('[data-ignore]').forEach(button=>button.onclick=()=>{ignored.add(button.dataset.ignore);render()})
    root.querySelectorAll('[data-filter]').forEach(button=>button.classList.toggle('on',button.dataset.filter===filter))
  }
  function currentReport(){
    const kept=result.findings.filter(item=>!ignored.has(findingId(item)))
    return {...result,findings:kept,counts:{
      block:kept.filter(item=>item.severity==='block').length,
      review:kept.filter(item=>item.severity==='review').length,
      pass:result.passes.length,
    },status:kept.some(item=>item.severity==='block')?'block':kept.some(item=>item.severity==='review')?'review':'ready'}
  }
  function run(files,name){
    repoName=name;ignored=new Set();filter='all'
    result=scanRepo(files,{scanSecrets:secretScan})
    progress.textContent='';report.hidden=false
    $('pcLimits').innerHTML=result.limitations.map(item=>`<li>${esc(item)}</li>`).join('')
    render()
  }
  async function selected(list){
    if(!list?.length)return
    if(list.length>10000){progress.textContent='Folder is too large for this preview. Select a repository with 10,000 files or fewer.';return}
    report.hidden=true;progress.textContent='Reading repository locally…'
    try{
      const loaded=await readSelection(list,(done,total)=>progress.textContent=`Reading locally · ${done} / ${total}`)
      run(loaded.files,loaded.root)
    }catch(error){progress.textContent='Could not read this folder. '+String(error.message||error)}
    folder.value=''
  }
  folder.onchange=()=>selected(folder.files)
  $('pcSample').onclick=()=>run(sampleFiles(),'corp-example')
  root.querySelectorAll('[data-filter]').forEach(button=>button.onclick=()=>{filter=button.dataset.filter;render()})
  $('pcClear').onclick=()=>{result=null;report.hidden=true;progress.textContent='';folder.value=''}
  $('pcCopy').onclick=async()=>{if(!result)return;await navigator.clipboard.writeText(markdownReport(currentReport(),repoName));$('pcCopy').textContent='Copied';setTimeout(()=>$('pcCopy').textContent='Copy report',1200)}
  $('pcSave').onclick=()=>{if(!result)return;const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([markdownReport(currentReport(),repoName)],{type:'text/markdown'}));a.download=`pushcheck-${repoName.replace(/[^a-z0-9.-]+/gi,'-')}.md`;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)}
  return {open(){},close(){}}
}
