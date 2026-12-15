const db=await new Promise((yes,no)=>{
 const r=indexedDB.open('nibfolk',1)
 r.onupgradeneeded=()=>r.result.createObjectStore('prefs')
 r.onsuccess=()=>yes(r.result)
 r.onerror=()=>no(r.error)
})
export function pref(key,value){
 return new Promise((yes,no)=>{
 const tx=db.transaction('prefs','readwrite'),s=tx.objectStore('prefs')
 const r=!key?s.clear():value===undefined?s.get(key):s.put(value,key)
 tx.oncomplete=()=>yes(r.result)
 tx.onabort=()=>no(tx.error)
 })
}
