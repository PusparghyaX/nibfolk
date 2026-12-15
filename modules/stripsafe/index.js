// The original engine runs first. Extra mappings live outside its learning table.
const aliases=StackStrip.createAliasTable()
const ops=StackStrip.createAliasTable()
export const restore=s=>StackStrip.restore(s,{...aliases,forward:{...aliases.forward,...ops.forward}})
const signal=/(?:^|\n)[ \t]*(?:\d+[ \t]+)?(?:bash|sh|zsh|ksh|tail|less|cat|head)\s+|\b(?:db|dbname|database|run_dir|work_dir|log_dir|statement_timeout|skipping|ids)\s*[:=]|\b(?:range\s+[a-f0-9]{6,}|slice\s+\d+:)|^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\S*\s+/im
const stems=new Map()
function operational(result,keep){
 const {report:r}=result
 const counts=new Map()
 function mask(kind,original,ext=''){
  if(keep.includes(original)||Object.hasOwn(aliases.kinds,original)||Object.hasOwn(ops.kinds,original))return original
  const key=kind+'\0'+original
  let alias=ops.forward[key]
  if(!alias){
   const sign=kind==='record'&&original.startsWith('-')?'-':''
   const stem=ext?original.slice(0,-ext.length):original
   let group=ext&&stems.get(stem)
   if(!group){
    let n=ops.counters[kind]||0
    do{n++;group=kind==='record'?sign+'ID_'+n:kind+'_'+n}while(result.text.includes(group)||Object.hasOwn(ops.kinds,group+ext))
    ops.counters[kind]=n
    if(ext)stems.set(stem,group)
   }
   alias=group+ext
   ops.forward[key]=alias;ops.kinds[alias]=kind;r.newAliases++
  }
  if(!counts.has(key))counts.set(key,{kind,label:kind,original,alias,count:0})
  counts.get(key).count++
  return alias
 }
 let s=result.text
 // Preserve the PID, shell, arguments, extension and relative path separators.
 s=s.replace(/(?<![\w.-])([\w.-]+)(\.(?:sh|bash|zsh|ksh|log))(?![\w.-])/gi,(all,stem,ext)=>mask('file',all,ext))
 const dirs=new Set()
 for(const m of s.matchAll(/\b(?:run_dir|work_dir|log_dir)\s*[:=]\s*["']?((?:\.{1,2}\/)*[\w./-]+)/gi))for(const part of m[1].split('/'))if(part&&!/^\.+$/.test(part))dirs.add(part)
 s=s.replace(/(?<![\w.-])([\w.-]+)(?=\/)/g,(v)=>dirs.has(v)?mask('directory',v):v)
 s=s.replace(/(\b(?:run_dir|work_dir|log_dir)\s*[:=]\s*["']?(?:[\w.-]+\/)*)([\w.-]+)(?![\w./-])/gi,(all,p,v)=>dirs.has(v)?p+mask('directory',v):all)
 s=s.replace(/(\b(?:db|database|dbname|db_name)\s*[:=]\s*["']?)([a-z_][\w.-]*)(?![\w./:-])/gi,(_,p,v)=>p+mask('database',v))
 s=s.replace(/(\b(?:skipping\s*=\s*ids\s+|(?:[\w]+_)?ids?\s*[:=]\s*\[?\s*))(-?\d+(?:[ \t]*,[ \t]*-?\d+)*)(?![\w.])/gi,(_,p,values)=>p+values.replace(/-?\d+/g,v=>mask('record',v)))
 s=s.replace(/(\brange(?:\s+|\s*[:=]\s*))([a-f0-9]{6,64})\b/gi,(all,p,v)=>/[a-f]/i.test(v)&&/\d/.test(v)?p+mask('range',v):all)
 r.kinds=['log',...r.kinds.filter(k=>!['prose','log'].includes(k))]
 r.replacements.push(...counts.values())
 r.namesHidden+=counts.size
 r.tokensOut=Math.ceil(s.length/4)
 result.changed ||= s!==result.text
 result.text=s
}
export function protect(text,rules={},keepVisible=[],extra=true){
 const result=StackStrip.strip(text,{privateDomains:rules.privateDomains||rules.domains||[],privateTerms:[...(rules.privateTerms||[]),...(rules.services||[]),...(rules.ids||[])],privatePrefixes:rules.privatePrefixes||[],noCut:true,keepVisible},aliases)
 if(extra&&signal.test(text))operational(result,keepVisible)
 const r=result.report
 r.state=!result.changed||(!r.replacements.length&&!r.secrets)?'unchanged':result.needsReview||keepVisible.length?'review':'masked'
 return result
}
