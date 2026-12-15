let worker
const asset=name=>new URL('../../vendor/'+name,import.meta.url).href
function convert(kind,src){
 return new Promise((resolve,reject)=>{
 worker??=new Worker(new URL('worker.js',import.meta.url))
 worker.onerror=e=>{worker.terminate();worker=null;reject(Error(e.message))}
 worker.onmessage=e=>e.data.error?reject(Error(e.data.error)):resolve(e.data)
 worker.postMessage({kind,src})
 })
}
async function recognize(file,pdf){
 const w=await Tesseract.createWorker('eng',1,{workerPath:asset('worker.min.js'),workerBlobURL:false,corePath:asset('tesseract-core-lstm.wasm.js'),langPath:asset('').replace(/\/$/,''),cacheMethod:'none'})
 try{
 const read=async image=>{
 const {data}=await w.recognize(image)
 if(!data.text.trim()||data.confidence<60)throw Error('OCR uncertain. Original retained in input.')
 return data.text
 }
 if(!pdf)return await read(file)
 const lib=await import(asset('pdf.min.mjs'))
 lib.GlobalWorkerOptions.workerSrc=asset('pdf.worker.min.mjs')
 const doc=await lib.getDocument({data:await file.arrayBuffer(),isEvalSupported:false}).promise
 let pages=[]
 for(let n=1;n<=doc.numPages;n++){
 const p=await doc.getPage(n),text=await p.getTextContent()
 const raw=text.items.map(i=>i.str).join(' ')
 if(raw.trim()){pages.push(raw);continue}
 const canvas=document.createElement('canvas'),viewport=p.getViewport({scale:2})
 canvas.width=viewport.width;canvas.height=viewport.height
 await p.render({canvasContext:canvas.getContext('2d'),viewport}).promise
 pages.push(await read(canvas))
 }
 await doc.destroy()
 return pages.join('\n\n')
 }finally{await w.terminate()}
}
export async function clean(src,file){
 if(file){
 const pdf=/\.pdf$/i.test(file.name)
 if(pdf){let r=await convert('pdf',await file.arrayBuffer());if(!r.scan)return r}
 src=await recognize(file,pdf)
 return {...await convert('text',src),ocr:true}
 }
 return convert(/<[a-z][^>]*>/i.test(src)?'html':'text',src)
}
