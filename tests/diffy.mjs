import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
globalThis.Diff=createRequire(import.meta.url)('../vendor/diffy/diff.min.js')
import {compare,quiet,STAND} from '../modules/diffy/compare.mjs'
const kinds=(a,b,t='Logs',ignore=true)=>compare(a,b,t,ignore).map(x=>x.kind)
assert.deepEqual(kinds('12:00:00 pid=122 request_id=a ready','12:10:00 pid=234 request_id=b ready'),['same'])
assert.deepEqual(kinds('12:00:00 ready','12:10:00 ready','Logs',false),['changed'])
assert.deepEqual(kinds('A\nB\nC','A\nC'),['same','removed','same'])
assert.deepEqual(kinds('A\nB','A\nW\nB'),['same','added','same'])
assert.deepEqual(kinds('ERROR\nERROR','ERROR'),['changed'])
assert.deepEqual(kinds('retry 1','retry 2'),['changed'])
assert.deepEqual(kinds('2026-12-15T10:00:00Z slice 318: starting\nSTOP: unexpected status','2026-12-15T10:00:01Z slice 318: starting\nslice 318: complete'),['same','changed'])
assert.deepEqual(kinds('{"a":1,"b":2}','{"b":2,"a":1}','JSON'),['same','same'])
assert.deepEqual(kinds('{"a.b":true}','{"a":{"b":true}}','JSON'),['removed','added'])
assert.deepEqual(kinds('replicas: 3\nport: 80','port: 80\nreplicas: 6','YAML'),['changed','same'])
assert.deepEqual(kinds('','a','Text'),['added'])
assert.throws(()=>compare('{','{}','JSON'))
assert.throws(()=>compare('a: [','b: true','YAML'))
assert.equal(compare('start 1s','retry\nstart 1500ms','Logs')[1].note,'50.0% duration change')
assert.equal(compare('ok\n'.repeat(5000),'ok\n'.repeat(4000),'Logs')[0].note,'5000 → 4000 occurrences')
for(const raw of ['10:01:04 Cache initialized','[2026-12-15T10:00:00.5Z] pid=122 request_id="a-b" up','id 0f8fad5b-d9cb-469f-a165-70867728950e done','plain line','']){
  const {text,ignored}=quiet(raw)
  let i=0
  assert.equal(text.replaceAll(STAND,()=>ignored[i++]),raw,'nothing is lost')
  assert.equal(i,ignored.length)
}
assert.deepEqual(quiet('10:01:04 pid=315 Took 10ms').ignored,['10:01:04','315'])
console.log('21 DIFFY cases passed')
