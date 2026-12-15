import {marked} from '../../vendor/diffy/marked.mjs'
import sanitize from '../../vendor/diffy/purify.es.mjs'

function split(box,before,after){
 const wrap=document.createElement('div'),slider=document.createElement('input')
 wrap.className='dSplit'
 slider.type='range';slider.value=50;slider.setAttribute('aria-label','Before and after divider')
 slider.oninput=()=>wrap.style.setProperty('--cut',slider.value+'%')
 wrap.append(after,before,document.createElement('span'))
 box.append('Before ← Slide to compare → After',wrap,slider)
}
export function render(box,values,type){
 const frames=values.map((source,i)=>{
  const f=document.createElement('iframe')
  f.title=i?'After':'Before';f.setAttribute('sandbox','')
  const html=type==='Markdown'?marked.parse(source):source
  const safe=sanitize.sanitize('<div>'+html+'</div>',{
   ALLOWED_TAGS:'style div main article section header footer span p b strong i em u s br hr small a button h1 h2 h3 h4 h5 h6 pre code blockquote ul ol li table thead tbody tr th td del ins'.split(' '),
   ALLOWED_ATTR:['style','class','id'],ALLOW_DATA_ATTR:false
  })
  f.srcdoc='<meta http-equiv="Content-Security-Policy" content="default-src \'none\';style-src \'unsafe-inline\';base-uri \'none\';form-action \'none\'"><style>body{background:white;font:15px system-ui;margin:16px}</style>'+safe
  return f
 })
 const pair=document.createElement('div')
 pair.className='dPair';pair.append(...frames);box.append(pair)
 split(box,...frames.map(f=>f.cloneNode()))
}
export function imageSample(i){
 const c=document.createElement('canvas');c.width=480;c.height=160
 const g=c.getContext('2d')
 g.fillStyle='#faf8ef';g.fillRect(0,0,480,160)
 g.fillStyle=i?'#226a61':'#34302c';g.fillRect(40,40,i?220:180,80)
 g.fillStyle='white';g.font='bold 25px Arial';g.fillText(i?'Save changes':'Save',65,90)
 return c
}
export function pixels(box,images){
 const width=Math.max(...images.map(x=>x.width)),height=Math.max(...images.map(x=>x.height))
 if(width*height>10000000)throw Error('Use images up to 10 megapixels combined on one canvas.')
 const canvases=images.map(img=>{
  const c=document.createElement('canvas');c.width=width;c.height=height
  c.getContext('2d').drawImage(img,0,0);return c
 })
 const [a,b]=canvases.map(c=>c.getContext('2d').getImageData(0,0,width,height).data)
 const heat=document.createElement('canvas');heat.width=width;heat.height=height
 const g=heat.getContext('2d'),map=g.createImageData(width,height)
 let count=0
 for(let i=0;i<a.length;i+=4){
  const x=i/4%width,y=Math.floor(i/4/width)
  const changed=a[i]!==b[i]||a[i+1]!==b[i+1]||a[i+2]!==b[i+2]||a[i+3]!==b[i+3]||
   (x<images[0].width&&y<images[0].height)!==(x<images[1].width&&y<images[1].height)
  if(changed)count++
  map.data[i]=changed?245:a[i];map.data[i+1]=changed?46:a[i+1];map.data[i+2]=changed?90:a[i+2];map.data[i+3]=changed?255:a[i+3]*.23
 }
 g.putImageData(map,0,0);split(box,...canvases);box.append('Changed pixels in pink',heat)
 return count.toLocaleString()+' pixels changed · '+(count*100/width/height).toFixed(2)+'% · '+images.map(im=>im.width+'×'+im.height).join(' → ')
}
