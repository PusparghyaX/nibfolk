#!/usr/bin/env node
import {lstatSync,readFileSync,realpathSync} from 'node:fs'
import {basename,resolve,sep} from 'node:path'
import {spawnSync} from 'node:child_process'
import {createRequire} from 'node:module'
import {isTextCandidate,markdownReport,scanRepo} from './modules/pushcheck/engine.mjs'

const requested=resolve(process.argv[2]||'.')
const git=(args,cwd=requested)=>spawnSync('git',args,{cwd,encoding:'utf8',maxBuffer:20*1024*1024})
const top=git(['rev-parse','--show-toplevel'])
if(top.status!==0){console.error('PUSHCHECK: choose a Git working tree.\nUsage: node pushcheck.mjs /path/to/repository');process.exit(2)}
const root=realpathSync(top.stdout.trim())
const listed=(args)=>{
  const run=git(args,root)
  if(run.status!==0)throw new Error(run.stderr.trim()||`git ${args.join(' ')} failed`)
  return run.stdout.split('\0').filter(Boolean)
}
const tracked=new Set(listed(['ls-files','-z']))
const candidates=[...tracked,...listed(['ls-files','--others','--exclude-standard','-z'])]
const files=[]
for(const relative of [...new Set(candidates)]){
  const absolute=resolve(root,relative)
  if(absolute!==root&&!absolute.startsWith(root+sep))continue
  let stat
  try{stat=lstatSync(absolute)}catch{continue}
  if(!stat.isFile()||stat.isSymbolicLink())continue
  let text=null
  if(isTextCandidate(relative,stat.size)){
    try{text=readFileSync(absolute,'utf8')}catch{}
  }
  files.push({path:relative,size:stat.size,text,tracked:tracked.has(relative)})
}
const StackStrip=createRequire(import.meta.url)('./vendor/engine.js')
const secretScan=text=>StackStrip.strip(text,{noCut:true},StackStrip.createAliasTable()).report.secretList
const result=scanRepo(files,{scanSecrets:secretScan})
const diffProblems=[]
for(const args of [['diff','--check'],['diff','--cached','--check']]){
  const check=git(args,root)
  if(check.stdout.trim())diffProblems.push(...check.stdout.trim().split(/\r?\n/))
}
if(diffProblems.length){
  result.findings.push({severity:'review',rule:'diff-check',title:'Git whitespace error',detail:diffProblems.slice(0,8).join('; '),fix:'Fix trailing whitespace or conflict markers reported by git diff --check.',file:'',line:0})
  result.counts.review++
  if(result.status==='ready')result.status='review'
}
console.log(markdownReport(result,basename(root)))
console.log('Exact Git scope: '+tracked.size+' tracked files and '+(files.length-tracked.size)+' untracked, non-ignored files were considered.')
process.exitCode=result.counts.block?2:0
