import {compare,quiet,STAND} from './compare.mjs'
import {samples} from './samples.js'
import {render,imageSample,pixels} from './visual.js'

export function diffy(mask,workspace){
 const $=id=>document.getElementById(id),root=$('diffy')
 root.innerHTML='<div class="bar"><b>DIFFY</b><select aria-label="Comparison format" id="dType">'+Object.keys(samples).map(x=>'<option>'+x+'</option>').join('')+'</select><button id=dSample>Try sample</button><button id=dUse>Use workspace as Before</button><button id=dSwap>Swap</button><button id=dClear>Clear both</button></div><div class="grid">'+['Before','After'].map((name,i)=>
 '<article id=dSide'+i+'><div class=row>'+name+'<button id=dOpen'+i+'>Open file</button><input hidden type=file id=dFile'+i+'></div><textarea spellcheck=false aria-label="'+name+'" id=dText'+i+' placeholder="Paste or drop '+name.toLowerCase()+' here…"></textarea><div class=dFile id=dImg'+i+' hidden>Drop a PNG, JPEG or WebP</div></article>').join('')+'</div><div class=bar><button class=dark id=dRun>Compare →</button><label id=dNoise><input id=dIgnore type=checkbox checked> Ignore timestamps & IDs</label><label id=dOnly><input id=dChanges type=checkbox> Changes only</label><button id=dMask>Mask both with StripSafe</button><button id=dCopy hidden>Copy changes</button></div><div id=dReport><div role=status id=dSummary></div><small id=dHint></small><div id=dVisual></div><div id=dRows></div></div>'
 const type=$('dType'),texts=[$('dText0'),$('dText1')],summary=$('dSummary'),rows=$('dRows'),visual=$('dVisual')
 let images=[null,null],data=[],limit=200,revision=[0,0],masked=false
 function reset(message=''){
  summary.textContent=message;rows.replaceChildren();visual.replaceChildren();$('dHint').textContent=''
  $('dCopy').hidden=true;data=[];limit=200
 }
 function showImages(){
  images.forEach((img,i)=>{
   const div=$('dImg'+i);div.replaceChildren(img||'Drop a PNG, JPEG or WebP')
  })
 }
 function update(){
  const pics=type.value==='Images'
  texts.forEach((el,i)=>{el.hidden=pics;$('dImg'+i).hidden=!pics})
  for(const id of ['dMask','dOnly','dUse'])$(id).hidden=pics
  $('dNoise').hidden=type.value!=='Logs'
  showImages();reset()
 }
 function show(first=false){
  rows.replaceChildren()
  const dim=type.value==='Logs'&&$('dIgnore').checked
  const visible=$('dChanges').checked?data.filter(r=>r.kind!=='same'):data
  const idx=visible.findIndex(r=>r.kind!=='same')
  if(first)limit=Math.max(limit,idx+1)
  let target
  for(const [index,r] of visible.slice(0,limit).entries()){
   const group=document.createElement('div')
   if(index===idx)target=group
   if(r.path||r.kind!=='same'){
    const label=document.createElement('div');label.className='dMeta'
    label.textContent=[r.alert?'⚠ Check event':'',r.kind,r.path,r.note].filter(Boolean).join(' · ')
    group.append(label)
   }
   const pair=document.createElement('div');pair.className='dPair '+r.kind
   const calm=[r.a,r.b].map(item=>item&&dim&&r.kind!=='same'&&item.n===1&&!item.raw.includes(STAND)?quiet(item.raw):{text:item?.raw||'',ignored:[]})
   const words=r.kind==='changed'&&r.a.raw.length+r.b.raw.length<3000?Diff.diffWordsWithSpace(calm[0].text,calm[1].text,{maxEditLength:150}):null
   for(const [side,item] of [r.a,r.b].entries()){
    const cell=document.createElement('div'),left=[...calm[side].ignored]
    // Puts back what was ignored, dimmed, so only the real change is marked.
    const write=(text,marked)=>{
     for(const part of text.split(new RegExp('('+STAND+')'))){
      const ignored=part===STAND&&left.length
      if(!part)continue
      const s=document.createElement(marked&&!ignored?'mark':'span');s.textContent=ignored?left.shift():part
      if(ignored)s.className='dSkip'
      cell.append(s)
     }
    }
    if(item){
     if(item.line&&item.n===1)cell.append(item.line+'  ')
     if(item.n>1){
      const details=document.createElement('details'),title=document.createElement('summary')
      title.textContent=item.line+'   '+item.n+'× '+item.raw.split('\n')[0];details.append(title,item.raw);cell.append(details)
     }else if(words){
      for(const w of words){
       if(side?w.removed:w.added)continue
       write(w.value,w.removed||w.added)
      }
     }else if(item.raw)write(calm[side].text,false)
     else cell.append('↵')
    }
    pair.append(cell)
   }
   group.append(pair);rows.append(group)
  }
  if(visible.length>limit){
   const more=document.createElement('button');more.textContent='Show 200 more';more.onclick=()=>{limit+=200;show()};rows.append(more)
  }
  if(first)target?.scrollIntoView({block:'center'})
 }
 function run(){
  reset()
  try{
   const format=type.value,values=texts.map(t=>t.value)
   if(format==='Images'){
    if(!images.every(Boolean))throw Error('Choose two images first.')
    summary.textContent=pixels(visual,images);return
   }
   if(!values.some(Boolean))throw Error('Paste text or try a sample.')
   data=compare(...values,format,$('dIgnore').checked)
   const changed=data.filter(r=>r.kind!=='same'),first=changed[0]
   const total=k=>changed.filter(r=>r.kind===k).length
   summary.textContent=first?total('changed')+' changed · '+total('added')+' added · '+total('removed')+' removed':'No differences under these settings.'
   if(first){
    const jump=document.createElement('button')
    jump.textContent='First difference → '+(first.path||'line '+(first.b?.line||first.a.line))
    jump.onclick=()=>show(true);summary.append(jump)
   }
   $('dHint').textContent=(masked?'StripSafe applied. Review both sides before sharing. ':'')+
    (format==='Logs'?'Repeated events are grouped. '+changed.filter(r=>r.alert).length+' changed or added warning/error groups. '+($('dIgnore').checked?'Leading times, labelled PIDs, request IDs and UUIDs ignored for matching.':''):
    ['HTML','Markdown'].includes(format)?'Static preview. Scripts, navigation and external assets disabled.':'Before on the left · After on the right')
   if(['HTML','Markdown'].includes(format))render(visual,values,format)
   $('dCopy').hidden=!first;show()
  }catch(e){reset(e.message)}
 }
 type.onchange=update
 $('dSample').onclick=()=>{
  masked=false
  texts.forEach((t,i)=>{revision[i]++;if(type.value==='Images')images[i]=imageSample(i);else t.value=samples[type.value][i]})
  showImages();run()
 }
 $('dRun').onclick=run;$('dIgnore').onchange=run;$('dChanges').onchange=()=>show()
 $('dClear').onclick=()=>{texts.forEach((t,i)=>{revision[i]++;t.value=''});images=[null,null];masked=false;update()}
 $('dSwap').onclick=()=>{
  revision=revision.map(x=>x+1)
  if(type.value==='Images')images.reverse()
  else [texts[0].value,texts[1].value]=[texts[1].value,texts[0].value]
  showImages();run()
 }
 $('dUse').onclick=()=>{if(!workspace())return reset('Workspace is empty.');revision[0]++;texts[0].value=workspace();masked=false;reset()}
 $('dMask').onclick=()=>{
  const both=texts.map(t=>mask(t.value))
  texts.forEach((t,i)=>{revision[i]++;t.value=both[i]});masked=true;run()
 }
 $('dCopy').onclick=async()=>{
  try{
   await navigator.clipboard.writeText(data.filter(r=>r.kind!=='same').map(r=>[r.path,r.a&&'- '+r.a.raw,r.b&&'+ '+r.b.raw].filter(Boolean).join('\n')).join('\n'))
   $('dHint').textContent='Changes copied.'
  }catch{$('dHint').textContent='Clipboard unavailable. Select the output manually.'}
 }
 async function read(file,i){
  if(!file)return
  const id=++revision[i];reset();masked=false
  try{
   if(file.size>15000000)throw Error('File exceeds 15 MB.')
   if(/^image\/(png|jpeg|webp)$/.test(file.type)){
    const bitmap=await createImageBitmap(file)
    if(id!==revision[i]){bitmap.close();return}
    if(bitmap.width*bitmap.height>10000000){bitmap.close();throw Error('Image exceeds 10 megapixels.')}
    const c=document.createElement('canvas');c.width=bitmap.width;c.height=bitmap.height;c.getContext('2d').drawImage(bitmap,0,0);bitmap.close()
    images[i]=c;type.value='Images';update()
   }else{
    if(type.value==='Images'||file.size>1000000)throw Error('Choose a supported image or switch to a text mode (1 MB).')
    const value=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer())
    if(value.includes('\0'))throw Error('Choose a UTF-8 text file.')
    if(id===revision[i])texts[i].value=value
   }
  }catch(e){if(id===revision[i])reset(e.message)}
 }
 texts.forEach((t,i)=>{
  const input=$('dFile'+i),side=$('dSide'+i)
  t.oninput=()=>{revision[i]++;masked=false;reset()}
  $('dOpen'+i).onclick=()=>input.click()
  input.onchange=()=>{read(input.files[0],i);input.value=''}
  side.ondragover=e=>e.preventDefault()
  side.ondrop=e=>{e.preventDefault();e.stopPropagation();read(e.dataTransfer.files[0],i)}
  t.onpaste=e=>{if(e.clipboardData.files.length){e.preventDefault();read(e.clipboardData.files[0],i)}}
 })
 update()
}
