globalThis.rankFolk=(q,items)=>{
 const words=q.toLowerCase().split(/\W+/).filter(x=>x&&!['the','a','find','my','button','page','tab','open'].includes(x))
 return items.map(item=>{
 const t=item.title.toLowerCase()
 let score=0
 for(const w of words){
 if(t.includes(w))score+=1
 else if(w.length>2&&t.split(/\W+/).some(part=>{let i=0;for(const c of part)if(c===w[i])i++;return i===w.length}))score+=.55
 }
 return {...item,score:score/(words.length||1)}
 }).filter(x=>x.score).sort((a,b)=>b.score-a.score||a.title.length-b.title.length).slice(0,3)
}
