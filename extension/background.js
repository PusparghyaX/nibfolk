import {sites} from './sites.js'

const url = chrome.runtime.getURL('index.html')
let pending

async function focus(tabId) {
  const tab = await chrome.tabs.update(tabId, {active:true})
  const win = await chrome.windows.get(tab.windowId)
  if (win.state === 'minimized') await chrome.windows.update(win.id, {state:'normal'})
  await chrome.windows.update(win.id, {focused:true})
}

async function open() {
  // Reuse only our own extension workspace. No access to other tab URLs
  // or titles is requested.
  const contexts = await chrome.runtime.getContexts?.({contextTypes:['TAB']})
  const id = contexts
    ? contexts.find(c => c.documentUrl?.split('#')[0] === url)?.tabId
    : (await chrome.tabs.query({url:url+'*'})).find(t => !t.incognito)?.id
  if (!Number.isInteger(id) || id < 0) return chrome.tabs.create({url})
  await focus(id)
  if (pending) {
    await chrome.runtime.sendMessage({op:'review', ...pending, target:id})
    pending = null
  }
}

async function handle(m, s) {
  if (s.id !== chrome.runtime.id || !m) return
  const page = s.url?.split('#')[0]
  const own = page === url
  if (m.op === 'incoming' && s.url && sites.includes(new URL(s.url).origin+'/*')) {
    pending = {text:m.text, blob:m.blob, name:m.name}
    await open()
    return true
  }
  if (!own) return
  if (m.op === 'ready') { const p = pending; pending = null; return p }
  if (m.op === 'guard') {
    if (!(await chrome.scripting.getRegisteredContentScripts({ids:['protect']})).length)
      await chrome.scripting.registerContentScripts([{id:'protect',matches:sites,js:['extension/guard.js'],runAt:'document_start'}])
    return true
  }
  if (m.op === 'off') { pending = null; await chrome.scripting.unregisterContentScripts(); return true }
}
chrome.action.onClicked.addListener(() => { open().catch(error => console.error('Could not open nibfolk',error)) })
chrome.runtime.onMessage.addListener((m,s,reply) => {
  handle(m,s).then(reply, () => reply(null))
  return true
})
