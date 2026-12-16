// The original engine runs first. Extra mappings live outside its learning table.
const aliases=StackStrip.createAliasTable()
const ops=StackStrip.createAliasTable()
export const restore=s=>StackStrip.restore(s,{...aliases,forward:{...aliases.forward,...Object.fromEntries(Object.entries(ops.forward).map(([k,v])=>['extra:'+k,v]))}})
const signal=/(?:^|\n)[ \t]*(?:\d+[ \t]+)?(?:bash|sh|zsh|ksh|tail|less|cat|head)\s+|\b(?:db|dbname|database|run_dir|work_dir|log_dir|statement_timeout|skipping|ids)\s*[:=]|\b(?:range\s+[a-f0-9]{6,}|slice\s+\d+:)|^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\S*\s+/im
// Exact public crypto exception names missing from StackStrip 0.5.5's bare-name list.
// Never infer that every Exception is public; internal exception names remain private.
const publicCryptoErrors=['AEADBadTagException','BadPaddingException','IllegalBlockSizeException','InvalidCipherTextException','ShortBufferException','NoSuchPaddingException','InvalidKeyException','InvalidAlgorithmParameterException','NoSuchAlgorithmException','SignatureException']
const diagnosticId=/(?<![\w-])((?:trace|span|correlation|transaction|request)[ _-]?id["']?\s*(?:[:=]\s*|\s+)["']?)(([a-z0-9][a-z0-9_.-]{2,}[a-z0-9]))(?![\w.-])/gi
const storageMarker=/\bs3(?:Failure|Servlet|GetObjectOperation|AsyncServlet)?\b|\bs3:\/\/|\b(?:bucket|object[_ -]?key)["']?\s*[:=]/i
const indicesPath=/^\/?indices\/[\w.-]+\/\d+(?:\/|$)/
const stems=new Map()
const escapeRe=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')
function countAlias(text,alias){return (text.match(new RegExp('(?<![\\w$])'+escapeRe(alias)+'(?![\\w$])','g'))||[]).length}
function operational(result,keep,raw){
 const {report:r}=result
 const counts=new Map()
 function mask(kind,value,ext='',resolve=false){
  if(keep.includes(value)||Object.hasOwn(ops.kinds,value)||Object.hasOwn(aliases.kinds,value)&&kind!=='bucket')return value
  // The upstream engine may have masked one component of a compound identifier.
  // Store the original (after upstream secret removal), not a nested stand-in.
  const original=resolve?StackStrip.restore(value,aliases).text:value
  if(keep.includes(original))return original
  const key=kind+'\0'+original
  let alias=ops.forward[key]
  if(!alias){
   const sign=kind==='record'&&original.startsWith('-')?'-':''
   const stem=ext?original.slice(0,-ext.length):original
   let group=ext&&stems.get(kind+'\0'+stem)
   if(!group){
    let n=ops.counters[kind]||0
    do{n++;group=kind==='record'?sign+'ID_'+n:kind+'_'+n}while(result.text.includes(group)||Object.hasOwn(ops.kinds,group+ext)||Object.hasOwn(aliases.kinds,group+ext))
    ops.counters[kind]=n
    if(ext)stems.set(kind+'\0'+stem,group)
   }
   alias=group+ext
   ops.forward[key]=alias;ops.kinds[alias]=kind;r.newAliases++
  }
  if(!counts.has(key))counts.set(key,{kind,label:kind,original,alias,count:0})
  counts.get(key).count++
  return alias
 }
 let s=result.text
 // Storage paths: preserve separators, shard numbers and Elasticsearch's file prefix.
 // Keep upstream secret redaction first. Never map a raw value containing a redaction marker.
 const objectPart=v=>{
  if(!v||v==='.'||v==='..'||/^<secret/.test(v))return v
  const ext=v.match(/\.(?:dat|json|jsonl|log|txt|csv|gz|zip|parquet|bin|xml|ya?ml|pdf|png|jpe?g)$/i)?.[0]||''
  const prefix=v.match(/^(?:index|snap|meta)-/)?.[0]||''
  return prefix+mask('object',v.slice(prefix.length),ext,true)
 }
 function storagePath(path){
  const pieces=path.split('/')
  const i=pieces[0]===''?1:0
  if(pieces[i]==='indices'&&/^\d+$/.test(pieces[i+2]||'')){
   pieces[i+1]=mask('index',pieces[i+1],'',true)
   for(let j=i+3;j<pieces.length;j++)pieces[j]=objectPart(pieces[j])
  }else for(let j=i;j<pieces.length;j++)pieces[j]=objectPart(pieces[j])
  return pieces.join('/')
 }
 const rawLines=raw.replace(/\r\n?/g,'\n').split('\n')
 while(rawLines.length&&!rawLines[0].trim())rawLines.shift()
 s=s.split('\n').map((line,i)=>{
  const originalLine=rawLines[i]||''
  const s3=storageMarker.test(line)||storageMarker.test(originalLine)
  const hasBucket=/(?:^|[^\w-])(?:s3[_-]?)?bucket(?:[_-]?name)?["']?\s*[:=]/i.test(line)
  // A bare resource= field is not necessarily storage. Gate it on S3 context
  // or a recognizable Elasticsearch snapshot path.
  line=line.replace(/(?<![\w-])(resource["']?\s*[:=]\s*["']?)([\w.-]+)\/([\w./%+@=-]+)/gi,(all,p,bucket,path)=>
   s3||indicesPath.test(path)?p+mask('bucket',bucket,'',true)+'/'+storagePath(path):all)
  line=line.replace(/\bs3:\/\/([\w.-]+)(?:\/([\w./%+@=-]+))?/gi,(all,bucket,path)=>
   's3://'+mask('bucket',bucket,'',true)+(path===undefined?'':'/'+storagePath(path)))
  line=line.replace(/(?<![\w-])((?:s3[_-]?)?bucket(?:[_-]?name)?["']?\s*[:=]\s*["']?)([\w.-]+)/gi,(_,p,bucket)=>
   p+mask('bucket',bucket,'',true))
  line=line.replace(/(?<![\w-])((?:uri|path)["']?\s*[:=]\s*["']?)(\/[\w./%+@=-]+)/gi,(all,p,path)=>
   indicesPath.test(path)||s3&&(hasBucket||/\bresource["']?\s*[:=]/i.test(line))?p+storagePath(path):all)
  line=line.replace(/(?<![\w-])((?:object[_ -]?key|s3[_ -]?key|key)["']?\s*[:=]\s*["']?)([\w./%+@=-]+)/gi,(all,p,path)=>
   /(?:object|s3)/i.test(p)||s3&&(hasBucket||/\bresource["']?\s*[:=]/i.test(line))?p+storagePath(path):all)
  // Deliberately leave generic id, PID, counters and timestamps untouched here.
  return line.replace(diagnosticId,(_,p,id)=>
   (/^(?:null|none|unknown|undefined|false|true|default|missing)$/i.test(id)||!/[=:]/.test(p)&&!/\d/.test(id))?p+id:p+mask('trace',id,'',true))
 }).join('\n')
 // A bucket already recognized upstream may also be mentioned outside a storage field.
 // Canonicalize its upstream stand-in wherever it occurs for a single session alias.
 for(const [key,alias] of Object.entries(aliases.forward)){
  if(!key.startsWith('bucket\0')||!countAlias(s,alias))continue
  s=s.replace(new RegExp('(?<![\\w$])'+escapeRe(alias)+'(?![\\w$])','g'),v=>mask('bucket',v,'',true))
 }
 // Preserve the PID, shell, arguments, extension and relative path separators.
 s=s.replace(/(?<![\w.-])([\w.-]+)(\.(?:sh|bash|zsh|ksh|log))(?![\w.-])/gi,(all,stem,ext)=>Object.hasOwn(ops.kinds,all.replace(/^(?:index|snap|meta)-/,''))?all:mask('file',all,ext))
 const dirs=new Set()
 for(const m of s.matchAll(/\b(?:run_dir|work_dir|log_dir)\s*[:=]\s*["']?((?:\.{1,2}\/)*[\w./-]+)/gi))for(const part of m[1].split('/'))if(part&&!/^\.+$/.test(part))dirs.add(part)
 s=s.replace(/(?<![\w.-])([\w.-]+)(?=\/)/g,(v)=>dirs.has(v)?mask('directory',v):v)
 s=s.replace(/(\b(?:run_dir|work_dir|log_dir)\s*[:=]\s*["']?(?:[\w.-]+\/)*)([\w.-]+)(?![\w./-])/gi,(all,p,v)=>dirs.has(v)?p+mask('directory',v):all)
 s=s.replace(/(\b(?:db|database|dbname|db_name)\s*[:=]\s*["']?)([a-z_][\w.-]*)(?![\w./:-])/gi,(_,p,v)=>p+mask('database',v))
 s=s.replace(/(\b(?:skipping\s*=\s*ids\s+|(?:[\w]+_)?ids?\s*[:=]\s*\[?\s*))(-?\d+(?:[ \t]*,[ \t]*-?\d+)*)(?![\w.])/gi,(_,p,values)=>p+(/^(?:trace|span|correlation|transaction|request)_id\b/i.test(p)?values:values.replace(/-?\d+/g,v=>mask('record',v))))
 s=s.replace(/(\brange(?:\s+|\s*[:=]\s*))([a-f0-9]{6,64})\b/gi,(all,p,v)=>/[a-f]/i.test(v)&&/\d/.test(v)?p+mask('range',v):all)
 r.kinds=['log',...r.kinds.filter(k=>!['prose','log'].includes(k))]
 // Drop upstream report rows consumed by the compound masks and reflect actual output.
 r.replacements=r.replacements.map(x=>({...x,count:countAlias(s,x.alias)})).filter(x=>x.count)
 r.replacements.push(...[...counts.values()].map(x=>({...x,count:countAlias(s,x.alias)})).filter(x=>x.count))
 r.identityHidden=r.replacements.filter(x=>['user','machine','person','dir'].includes(x.kind)).length
 r.namesHidden=r.replacements.length-r.identityHidden
 r.tokensOut=Math.ceil(s.length/4)
 result.changed ||= s!==result.text
 result.text=s
}
export function protect(text,rules={},keepVisible=[],extra=true){
 const privateTerms=[...(rules.privateTerms||[]),...(rules.services||[]),...(rules.ids||[])]
 // A multi-field storage log beginning with bucket= is not a .env variable.
 // Keep its composite RHS from being learned as one name; individual fields
 // still go through upstream secret detection and the storage rules below.
 const compositeBucketValues=extra?[...String(text).matchAll(/^\s*bucket\s*=\s*([^\n]+?\s+(?:key|object[_ -]?key)\s*=[^\n]+)\s*$/gim)].map(m=>m[1].trim()):[]
 const engineKeep=extra?[...keepVisible,...Object.keys(ops.kinds),...compositeBucketValues,...publicCryptoErrors.filter(name=>!privateTerms.some(term=>term&&name.toLowerCase().includes(String(term).toLowerCase())))]:keepVisible
 const result=StackStrip.strip(text,{privateDomains:rules.privateDomains||rules.domains||[],privateTerms,privatePrefixes:rules.privatePrefixes||[],noCut:true,keepVisible:engineKeep},aliases)
 if(extra&&(signal.test(text)||result.report.hasTrace||result.report.kinds.includes('log')||storageMarker.test(text)||/\b(?:trace|span|correlation|transaction|request)[ _-]?id["']?\s*(?:[:=]|\s)|\/indices\/[\w.-]+\/\d+(?:\/|$)/i.test(text)))operational(result,keepVisible,text)
 const r=result.report
 r.state=!result.changed||(!r.replacements.length&&!r.secrets)?'unchanged':result.needsReview||keepVisible.length?'review':'masked'
 return result
}
