const TEXT_EXT = /\.(?:c|cc|cpp|cs|css|env|go|gradle|graphql|h|hpp|html?|ini|java|js|jsx|json|jsonl|kt|kts|md|mjs|properties|py|rb|rs|scss|sh|sql|svg|toml|ts|tsx|txt|xml|ya?ml|zsh)$/i
const BINARY_EXT = /\.(?:7z|a|avi|bin|bmp|class|dll|dmg|docx?|eot|exe|gif|gz|ico|jar|jpe?g|mov|mp3|mp4|o|otf|pdf|png|pptx?|pyc|so|tar|tiff?|ttf|wasm|webm|webp|woff2?|xlsx?|zip)$/i
const GENERATED = /(^|\/)(?:node_modules|vendor|dist|build|coverage|target|\.next|\.nuxt|\.cache|__pycache__)(\/|$)/
const SOURCE_EXT = /\.(?:c|cc|cpp|cs|go|java|js|jsx|kt|kts|mjs|py|rb|rs|ts|tsx)$/i
const TEST_SOURCE = /(?:^|\/)(?:tests?|specs?)(?:\/|$)|\.(?:test|spec)\.[^/]+$/i
const SECRET_KEY = /(?:api[_-]?key|access[_-]?token|auth[_-]?token|client[_-]?secret|private[_-]?key|secret|password|passwd|pwd|token)/i
const PLACEHOLDER = /^(?:|change[-_ ]?me|example|sample|placeholder|your[-_ <].*|xxx+|<[^>]+>|\$\{[^}]+\}|\*+|not[-_ ]?set|null|none)$/i
const DEFAULT_IGNORES = [
  {label:'.env files',patterns:['.env','.env.*','!.env.example','!.env.sample','!.env.template']},
  {label:'dependencies',patterns:['node_modules/','vendor/']},
  {label:'build output',patterns:['dist/','build/','coverage/','target/','.next/','.nuxt/']},
  {label:'OS metadata',patterns:['.DS_Store','Thumbs.db']},
  {label:'local caches',patterns:['.cache/','__pycache__/','*.pyc']},
]

const slash = value => String(value || '').replace(/\\/g,'/').replace(/^\.\//,'').replace(/^\/+/,'')
const escapeRe = value => value.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')

function globRegex(pattern){
  let p=slash(pattern.trim())
  const directory=p.endsWith('/')
  if(directory)p=p.slice(0,-1)
  const anchored=p.startsWith('/')
  if(anchored)p=p.slice(1)
  let source=''
  for(let i=0;i<p.length;i++){
    const c=p[i]
    if(c==='*'&&p[i+1]==='*'){source+='.*';i++}
    else if(c==='*')source+='[^/]*'
    else if(c==='?')source+='[^/]'
    else source+=escapeRe(c)
  }
  const prefix=anchored||p.includes('/')?'^':'(?:^|/)'
  return new RegExp(prefix+source+(directory?'(?:/|$)':'$'))
}

export function gitignoreMatcher(text=''){
  const rules=[]
  for(const raw of String(text).split(/\r?\n/)){
    let line=raw.trim()
    if(!line||line.startsWith('#'))continue
    const negated=line.startsWith('!')
    if(negated)line=line.slice(1)
    if(!line)continue
    try{rules.push({negated,re:globRegex(line)})}catch{}
  }
  return path=>{
    path=slash(path)
    let ignored=false
    for(const rule of rules)if(rule.re.test(path))ignored=!rule.negated
    return ignored
  }
}

function lineOf(text,index){
  let line=1
  for(let i=0;i<index;i++)if(text.charCodeAt(i)===10)line++
  return line
}

function finding(severity,rule,title,detail,fix,file='',line=0){
  return {severity,rule,title,detail,fix,file,line}
}

function secretFindings(file,scanSecrets){
  if(!scanSecrets||!file.text||file.text.length>1_500_000)return []
  let groups=[]
  try{groups=scanSecrets(file.text)||[]}catch{return []}
  return groups.map(group=>finding(
    'block','secret','Possible '+group.type,
    `${group.count} ${group.type}${group.count===1?'':' values'} detected; values are not displayed.`,
    'Remove the value, rotate it if real, and load it through a local secret store or environment variable.',file.path,0))
}

function inspectText(file,scanSecrets){
  const findings=secretFindings(file,scanSecrets)
  const text=file.text||''
  let match
  const merge=/^(?:<{7}(?!<)|={7}$|>{7}(?!>))/gm
  while((match=merge.exec(text)))findings.push(finding('block','merge-marker','Unresolved merge marker','A Git conflict marker remains in this file.','Resolve the conflict and remove every marker before pushing.',file.path,lineOf(text,match.index)))

  if(SOURCE_EXT.test(file.path)){
    const focused=/(?:\b(?:describe|it|test)\.only\s*\(|\bf(?:describe|it)\s*\(|\bfit\s*\()/g
    while((match=focused.exec(text)))findings.push(finding('block','focused-test','Focused test left enabled','Only a subset of the test suite may run in CI.','Remove .only/fdescribe/fit and run the complete test suite.',file.path,lineOf(text,match.index)))
    const skipped=/(?:\b(?:describe|it|test)\.skip\s*\(|\bx(?:describe|it)\s*\(|@Disabled\b|@Ignore\b)/g
    while((match=skipped.exec(text)))findings.push(finding('review','skipped-test','Skipped test','A test is explicitly disabled.','Confirm the skip is intentional and documented, or re-enable the test.',file.path,lineOf(text,match.index)))
    const debuggerRe=/\bdebugger\s*;|\bbreakpoint\s*\(\s*\)|\bdebugpy\.breakpoint\s*\(/g
    while((match=debuggerRe.exec(text)))findings.push(finding('block','debugger','Debugger statement','Execution may pause or fail in production.','Remove the debugger statement.',file.path,lineOf(text,match.index)))
    if(!TEST_SOURCE.test(file.path)){
      const noisy=/\bconsole\.log\s*\(|\bSystem\.out\.print(?:ln)?\s*\(|(?:^|\s)print\s*\(/gm
      let count=0,first=0
      while((match=noisy.exec(text))){count++;if(!first)first=lineOf(text,match.index)}
      if(count)findings.push(finding('review','debug-output','Debug output found',`${count} console or print statement${count===1?'':'s'} found.`,'Remove temporary output or replace it with the project logger.',file.path,first))
    }
  }

  const home=/(?:\/Users\/[A-Za-z0-9._-]+|\/home\/[A-Za-z0-9._-]+|[A-Za-z]:\\Users\\[A-Za-z0-9._-]+)/g
  while((match=home.exec(text)))findings.push(finding('review','home-path','Machine-specific home path','An absolute developer-machine path may fail elsewhere.','Use a project-relative path or an environment variable.',file.path,lineOf(text,match.index)))

  const privateHost=/(?:\b(?:10\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.)\d{1,3}\.\d{1,3}|\b[a-z0-9.-]+\.(?:internal|corp|localdomain)\b)/gi
  let hosts=0,hostLine=0
  while((match=privateHost.exec(text))){hosts++;if(!hostLine)hostLine=lineOf(text,match.index)}
  if(hosts)findings.push(finding('review','internal-address','Internal address in source',`${hosts} private IP or internal hostname reference${hosts===1?'':'s'} found.`,'Confirm it belongs in source control; otherwise move it to local configuration.',file.path,hostLine))

  if(/(^|\/)\.env(?:\.|$)/.test(file.path)){
    const lines=text.split(/\r?\n/)
    lines.forEach((line,i)=>{
      const env=/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*["']?([^"'#\r\n]*)/.exec(line)
      if(!env||!SECRET_KEY.test(env[1])||PLACEHOLDER.test(env[2].trim()))return
      findings.push(finding('block','env-real-value','Credential-like value in environment file','A credential-shaped environment value is present; the value is hidden.','Replace it with a placeholder. Rotate it if this file was ever shared.',file.path,i+1))
    })
  }
  return findings
}

function dedupe(findings){
  const seen=new Set()
  return findings.filter(item=>{
    const key=[item.severity,item.rule,item.file,item.line,item.title].join('|')
    if(seen.has(key))return false
    seen.add(key);return true
  })
}

export function scanRepo(input,{scanSecrets}={}){
  const files=(input||[]).map(file=>({
    path:slash(file.path),size:Number(file.size)||0,text:typeof file.text==='string'?file.text:null,tracked:file.tracked===true,
  })).filter(file=>file.path&&!/(^|\/)\.git\//.test(file.path))
  const byPath=new Map(files.map(file=>[file.path,file]))
  const gitignore=[...files].filter(file=>/(^|\/)\.gitignore$/.test(file.path)).map(file=>file.text||'').join('\n')
  const ignored=gitignoreMatcher(gitignore)
  const pushcheckignore=[...files].filter(file=>/(^|\/)\.pushcheckignore$/.test(file.path)).map(file=>file.text||'').join('\n')
  const excluded=pushcheckignore?gitignoreMatcher(pushcheckignore):()=>false
  const findings=[]
  const rootNames=new Set(files.filter(file=>!file.path.includes('/')).map(file=>file.path.toLowerCase()))

  if(!rootNames.has('.gitignore'))findings.push(finding('review','missing-gitignore','No root .gitignore','The folder does not contain a root .gitignore.','Add a .gitignore appropriate for the project stack.'))
  if(!rootNames.has('readme.md')&&!rootNames.has('readme'))findings.push(finding('review','missing-readme','README not found','A new contributor may not know how to run or verify the project.','Add setup, run and test instructions to a root README.'))
  if(![...rootNames].some(name=>/^licen[cs]e(?:\.|$)/.test(name)))findings.push(finding('review','missing-license','License not found','No root license file was detected.','Add the intended license, or confirm this repository must remain private.'))

  for(const group of DEFAULT_IGNORES){
    const sample=group.label==='dependencies'?'node_modules/example.js':group.label==='build output'?'dist/example.js':group.label==='OS metadata'?'.DS_Store':group.label==='local caches'?'__pycache__/x.pyc':'.env'
    if(!ignored(sample))findings.push(finding('review','gitignore-gap','No obvious ignore rule for '+group.label,`The root .gitignore does not visibly cover ${group.label}.`,'Add an appropriate rule if the project can create these files.','.gitignore',0))
  }

  const generatedSeen=new Set()
  let excludedFiles=0
  for(const file of files){
    const base=file.path.split('/').pop()
    const ignoredNow=ignored(file.path)
    const excludedNow=file.path!=='.pushcheckignore'&&excluded(file.path)
    if(excludedNow)excludedFiles++
    const sensitiveEnv=/^\.env(?:\..+)?$/.test(base)&&!/^\.env\.(?:example|sample|template)$/.test(base)
    if(sensitiveEnv&&file.tracked)findings.push(finding('block','env-tracked','Environment file is tracked by Git','Git reports this environment file in its index. A later .gitignore rule does not untrack existing files.','Remove it from the index, rotate any real credentials, and keep only an example template.',file.path,0))
    else if(sensitiveEnv&&!ignoredNow)findings.push(finding('block','env-not-ignored','Environment file is not ignored','This selected environment file is not covered by the visible .gitignore. Browser scanning cannot tell whether Git already tracks it.','Add an ignore rule, then confirm with git check-ignore and git ls-files.',file.path,0))
    if(!excludedNow&&/^(?:\.DS_Store|Thumbs\.db)$/i.test(base)&&!ignoredNow)findings.push(finding('review','os-file','OS metadata file present','A machine-generated metadata file is present and not visibly ignored.','Remove it and add it to .gitignore.',file.path,0))
    if(!excludedNow&&/(?:~|\.swp|\.swo|\.tmp|\.bak)$/i.test(base)&&!ignoredNow)findings.push(finding('review','temp-file','Temporary editor file present','This looks like an editor backup or temporary file.','Remove it and add a matching ignore rule.',file.path,0))
    if(!excludedNow&&/\.(?:log|sqlite3?|db|dump)$/i.test(base)&&!ignoredNow)findings.push(finding('review','local-data','Local log or data file present','Logs and local database files often contain private or machine-specific data.','Remove it or confirm it is an intentional fixture.',file.path,0))
    if(file.size>50*1024*1024)findings.push(finding('block','very-large-file','Very large file',`${Math.round(file.size/1024/1024)} MiB may be rejected by the remote or bloat repository history.`,'Remove it, use release storage, or configure Git LFS.',file.path,0))
    else if(file.size>10*1024*1024)findings.push(finding('review','large-file','Large file',`${Math.round(file.size/1024/1024)} MiB will increase clone and history size.`,'Confirm it belongs in Git or use Git LFS.',file.path,0))
    if(!excludedNow&&GENERATED.test(file.path)&&!ignoredNow){
      const generatedRoot=file.path.split('/').find(part=>/^(?:node_modules|vendor|dist|build|coverage|target|\.next|\.nuxt|\.cache|__pycache__)$/.test(part))||file.path
      if(!generatedSeen.has(generatedRoot)){
        generatedSeen.add(generatedRoot)
        findings.push(finding('review','generated-tree','Generated or dependency folder included','This path looks generated or reproducible and is not visibly ignored.','Remove it from Git unless the repository deliberately commits generated output.',generatedRoot+'/',0))
      }
    }
    if(!excludedNow&&file.text!==null&&(!ignoredNow||file.tracked)&&!BINARY_EXT.test(file.path))findings.push(...inspectText(file,scanSecrets))
  }

  const lockGroups=[['package.json',['package-lock.json','pnpm-lock.yaml','yarn.lock','bun.lockb']],['pyproject.toml',['uv.lock','poetry.lock']],['gemfile',['gemfile.lock']]]
  for(const [manifest,locks] of lockGroups){
    if(!rootNames.has(manifest))continue
    if(!locks.some(lock=>rootNames.has(lock)))findings.push(finding('review','missing-lock','Dependency lock file not found',`${manifest} exists without a recognized lock file.`,'Commit the project lock file when the application expects reproducible installs.',manifest,0))
  }

  const unique=dedupe(findings)
  const counts={block:0,review:0,pass:0}
  unique.forEach(item=>counts[item.severity]++)
  const passes=[]
  if(!unique.some(item=>item.rule==='secret'||item.rule==='env-real-value'))passes.push('No recognized secrets in scanned text')
  if(!unique.some(item=>item.rule==='merge-marker'))passes.push('No unresolved merge markers')
  if(!unique.some(item=>item.rule==='focused-test'))passes.push('No focused tests detected')
  if(excludedFiles)passes.push(`${excludedFiles} file${excludedFiles===1?'':'s'} excluded by .pushcheckignore`)
  if(rootNames.has('.gitignore'))passes.push('Root .gitignore present')
  if(rootNames.has('readme.md')||rootNames.has('readme'))passes.push('README present')
  if(!unique.some(item=>item.rule==='large-file'||item.rule==='very-large-file'))passes.push('No files above 10 MiB')
  counts.pass=passes.length
  const status=counts.block?'block':counts.review?'review':'ready'
  return {status,counts,findings:unique,passes,files:files.length,excluded:excludedFiles,bytes:files.reduce((n,file)=>n+file.size,0),limitations:[
    'Folder scan only: staged, tracked and ignored status are inferred from visible files and .gitignore patterns.',
    '.pushcheckignore excludes matching files from content and hygiene checks, but cannot suppress tracked environment-file or file-size blockers.',
    'Tests, builds, hooks and executable bits are not run or verified in the browser.',
    'Pattern checks can miss secrets or flag intentional values; review every finding before pushing.',
  ]}
}

export function isTextCandidate(path,size=0){
  path=slash(path)
  if(size>1_500_000||BINARY_EXT.test(path))return false
  return TEXT_EXT.test(path)||/(^|\/)(?:Dockerfile|Makefile|Procfile|Gemfile|Rakefile|\.gitignore|\.pushcheckignore|\.npmrc|\.dockerignore)$/.test(path)
}

export function markdownReport(result,name='repository'){
  const heading=result.status==='block'?'BLOCK PUSH':result.status==='review'?'REVIEW BEFORE PUSH':'LOOKS READY'
  const scope=result.excluded?` · ${result.excluded} excluded`:''
  const lines=[`# PUSHCHECK · ${name}`,'',`**${heading}** · ${result.files} files${scope} · ${result.counts.block} blockers · ${result.counts.review} reviews`,'']
  for(const severity of ['block','review']){
    const list=result.findings.filter(item=>item.severity===severity)
    if(!list.length)continue
    lines.push(`## ${severity==='block'?'Blockers':'Review'}`,'')
    for(const item of list)lines.push(`- **${item.title}**${item.file?` — \`${item.file}${item.line?':'+item.line:''}\``:''}: ${item.detail} Fix: ${item.fix}`)
    lines.push('')
  }
  if(result.passes.length)lines.push('## Passed','',...result.passes.map(item=>'- '+item),'')
  lines.push('## Browser scan limitations','',...result.limitations.map(item=>'- '+item),'')
  return lines.join('\n')
}
