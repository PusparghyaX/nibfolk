import {loadAll, JSON_SCHEMA} from '../../vendor/diffy/js-yaml.mjs'

function fields(text,type){
 const docs=type==='JSON'?[JSON.parse(text)]:loadAll(text,{schema:JSON_SCHEMA})
 if(!docs.length)throw Error('No YAML document')
 const data=new Map()
 let budget=20000
 function walk(v,path,depth){
  if(typeof v==="number"&&(!Number.isFinite(v)||(Number.isInteger(v)&&!Number.isSafeInteger(v))))throw Error("Number outside safe range. Use Text mode.")
  if(--budget<0||depth>80||path.length>2048)throw Error('Configuration too complex')
  if(v===null||typeof v!=='object'||!Object.keys(v).length){
   data.set(path||'root',JSON.stringify(v));return
  }
  for(const k of Object.keys(v)){
   const key=Array.isArray(v)?'['+k+']':/^[\w-]+$/.test(k)?(path?'.':'')+k:'['+JSON.stringify(k)+']'
   walk(v[k],path+key,depth+1)
  }
 }
 docs.forEach((v,i)=>walk(v,docs.length>1?'document['+i+']':'',0))
 return data
}
const time=/^\s*\[?(?:\d{4}-\d\d-\d\d[T ])?\d\d:\d\d:\d\d(?:[.,]\d+)?(?:Z|[+-]\d\d:?\d\d)?\]?\s*/
const label=/\b(pid|request[_-]?id|req[_-]?id)(["']?\s*[:=]\s*["']?)[\w.-]+/gi
const uuid=/\b[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}\b/gi
function key(s){
 return s.replace(time,'').replace(label,'$1$2#').replace(uuid,'<uuid>')
}
// The same parts, kept for display: the text with a stand-in for each one, and what each stood for.
export const STAND='\uE000'
export function quiet(raw){
 const spots=[]
 const lead=raw.match(time)?.[0].trimEnd()
 if(lead)spots.push([0,lead.length])
 for(const m of raw.matchAll(label))spots.push([m.index+m[1].length+m[2].length,m.index+m[0].length])
 for(const m of raw.matchAll(uuid))spots.push([m.index,m.index+m[0].length])
 let text='',at=0
 const ignored=[]
 for(const [from,to] of spots.sort((a,b)=>a[0]-b[0])){
  if(from<at)continue
  text+=raw.slice(at,from)+STAND;ignored.push(raw.slice(from,to));at=to
 }
 return {text:text+raw.slice(at),ignored}
}
function lines(s,logs,ignore){
 const items=[]
 if(s==='')return items
 s.split(/\r?\n/).forEach((raw,i)=>{
  const k=logs&&ignore?key(raw):raw, prev=items.at(-1)
  if(logs&&prev?.k===k){prev.n++;prev.raw+='\n'+raw}
  else items.push({raw,k,n:1,line:i+1})
 })
 return items
}
const duration=/(\d+(?:\.\d+)?)\s*(ms|s|seconds?)\b/i
function note(a,b,path){
 if(!b&&/readinessProbe/.test(path))return 'Readiness setting removed'
 if(!a||!b)return ''
 if(a.k===b.k&&a.n!==b.n)return a.n+' → '+b.n+' occurrences'
 const x=a.k.match(duration),y=b.k.match(duration)
 if(x&&y&&a.k.replace(duration,'#')===b.k.replace(duration,'#')){
  const ms=m=>Number(m[1])*(m[2].toLowerCase()==='ms'?1:1000)
  if(ms(x))return ((ms(y)/ms(x)-1)*100).toFixed(1)+'% duration change'
 }
 if(path){
  const unit=/^"?(\d+(?:\.\d+)?)(Mi|Gi|Ki|m)?"?$/
  const u=a.k.match(unit),v=b.k.match(unit)
  if(u&&v&&u[2]===v[2]&&+u[1])return ((v[1]/u[1]-1)*100).toFixed(1)+'% change'
 }
 return ''
}
export function compare(left,right,type,ignore=true){
 if(left.length+right.length>1000000)throw Error('Use up to 1 million characters combined.')
 const rows=[],logs=type==='Logs'
 function add(a,b,path=''){
  const kind=!a?'added':!b?'removed':a.k===b.k&&a.n===b.n?'same':'changed'
  const alert=logs&&kind!=='same'&&b&&/\b(error|warn(?:ing)?|timeout|fatal|failed|exception)\b/i.test(b.k)
  rows.push({a,b,path,kind,alert,note:kind==='same'?'':note(a,b,path)})
 }
 if(['JSON','YAML'].includes(type)){
  const a=fields(left,type),b=fields(right,type)
  const get=(m,k)=>m.has(k)?{raw:m.get(k),k:m.get(k),n:1}:null
  for(const k of new Set([...a.keys(),...b.keys()]))add(get(a,k),get(b,k),k)
 }else{
  const a=lines(left,logs,ignore),b=lines(right,logs,ignore)
  const changes=Diff.diffArrays(a,b,{comparator:(x,y)=>x.k===y.k||(logs&&x.k.replace(duration,'#')===y.k.replace(duration,'#')),maxEditLength:3000,timeout:800})
  if(!changes)throw Error('Too many differences. Compare a smaller section.')
  let i=0,j=0
  for(let p=0;p<changes.length;p++){
   const part=changes[p]
   if(!part.added&&!part.removed){
    for(let n=0;n<part.count;n++)add(a[i++],b[j++])
   }else{
    let del=part.removed?part.count:0,ins=part.added?part.count:0
    if(del&&changes[p+1]?.added)ins=changes[++p].count
    for(let n=0;n<Math.max(del,ins);n++)add(n<del?a[i++]:null,n<ins?b[j++]:null)
   }
  }
 }
 return rows
}
