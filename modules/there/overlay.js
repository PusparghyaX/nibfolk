(()=>{
 document.getElementById('nibfolk-there')?.remove()
 const host=document.createElement('div');host.id='nibfolk-there'
 host.style.cssText='position:fixed;z-index:2147483647;top:10vh;left:50%;transform:translateX(-50%)'
 const root=host.attachShadow({mode:'closed'})
 root.innerHTML='<style>section{background:#e2d8ff;border:2px solid;border-radius:22px;padding:16px;font:bold 19px Arial;color:#222;width:min(480px,80vw);box-shadow:0 12px 50px #0003}input,button{font:16px Arial;padding:12px;width:100%;color:#222;background:white;border:0;border-radius:10px;margin-top:8px;box-sizing:border-box;text-align:left;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}button:hover{background:#ffdf87}</style><section>☞ THERE! <small> · Esc to close</small><input placeholder="Find a tab, phrase or button"><div></div></section>'
 document.documentElement.append(host)
 const input=root.querySelector('input'),list=root.querySelector('div')
 input.focus()
 const page=[]
 for(const el of document.querySelectorAll('button,a,input,[aria-label],p,li,h1,h2,h3,h4,summary,td,label,ytd-transcript-segment-renderer,.segment-text,span')){
 const title=(el.getAttribute('aria-label')||el.placeholder||el.textContent).trim()
 if(title&&title.length<1500&&el.getClientRects().length)page.push({title,el})
 if(page.length>=5000)break
 }
 let seq=0,first
 input.oninput=async()=>{
 const id=++seq,q=input.value
 first=null;list.replaceChildren()
 if(!q)return
 const found=rankFolk(q,page),other=await chrome.runtime.sendMessage({op:'find',q})
 if(id!==seq)return
 const rows=[...found,...(other||[])].sort((a,b)=>b.score-a.score).slice(0,3)
 if(!rows.length)list.textContent='No matches yet'
 rows.forEach((x,i)=>{
 const b=document.createElement('button')
 b.textContent=(x.score<1?'? ':'☞ ')+(x.el?'Page':x.id?'Tab':x.session?'Closed':'History')+' · '+x.title
 b.onclick=()=>{
 host.remove()
 if(!x.el)return chrome.runtime.sendMessage({op:'go',x})
 const el=x.el,seg=el.closest('ytd-transcript-segment-renderer')
 if(seg)seg.click()
 el.scrollIntoView({block:'center'})
 el.animate([{outline:'5px solid #9a60ff',backgroundColor:'#ffe791'},{outline:'3px solid #9a60ff'}],3500)
 const r=el.getBoundingClientRect()
 host.style.top=Math.max(4,r.top-57)+'px';host.style.left=Math.max(85,Math.min(innerWidth-85,r.left+55))+'px'
 root.querySelector('section').textContent='☟ THERE!';root.querySelector('section').style.width='110px'
 document.documentElement.append(host);setTimeout(()=>host.remove(),3000)
 }
 if(!i&&x.score===1&&rows[1]?.score!==1)first=b
 list.append(b)
 })
 }
 root.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Escape')host.remove();if(e.key==='Enter')first?.click()})
})()
