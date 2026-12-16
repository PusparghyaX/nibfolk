import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {readFileSync} from 'node:fs'
globalThis.StackStrip=createRequire(import.meta.url)('../vendor/engine.js')
const source=readFileSync(new URL('../modules/stripsafe/index.js',import.meta.url))
const fresh=()=>import('data:text/javascript;base64,'+source.toString('base64')+'#'+Math.random())
const {protect,restore}=await fresh()
const input=readFileSync(new URL('./fixtures/storage.log',import.meta.url),'utf8').trim()
const result=protect(input)
const r=result.report
const find=original=>r.replacements.find(x=>x.original===original)
for(const v of ['acme-elk-monitoring-v9-c1','DemoIndexABC1234567_XYZ','DemoIndexDEF1234567_XYZ','DemoObjectABC123456XYZ','DemoObjectDEF123456XYZ','0000000000002532','000000000000254a','10.11.12.13','12345678-aaaa-4bbb-8ccc-123456789012','com.acme.streamer.exception','DataStreamerException','com.acme.client']){
 assert(!result.text.includes(v),'unmasked '+v)
 assert(find(v),'missing report '+v)
}
assert.equal(find('acme-elk-monitoring-v9-c1').count,2)
assert.equal(find('DemoIndexABC1234567_XYZ').count,2)
assert.equal(find('DemoObjectABC123456XYZ').count,2)
assert.equal(find('0000000000002532').count,2)
assert.notEqual(find('DemoIndexABC1234567_XYZ').alias,find('DemoIndexDEF1234567_XYZ').alias)
for(const v of ['AEADBadTagException','org.bouncycastle.crypto.InvalidCipherTextException','java.io.IOException','org.apache.catalina.core.ApplicationFilterChain.doFilter(ApplicationFilterChain.java:130)','BC-FIPS 2.1.2','GCM full-drain failed','Log suppressed 2 times','tag=GET','00:00:20.609','http-nio-80-exec-15','/0/index-','/1/index-','.java:123'])
 assert(result.text.includes(v),'lost diagnostic detail '+v)
assert.equal(result.text.split('\n').length,input.split('\n').length)
assert.equal(restore(result.text).text,input)
assert.equal(protect(input).text,result.text)
assert.equal(protect(result.text).text,result.text)
for(const v of ['acme-elk-monitoring-v9-c1','DemoIndexABC1234567_XYZ','DemoObjectABC123456XYZ','0000000000002532'])
 assert(protect(input,{},[v]).text.includes(v),'show this one failed '+v)
const bucket=find('acme-elk-monitoring-v9-c1').alias
const key='private-folder/record-345.log'
const more=`s3://acme-elk-monitoring-v9-c1/${key}
bucket=acme-elk-monitoring-v9-c1 key=${key}
traceId=0000000000002532 correlation_id=0000000000002532 request-id=req-abc-567 transactionId=tx-123456 span_id=9876543210`
const next=protect(more)
assert(next.text.includes('s3://'+bucket+'/'))
assert(next.text.includes('bucket='+bucket+' key='))
assert(next.text.includes('traceId='+find('0000000000002532').alias+' correlation_id='+find('0000000000002532').alias))
assert(!next.text.includes('private-folder')&&!next.text.includes('record-345'))
assert.equal(restore(next.text).text,more)
assert.equal(protect(next.text).text,next.text)
assert.equal(protect(more).text,next.text)
const json='{"level":"ERROR","bucket":"acme-elk-monitoring-v9-c1","key":"private-folder/record-345.log","traceId":"0000000000002532"}'
const j=protect(json)
assert.equal(JSON.parse(j.text).bucket,bucket)
assert.equal(JSON.parse(j.text).traceId,find('0000000000002532').alias)
assert.equal(restore(j.text).text,json)
assert.equal(protect(j.text).text,j.text)
const originalMode=protect('bucket=acme-elk-monitoring-v9-c1',{},[],false)
assert.equal(restore(originalMode.text).text,'bucket=acme-elk-monitoring-v9-c1')
const standalone='2026-01-01 00:03:00 ERROR s3Failure resource=other-storage/private/index-demo-id.log uri=/private/index-demo-id.log'
const x=protect(standalone)
assert(!x.text.includes('other-storage')&&!x.text.includes('demo-id'))
assert.equal(restore(x.text).text,standalone)
assert.equal(protect(x.text).text,x.text)
const separate='trace_id=9876543210'
assert.equal(protect(separate,{},['9876543210']).text,separate)
const secret='s3://demo-storage/tokenfile/ghp_abcdefghijklmnopqrstuvwxyz1234567890 token=demoToken123456'
const cleaned=protect(secret)
assert(cleaned.report.secrets>=2)
assert(!restore(cleaned.text).text.includes('ghp_abcdefghijklmnopqrstuvwxyz1234567890'))
assert(!restore(cleaned.text).text.includes('demoToken123456'))
const neutral='2026-01-01 00:03:00 INFO uri=/api/v1/status resource=public/docs retry=3 timeout=28s'
assert.equal(protect(neutral).text,neutral)
const f=await fresh()
assert.equal(f.protect(input,{},[],false).text,StackStrip.strip(input,{noCut:true}).text)
assert(!f.protect('GCM failed with AEADBadTagException',{privateTerms:['AEADBadTagException']}).text.includes('AEADBadTagException'))
console.log('PASS: storage, trace IDs, crypto diagnostics, stable aliases, restore, exclusions, original mode, non-restorable secrets and unrelated paths')
