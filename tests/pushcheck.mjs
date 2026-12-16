import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {gitignoreMatcher,isTextCandidate,markdownReport,scanRepo} from '../modules/pushcheck/engine.mjs'

const StackStrip=createRequire(import.meta.url)('../vendor/engine.js')
const secretScan=text=>StackStrip.strip(text,{noCut:true},StackStrip.createAliasTable()).report.secretList
const file=(path,text='',size=new TextEncoder().encode(text).length)=>({path,text,size})
const input=[
  file('.gitignore','node_modules/\ndist/\n.DS_Store\n.env\n!.env.example\n__pycache__/\n'),
  file('README.md','# Sample\n\nRun npm test.'),
  file('LICENSE','Apache-2.0'),
  file('package.json','{"name":"sample"}'),
  file('package-lock.json','{"lockfileVersion":3}'),
  file('.env','API_KEY=example-secret-123456\nDB_HOST=10.20.1.3'),
  file('.env.example','API_KEY=CHANGE_ME'),
  file('src/app.js','<<<<<<< HEAD\nconst host="api.corp.internal";\nconst token="sk-example-abcdefghijklmnopqrstuvwxyz123456";\n=======\nconst host="localhost";\n>>>>>>> branch\nconsole.log(host);'),
  file('test/app.test.js','test.only("works",()=>{})\ntest.skip("later",()=>{})'),
  file('docs/setup.md','Use /Users/alice/work/sample'),
  file('assets/archive.bin','',55*1024*1024),
]
const result=scanRepo(input,{scanSecrets:secretScan})
assert.equal(result.status,'block')
for(const rule of ['secret','merge-marker','focused-test','very-large-file','skipped-test','debug-output','home-path','internal-address'])assert(result.findings.some(item=>item.rule===rule),rule)
assert(!result.findings.some(item=>item.rule==='env-not-ignored'))
assert(!result.findings.some(item=>item.rule==='missing-readme'))
assert(!result.findings.some(item=>item.rule==='missing-license'))
assert(!result.findings.some(item=>item.rule==='missing-lock'))
assert(result.passes.includes('Root .gitignore present'))
assert(markdownReport(result,'sample').includes('# PUSHCHECK · sample'))
assert(markdownReport(result,'sample').includes('BLOCK PUSH'))

const ready=scanRepo([
  file('.gitignore','.env\nnode_modules/\ndist/\n.DS_Store\n__pycache__/'),
  file('README.md','# Ready'),file('LICENSE','MIT'),file('main.js','export const ok=true'),
],{scanSecrets:secretScan})
assert.equal(ready.status,'ready')
assert.equal(ready.counts.block,0)
assert.equal(ready.counts.review,0)

const scoped=scanRepo([
  file('.gitignore','.env\nnode_modules/\ndist/\nbuild/\ncoverage/\n.DS_Store\n__pycache__/'),
  file('.pushcheckignore','fixtures/\nscanner-fixture.js\n'),
  file('README.md','# Scoped'),file('LICENSE','MIT'),
  file('fixtures/fake.js','test.only("fixture",()=>{}); const token="sk-example-abcdefghijklmnopqrstuvwxyz123456"'),
  file('scanner-fixture.js','test.only("fixture",()=>{})'),
  file('tests/real.test.js','test.only("real",()=>{ console.log("normal test output") })'),
],{scanSecrets:secretScan})
assert.equal(scoped.excluded,2)
assert.equal(scoped.counts.block,1)
assert(scoped.findings.some(item=>item.rule==='focused-test'&&item.file==='tests/real.test.js'))
assert(!scoped.findings.some(item=>item.rule==='debug-output'&&item.file==='tests/real.test.js'))
assert(!scoped.findings.some(item=>item.file.startsWith('fixtures/')||item.file==='scanner-fixture.js'))
assert(markdownReport(scoped,'scoped').includes('2 excluded'))

const cannotHideTrackedEnv=scanRepo([
  file('.gitignore','.env\nnode_modules/\ndist/\nbuild/\ncoverage/\n.DS_Store\n__pycache__/'),
  file('.pushcheckignore','.env\n'),file('README.md','# Safe'),file('LICENSE','MIT'),
  {...file('.env','API_KEY=real-looking-secret-123456'),tracked:true},
],{scanSecrets:secretScan})
assert(cannotHideTrackedEnv.findings.some(item=>item.rule==='env-tracked'))

const missing=scanRepo([file('.env','PASSWORD=real-password-123456'),file('app.py','print("debug")')],{scanSecrets:secretScan})
assert(missing.findings.some(item=>item.rule==='env-not-ignored'))
assert(missing.findings.some(item=>item.rule==='missing-gitignore'))
assert(missing.findings.some(item=>item.rule==='env-real-value'))
assert(missing.findings.some(item=>item.rule==='missing-readme'))

const ignored=gitignoreMatcher('*.log\nbuild/\n.env.*\n!.env.example')
assert(ignored('logs/app.log'))
assert(ignored('build/app.js'))
assert(ignored('.env.local'))
assert(!ignored('.env.example'))
assert(isTextCandidate('src/app.ts',100))
assert(isTextCandidate('Dockerfile',100))
assert(!isTextCandidate('photo.png',100))
assert(!isTextCandidate('large.js',2_000_000))

const generated=scanRepo([file('.gitignore',''),file('README.md','# x'),file('LICENSE','MIT'),file('node_modules/a/a.js','x'),file('node_modules/b/b.js','x')])
assert.equal(generated.findings.filter(item=>item.rule==='generated-tree').length,1)
console.log('PASS: blockers, reviews, passes, secrets, gitignore and pushcheckignore rules, reports, text selection and generated-folder grouping')
