import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {readFileSync} from 'node:fs'
globalThis.StackStrip=createRequire(import.meta.url)('../vendor/engine.js')
const source=readFileSync(new URL('../modules/stripsafe/index.js',import.meta.url))
const {protect,restore}=await import('data:text/javascript;base64,'+source.toString('base64'))
const input=process.argv[2]?readFileSync(process.argv[2],'utf8').trim():`1234 bash ./acme_batch.sh
2345 tail -f acme_batch.log
3456 bash ./sample_job.sh --yes
2026-01-01T01:02:03Z slice 72: status (attempt 2)
STOP: unexpected status status at slice 72 - send work_72/events.log
pid 3456, chunk=250, skipping=ids -11111,-22222,-33333,44444,55555,66666, run_dir=./work_72
preflight: db=exampledb statement_timeout=28s
range 12abc34: still times out at 7 digits`
const result=protect(input)
assert.equal(result.report.replacements.length,13)
assert.equal(result.report.state,'masked')
assert(result.report.kinds.includes('log'))
assert.equal(restore(result.text).text,input)
assert.equal(protect(input).text,result.text)
assert.equal(protect(result.text).text,result.text)
assert.equal(protect(input,{},[],false).text,StackStrip.strip(input).text)
assert(result.text.includes('directory_1/file_3.log'))
assert(result.text.includes('run_dir=./directory_1'))
assert(result.text.includes('statement_timeout=28s'))
assert(result.text.includes('chunk=250'))
assert(result.text.includes('unexpected status status'))
assert(result.text.includes('file_1.sh')&&result.text.includes('file_1.log'))
const db=result.report.replacements.find(x=>x.kind==='database')
assert(protect(input,{},[db.original]).text.includes(db.original))
assert.equal(protect('hello world').report.state,'unchanged')
assert.equal(protect('2026-01-01T01:02:03Z slice 72: status (attempt 2)').report.state,'unchanged')
const normal='dev@acme.example 10.1.2.3 db.acme.internal'
assert.equal(protect(normal).text,StackStrip.strip(normal).text)
assert(!restore(protect('db=exampledb password=demoOnly123456').text).text.includes('demoOnly'))
console.log('PASS: masking, restore, repeat, exclusions, original mode, secrets and status')
