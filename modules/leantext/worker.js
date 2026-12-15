const base=new URL('../../vendor/',location.href).href
importScripts(base+'pyodide.js')
async function init(){
 const py=await loadPyodide({indexURL:base})
 await py.loadPackage(['lxml','pillow'])
 py.unpackArchive(await (await fetch(base+'packages.zip')).arrayBuffer(),'zip')
 py.runPython(`
import sys, types,json
# Select leantext's own markdownify fallback
sys.modules['trafilatura']=types.SimpleNamespace(extract=lambda *a,**k:None)
from leantext.extractors import html,pdf
from leantext import checks,tokens
from pypdf import PdfReader
def run(kind,src):
    flags=[]
    scan=False
    if kind=='html':
        out,_,used=html.extract(src)
        flags=checks.check_html(used,out)+checks.check_title(used,out)
    elif kind=='pdf':
        src=pdf._pypdf('doc.pdf')
        scan=any(not p.extract_text().strip() for p in PdfReader('doc.pdf').pages)
        out=pdf._reflow(pdf._tidy(src))
        flags=checks.check_garbled(out)
    else:
        out=html.squeeze_blank_lines(src).strip()
        flags=checks.check_garbled(out)
    if flags or not out.strip():out=src
    return json.dumps(dict(out=out,flags=flags,scan=scan,before=tokens.count(src),after=tokens.count(out)))
`)
 return py
}
let ready
onmessage=async({data:{kind,src}})=>{
 try{
 const p=await(ready??=init())
 if(kind==='pdf'){p.FS.writeFile('doc.pdf',new Uint8Array(src));src=''}
 const run=p.globals.get('run')
 try{postMessage(JSON.parse(run(kind,src)))}finally{run.destroy();if(kind==='pdf')p.FS.unlink('doc.pdf')}
 }catch(e){postMessage({error:String(e)})}
}
