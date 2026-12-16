import {draw} from '../../core/folk.js'
import {describeTab, searchTabs} from './tabs.mjs'

const access = {permissions:['tabs']}
const isExtension = location.protocol === 'chrome-extension:'
const scopes = ['All tabs', 'This window', 'Audio', 'Pinned']

export function finder(root, {popup = false, install} = {}) {
  root.innerHTML = `
    <div class="there-head">
      ${draw(4)}
      <div><h2>THERE!</h2><p class="there-caption" aria-live="polite">Find an open tab</p></div>
      ${popup ? '<button id="workspace">Open nibfolk ↗</button>' : ''}
    </div>
    <div class="there-start" hidden>
      <h3>Which tab was that?</h3>
      <p>Type part of a title or web address. Pick the match and I’ll switch to that tab, even in another window.</p>
      <button id="enable" class="dark">Enable tab search</button>
      <small id="hint"></small>
    </div>
    <div class="there-live" hidden>
      <div class="there-box">
        <span class="there-lens" aria-hidden="true"></span>
        <input id="query" type="text" maxlength="160" placeholder="Search titles, sites or paths…"
          aria-label="Search open tabs" role="combobox" aria-autocomplete="list" aria-expanded="true"
          aria-controls="results" spellcheck="false" autocomplete="off" autocapitalize="off">
        <button id="eraseQuery" aria-label="Clear search" hidden>×</button>
      </div>
      <div class="there-scopes" role="group" aria-label="Filter tabs">
        ${scopes.map(name => '<button>'+name+' <span></span></button>').join('')}
      </div>
      <div id="results" role="listbox" aria-label="Open tabs"></div>
      <div class="there-empty" hidden></div>
      <div class="there-keys"><span><kbd>↑</kbd> <kbd>↓</kbd> Select</span>
        <span><kbd>Enter</kbd> Switch</span><span><kbd>Esc</kbd> ${popup ? 'Close' : 'Clear'}</span>
        <button id="disableThere">Turn off</button>
      </div>
    </div>
    <p id="thereStatus" role="status"></p>
    <div class="there-bottom" hidden>
      <button id="thereKeys" title="Manage Chrome shortcuts">Set shortcut</button>
      ${popup ? '<button id="onPage" hidden title="Search visible text on this site with separate site access">Find on this page</button>' : '<span>Tab search stays on this device</span>'}
    </div>`

  const el = selector => root.querySelector(selector)
  const input = el('#query'), list = el('#results'), status = el('#thereStatus')
  const filters = [...root.querySelectorAll('.there-scopes button')]
  const start = el('.there-start'), live = el('.there-live'), caption = el('.there-caption')
  const tell = text => { status.textContent = text }
  let ready = false, showing = false, rows = [], matches = [], selected = 0, scope = 0
  let currentWindow, generation = 0, timer, switching = false
  const windows = new Map()

  if (!isExtension) {
    el('#hint').textContent = 'Only the desktop Chrome extension can see and switch tabs. The other four tools work here.'
    el('#enable').textContent = 'Get the Chrome extension →'
    el('#enable').onclick = install
    start.hidden = false
    return {open(){}, close(){}}
  }

  el('#hint').textContent = 'Allow Chrome to share open tab titles and addresses. Search stays on this device. No browsing history or page contents are searched.'
  el('.there-bottom').hidden = false
  const shortcut = el('#thereKeys')
  shortcut.onclick = () => chrome.tabs.create({url:'chrome://extensions/shortcuts'})
  async function showKeys() {
    const commands = await chrome.commands.getAll().catch(() => [])
    const keys = commands.find(c => c.name === '_execute_action')?.shortcut
    shortcut.textContent = keys ? 'Shortcut · ' + keys : 'Set shortcut'
  }
  if (popup) {
    el('#workspace').onclick = async () => {
      if (await chrome.runtime.sendMessage({op:'workspace'})) window.close()
      else tell('Couldn’t open nibfolk. Try again.')
    }
    el('#onPage').onclick = async () => {
      const tab = rows.find(t => t.win === currentWindow && t.active)
      if (!tab?.origin) return
      try {
        if (!await chrome.permissions.request({origins:[tab.origin + '/*']}))
          return tell('Site access declined. You can still search open tabs.')
        await chrome.scripting.executeScript({target:{tabId:tab.id}, files:['modules/there/match.js','modules/there/overlay.js']})
        window.close()
      } catch { tell('Chrome can’t search inside this page. Tab search is still available.') }
    }
  }

  function reset() {
    clearTimeout(timer)
    generation++
    ready = false
    rows = []; matches = []; selected = scope = 0
    windows.clear()
    input.value = ''
    list.replaceChildren()
    input.removeAttribute('aria-activedescendant')
    live.hidden = true
    if (popup) el('#onPage').hidden = true
    caption.textContent = 'Find an open tab'
    tell('')
  }

  function choose(i, scroll = false) {
    list.children[selected]?.setAttribute('aria-selected', 'false')
    selected = i
    const node = list.children[i]
    if (!node) { input.removeAttribute('aria-activedescendant'); return }
    node.setAttribute('aria-selected', 'true')
    input.setAttribute('aria-activedescendant', node.id)
    if (scroll) node.scrollIntoView({block:'nearest'})
  }

  function option(t) {
    const row = document.createElement('div')
    row.id = 'there-tab-' + t.id
    row.setAttribute('role', 'option')
    row.setAttribute('aria-selected', 'false')
    row.innerHTML = '<span class="there-initial" aria-hidden="true"></span><div class="there-text"><b dir="auto"></b><small dir="auto"></small></div><div class="there-location"><b></b><small></small></div><span class="there-point" aria-hidden="true">←</span>'
    const letter = row.firstChild
    const site = t.host || t.title
    letter.textContent = Array.from(site)[0].toUpperCase()
    letter.style.setProperty('--swatch', site.codePointAt(0) * 17 % 360)
    const text = row.children[1], position = row.children[2]
    text.firstChild.textContent = t.title
    text.lastChild.textContent = [t.audible && 'Playing', t.pinned && 'Pinned', t.host + t.path].filter(Boolean).join(' · ')
    row.title = t.title + '\n' + t.host + t.path
    const here = t.win === currentWindow
    position.firstChild.textContent = here && t.active ? 'Current' : 'Tab ' + (t.index + 1)
    position.lastChild.textContent = here ? 'This window' : 'Window ' + windows.get(t.win)
    row.onclick = () => jump(t)
    return row
  }

  function render(preserve = false) {
    const id = preserve ? matches[selected]?.id : undefined
    const sections = [rows, rows.filter(t => t.win === currentWindow), rows.filter(t => t.audible), rows.filter(t => t.pinned)]
    filters.forEach((button, i) => {
      button.setAttribute('aria-pressed', i === scope)
      button.firstElementChild.textContent = sections[i].length
    })
    matches = searchTabs(sections[scope], input.value, currentWindow)
    const empty = el('.there-empty')
    empty.hidden = matches.length > 0
    empty.textContent = input.value ? 'No matches. Try a shorter title or a site name.' :
      ['No other tabs open.', 'No other tabs in this window.', 'No tabs playing audio.', 'No pinned tabs.'][scope]
    const count = new Set(rows.map(t => t.win)).size
    caption.textContent = input.value || scope ? matches.length + (matches.length === 1 ? ' match' : ' matches') :
      rows.length + (rows.length === 1 ? ' open tab' : ' open tabs') + ' · ' + count +
        (count === 1 ? ' window' : ' windows')
    el('#eraseQuery').hidden = !input.value
    const top = list.scrollTop
    list.replaceChildren(...matches.map(option))
    list.scrollTop = preserve ? top : 0
    const selectedIndex = matches.findIndex(t => t.id === id)
    if (preserve && id !== undefined && selectedIndex === -1 && input.value) {
      // A refreshed list must not retarget an Enter press to another tab.
      choose(-1)
      tell('The selected tab changed. Use the arrow keys or click another result.')
    } else if (preserve && selected < 0 && status.textContent && matches.length) {
      choose(-1)
    } else choose(Math.max(0, selectedIndex))
  }

  async function refresh() {
    if (!showing || document.hidden) return
    const rev = ++generation
    try {
      const granted = await chrome.permissions.contains(access)
      if (rev !== generation) return
      if (!granted) { reset(); start.hidden = false; return }
      const [win, tabs] = await Promise.all([chrome.windows.getCurrent(), chrome.tabs.query({windowType:'normal'})])
      if (rev !== generation) return
      currentWindow = win.id
      if (!windows.size) windows.set(win.id, 1)
      rows = []
      for (const t of tabs) {
        if (t.incognito || !Number.isInteger(t.id) || t.id < 0 ||
            (t.url || t.pendingUrl || '').startsWith(chrome.runtime.getURL(''))) continue
        if (!windows.has(t.windowId)) windows.set(t.windowId, windows.size + 1)
        const row = describeTab(t)
        if (popup && t.windowId === win.id && t.active && /^https?:/.test(t.url)) {
          const u = new URL(t.url)
          row.origin = u.protocol + '//' + u.hostname
        }
        rows.push(row)
      }
      if (popup) el('#onPage').hidden = !rows.some(t => t.origin)
      start.hidden = true
      live.hidden = false
      render(ready)
      if (!ready) input.focus({preventScroll:true})
      ready = true
    } catch {
      if (rev !== generation) return
      reset(); start.hidden = false
      tell('Couldn’t read tabs. Try enabling search again.')
    }
  }

  async function jump(t) {
    if (!ready || !t || switching) return
    switching = true
    try {
      const result = await chrome.runtime.sendMessage({op:'switchTab', id:t.id, host:t.host, path:t.path})
      if (result?.ok) {
        if (popup) window.close()
        else if (!document.hidden) tell('Switched to tab ' + (t.index + 1) + '.')
      } else {
        await refresh()
        tell(result?.error === 'access' ? 'Tab access is off.' : 'That tab closed or changed. Pick a current result.')
      }
    } catch { tell('Couldn’t switch tabs. Reopen THERE! and try again.') }
    finally { switching = false }
  }

  el('#enable').onclick = async () => {
    try {
      if (await chrome.permissions.request(access)) { tell(''); await refresh() }
      else tell('Tab access declined. The other tools still work.')
    } catch { tell('Couldn’t enable search. Check Chrome’s extension settings.') }
  }
  el('#disableThere').onclick = async () => {
    try {
      await chrome.permissions.remove(access)
      await refresh()
      tell(ready ? 'Couldn’t turn off tab access.' : 'Tab access is off.')
    } catch { tell('Check tab access in Chrome’s extension settings.') }
  }
  input.oninput = () => { tell(''); render() }
  el('#eraseQuery').onclick = () => { input.value = ''; input.oninput(); input.focus() }
  filters.forEach((b, i) => b.onclick = () => { scope = i; input.oninput(); input.focus() })
  input.onkeydown = e => {
    if (e.isComposing || e.metaKey || e.ctrlKey || e.altKey) return
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      const n = matches.length
      const down = e.key === 'ArrowDown'
      if (n) {
        tell('')
        choose(selected < 0 ? (down ? 0 : n - 1) : (selected + (down ? 1 : -1) + n) % n, true)
      }
    } else if (e.key === 'Enter') {
      e.preventDefault()
      jump(matches[selected])
    } else if (e.key === 'Escape') {
      e.preventDefault()
      if (popup) window.close()
      else el('#eraseQuery').click()
    }
  }

  function changed() {
    if (!ready || !showing || document.hidden) return
    clearTimeout(timer)
    timer = setTimeout(refresh, 65)
  }
  const events = ['onCreated','onRemoved','onMoved','onAttached','onDetached','onReplaced','onActivated','onUpdated']
  function onChange(id, changes) {
    if (changes && typeof changes === 'object' && 'status' in changes && Object.keys(changes).length === 1) return
    changed()
  }
  function visibility() {
    if (document.hidden) reset()
    else if (showing) { showKeys(); refresh() }
  }
  function open() {
    if (!showing) {
      showing = true
      for (const name of events) chrome.tabs[name].addListener(onChange)
      chrome.permissions.onAdded.addListener(refresh)
      chrome.permissions.onRemoved.addListener(refresh)
      document.addEventListener('visibilitychange', visibility)
    }
    showKeys()
    refresh()
    if (ready) input.focus()
  }
  function close() {
    if (!showing) return
    showing = false
    for (const name of events) chrome.tabs[name].removeListener(onChange)
    chrome.permissions.onAdded.removeListener(refresh)
    chrome.permissions.onRemoved.removeListener(refresh)
    document.removeEventListener('visibilitychange', visibility)
    reset()
  }
  return {open, close}
}
