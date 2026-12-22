// Everything about a folder of web pages that needs no screen: which pages count, and how code goes in and comes out again.

const SKIP=/^(node_modules|bower_components|vendor|vendors|\..+|__pycache__|coverage)$/i
const TEMPLATE=/^\uFEFF?---\r?\n[\s\S]*?\n---\r?\n|\{%-?\s*\w|\{\{[-~#/>&]?\s*[\w.$"'(]|<\?(php|=)|<%[=\-\s]/
export const START='<!-- siftling:start, added by nibfolk. Delete down to siftling:end to undo. -->'
const END='<!-- siftling:end -->'
const BLOCK=/<!-- siftling:start\b[\s\S]*?<!-- siftling:end -->(?:\r\n|\n|\r)?/

export const skipFolder=name=>SKIP.test(name)
export const isPage=path=>/\.html?$/i.test(path)
export const isTemplate=text=>TEMPLATE.test(text.replace(/<(script|style)\b[\s\S]*?<\/\1\s*>/gi,''))

// Tools that rebuild the HTML, and so would wipe anything added to it. Name, how to spot it, where its pages end up.
const TOOLS=[
  ['Jekyll',/^_config\.ya?ml$/,'_site'],['Hugo',/^(hugo\.(toml|ya?ml|json)|archetypes)$/,'public'],['Astro',/^astro\.config\.\w+$/,'dist'],['Eleventy',/^(\.eleventy|eleventy\.config)\.\w+$/,'_site'],
  ['Next.js',/^next\.config\.\w+$/,'out'],['Docusaurus',/^docusaurus\.config\.\w+$/,'build'],['Gatsby',/^gatsby-config\.\w+$/,'public'],['VitePress',/^(docs\/)?\.vitepress\b/,'dist'],['MkDocs',/^mkdocs\.ya?ml$/,'site'],['Vite',/^vite\.config\.\w+$/,'dist'],
]
export function builder(paths){
  const tool=TOOLS.find(([,test])=>paths.some(p=>test.test(p)))
  return tool?{name:tool[0],output:tool[2]}:null
}
export const isBuilt=(path,tool)=>!!tool&&path.split('/').slice(0,-1).includes(tool.output)

// Comments, scripts and styles can hold the words </body> too. Blank them out, keeping every position.
const visible=text=>text.replace(/<!--[\s\S]*?-->|<(script|style|textarea|title)\b[\s\S]*?<\/\1\s*>/gi,part=>' '.repeat(part.length))
const lastOf=(text,pattern)=>{let at=-1;for(const m of text.matchAll(pattern))at=m.index;return at}

export const hasCode=text=>BLOCK.test(text)
export const codeIn=text=>text.match(BLOCK)?.[0]||''
export const removeCode=text=>text.replace(BLOCK,'')
export const wrap=(code,text)=>{
  const eol=/\r\n/.test(text)?'\r\n':'\n'
  return (START+'\n'+code.trim()+'\n'+END+'\n').replace(/\r?\n/g,eol)
}
export function addCode(text,code){
  const block=wrap(code,text)
  if(hasCode(text))return text.replace(BLOCK,()=>block)
  const plain=visible(text)
  let at=lastOf(plain,/<\/body\s*>/gi)
  if(at<0)at=lastOf(plain,/<\/html\s*>/gi)
  if(at<0)at=text.length
  const line=Math.max(text.lastIndexOf('\n',at-1),text.lastIndexOf('\r',at-1))+1
  if(at<text.length&&!text.slice(line,at).trim())at=line
  return text.slice(0,at)+block+text.slice(at)
}

// Files that aren't UTF-8 come back as null, so they are never rewritten in the wrong encoding.
export function decode(bytes){
  try{return new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(bytes)}catch{return null}
}

// Where a link inside a page points, as paths to try inside the folder.
export function targets(page,link){
  let path=link.trim().split(/[?#]/)[0]
  if(!path||/^([a-z][a-z\d+.-]*:|\/\/)/i.test(path))return []
  try{path=decodeURIComponent(path)}catch{}
  const tidy=parts=>{const out=[];for(const p of parts){if(p==='..')out.pop();else if(p&&p!=='.')out.push(p)}return out.join('/')}
  const here=page.split('/').slice(0,-1)
  if(path[0]!=='/')return [tidy([...here,...path.split('/')])]
  // A site's root can be the folder itself or one inside it, and GitHub Pages puts the repository's name in front.
  const bits=path.split('/').filter(Boolean),out=[]
  for(const rest of [bits,bits.slice(1)])if(rest.length)for(let n=here.length;n>=0;n--)out.push(tidy([...here.slice(0,n),...rest]))
  return [...new Set(out)]
}

// Does another page hold the same kind of list, so the same code works there?
export function sameList(doc,M){
  if(M.skip?.length)return 0
  let list
  try{list=doc.querySelector(M.list)}catch{return 0}
  if(!list)return 0
  const items=[...list.children].filter(el=>el.matches(M.item))
  if(items.length<3)return 0
  const heads=el=>[...(el.closest('table')?.rows[M.headRow||0]?.cells||[])].map(c=>c.textContent.trim()).join('|')
  if(M.thing==='rows'&&heads(list)!==M.heads)return 0
  const want=M.fields.reduce((n,f)=>n+f.vals.filter(v=>v!==null).length,0)/(M.fields.length*M.picks.length)
  const got=items.reduce((n,el)=>n+M.fields.filter(f=>!f.at||el.querySelector(f.at)).length,0)/(M.fields.length*items.length)
  return got>=want*.9?items.length:0
}
