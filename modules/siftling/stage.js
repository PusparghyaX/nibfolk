// The extension's preview frame. Chrome gives sandboxed pages their own origin, with no access to nibfolk or its storage.
addEventListener('message',e=>{
  if(e.source!==parent||typeof e.data?.siftlingPage!=='string')return
  document.open();document.write(e.data.siftlingPage);document.close()
})
parent.postMessage({siftlingStage:1},'*')
