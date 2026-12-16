import {sites} from './sites.js'
import {describeTab} from '../modules/there/tabs.mjs'

const url = chrome.runtime.getURL('index.html')
const popup = chrome.runtime.getURL('extension/popup.html')
let pending

async function focus(tabId) {
  // Keep both calls in the worker. Chrome may close a popup as soon as
  // the active tab changes, even before its window is brought forward.
  const tab = await chrome.tabs.update(tabId, {active:true})
  const win = await chrome.windows.get(tab.windowId)
  if (win.state === 'minimized') await chrome.windows.update(win.id, {state:'normal'})
  await chrome.windows.update(win.id, {focused:true})
}

async function open() {
  // Find our own workspace even if the user has declined tab search.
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

async function switchTab(m, sender) {
  if (!Number.isInteger(m.id) || m.id < 0 || !await chrome.permissions.contains({permissions:['tabs']}))
    return {error:'access'}
  try {
    const tab = await chrome.tabs.get(m.id)
    const row = describeTab(tab)
    if (tab.incognito !== !!sender.tab?.incognito || row.host !== m.host || row.path !== m.path ||
        (tab.url || '').startsWith(chrome.runtime.getURL(''))) return {error:'stale'}
    await focus(tab.id)
    return {ok:true}
  } catch {
    return {error:'stale'}
  }
}

async function handle(m, s) {
  const page = s.url?.split('#')[0]
  const own = page === url
  if (m.op === 'incoming' && s.url && sites.includes(new URL(s.url).origin+'/*')) {
    pending = {text:m.text, blob:m.blob, name:m.name}
    await open()
    return true
  }
  if (s.id !== chrome.runtime.id || (!own && page !== popup)) return
  if (m.op === 'switchTab') return switchTab(m,s)
  if (m.op === 'workspace') { await open(); return true }
  if (!own) return
  if (m.op === 'ready') { const p = pending; pending = null; return p }
  if (m.op === 'guard') {
    if (!(await chrome.scripting.getRegisteredContentScripts({ids:['protect']})).length)
      await chrome.scripting.registerContentScripts([{id:'protect',matches:sites,js:['extension/guard.js'],runAt:'document_start'}])
    return true
  }
  if (m.op === 'off') { pending = null; await chrome.scripting.unregisterContentScripts(); return true }
}
chrome.runtime.onMessage.addListener((m,s,reply) => {
  handle(m,s).then(reply, () => reply(null))
  return true
})
