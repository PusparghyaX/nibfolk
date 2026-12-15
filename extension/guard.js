(()=>{
 let bypass=false
 function notice(text){
 const box=document.createElement('div')
 box.style.cssText='position:fixed;bottom:24px;right:24px;z-index:2147483647;background:#fff1df;border:2px solid #222;color:#222;font:15px Arial;padding:16px;border-radius:14px'
 box.textContent=text
 const b=document.createElement('button');b.textContent='Allow next paste once';b.style.cssText='display:block;color:#fff;background:#242420;padding:9px;margin-top:8px;border-radius:9px'
 b.onclick=e=>{if(e.isTrusted){bypass=true;box.remove();setTimeout(()=>bypass=false,30000)}}
 box.append(b);document.documentElement.append(box);setTimeout(()=>box.remove(),60000)
 }
 async function review(e){
 if(!e.isTrusted||!chrome.runtime.id)return
 const data=e.clipboardData||e.dataTransfer||e.target
 const files=Array.from(data.files||[])
 const text=data.getData?.('text/plain')
 if(!files.length&&!text)return
 if(e.type==='paste'&&bypass){bypass=false;return}
 e.preventDefault();e.stopImmediatePropagation()
 if(e.type==='change'||e.type==='input')e.target.value=''
 if(files.length>1||files[0]?.size>10000000)return notice('Blocked. Review one file under 10 MB at a time.')
 const m={op:'incoming',text}
 if(files.length){
 const f=files[0]
 if(/\.(pdf|png|jpe?g|webp|bmp)$/i.test(f.name)){
 m.name=f.name
 m.blob=await new Promise(r=>{const a=new FileReader();a.onload=()=>r(a.result);a.readAsDataURL(f)})
 }else if(/^text\//.test(f.type)||/\.(log|json|csv|ya?ml|md|txt|xml|js|py|java)$/i.test(f.name))m.text=await f.text()
 else return notice('Unsupported attachment blocked.')
 }
 notice('Review in nibfolk. Copy the result, then allow one paste.')
 await chrome.runtime.sendMessage(m)
 }
 for(const k of ['paste','drop','input','change'])window.addEventListener(k,e=>{
 if((k==='input'||k==='change')&&e.target.type!=='file')return
 review(e)
 },true)
})()
