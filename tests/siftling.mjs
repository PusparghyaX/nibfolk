import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
const at=path=>new URL('../modules/siftling/'+path,import.meta.url)
const core=readFileSync(at('parts/core.js'),'utf8')
const {parseValue,runList,sortChoices,pageNumbers}=new Function(core+'\nreturn {parseValue,runList,sortChoices,pageNumbers}')()

// Numbers and dates as people write them
const number=text=>parseValue(text,'number')
assert.equal(number('$1,299.50'),1299.5)
assert.equal(number('₹1,05,000'),105000)
assert.equal(number('1.299,50 €'),1299.5)
assert.equal(number('18.4k'),18400)
assert.equal(number('-$20'),-20)
assert.equal(number('★★★★☆'),4)
assert(number('900 KB')<number('3 MB')&&number('3 MB')<number('1.5 GB'))
assert.equal(number('n/a'),null)
const date=(text,type='date')=>parseValue(text,type)
assert(date('5 months ago')<date('2 weeks ago')&&date('2 weeks ago')<date('yesterday')&&date('yesterday')<date('1 hour ago'))
assert(date('04/12/2026','dmy')<date('11/12/2026','dmy'))
assert(date('Added 9 Sep 2026')<date('12 Nov 2026'))

// Search, filter, sort and pages together
const rows=[['Zed','Red','12'],['amy','Blue','9'],['Bob','Red','n/a'],['Éva','Blue','40']].map(([name,team,points])=>({name,team,points}))
const fields=[{key:'name',label:'Name',type:'text',search:true,sort:true},{key:'team',label:'Team',type:'text',search:true,filter:true},{key:'points',label:'Points',type:'number',sort:true}]
const view=(state,opts={})=>runList(rows,(row,f)=>row[f.key],{fields,...opts},{query:'',sort:'',picks:{},page:1,...state})
const names=(...a)=>view(...a).rows.map(r=>r.name).join()
assert.equal(names({}),'Zed,amy,Bob,Éva')
assert.equal(names({sort:'name:asc'}),'amy,Bob,Éva,Zed')
assert.equal(names({sort:'points:asc'}),'amy,Zed,Éva,Bob','missing values go last')
assert.equal(names({sort:'points:desc'}),'Éva,Zed,amy,Bob','missing values go last both ways')
assert.equal(names({query:'red z'}),'Zed')
assert.equal(names({picks:{team:'Blue'}}),'amy,Éva')
assert.deepEqual([view({page:9},{pageSize:3}).page,names({page:2},{pageSize:3})],[2,'Éva'])
assert.equal(names({page:2},{pageSize:2,more:true}),'Zed,amy,Bob,Éva')
assert.deepEqual(pageNumbers(5,9),[1,'…',4,5,6,'…',9])
assert.equal(sortChoices(fields)[2].label,'Points, low to high')

// Nothing here may call home. The one web address is a Tailwind tag written into the person's own page.
for(const file of ['ui.js','codegen.mjs','stage.js',...readdirSync(at('parts')).map(f=>'parts/'+f)]){
  const urls=(readFileSync(at(file),'utf8').match(/https?:\/\/[^\s'"`)]+/g)||[]).filter(u=>!u.startsWith('http://www.w3.org/'))
  assert.deepEqual(urls.filter(u=>!(file==='codegen.mjs'&&u.includes('@tailwindcss/browser'))),[],file)
}
const manifest=JSON.parse(readFileSync(new URL('../manifest.json',import.meta.url),'utf8'))
assert.deepEqual(manifest.sandbox.pages,['modules/siftling/stage.html'])
console.log('SIFTLING node checks passed')
