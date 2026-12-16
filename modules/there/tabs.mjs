// Search only a projection of open tabs. Keep raw addresses (and URL parameters)
// out of the UI, the matcher, persistent storage and notification messages.
const fold = s => s.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase()
const tokens = s => fold(s).match(/[\p{L}\p{N}]+/gu) || []
const filler = new Set(['a','an','the','my','to','tab','tabs','open','find','switch','please','me'])
const direct = new Set(['http:', 'https:', 'chrome:', 'chrome-extension:', 'file:', 'about:', 'edge:', 'brave:'])

export function describeTab(tab) {
  const raw = tab.url || tab.pendingUrl || ''
  let host = '', path = ''
  try {
    const url = new URL(raw)
    if (direct.has(url.protocol)) {
      host = url.host.replace(/^www\./i, '') || (url.protocol === 'file:' ? 'Local file' : url.protocol)
      if (url.protocol === 'chrome:') host = 'chrome://' + host
      if (url.protocol === 'chrome-extension:') host = 'Extension'
      path = url.pathname === '/' ? '' : url.pathname
      if (url.protocol === 'file:') path = '/' + path.split('/').pop()
      try { path = decodeURIComponent(path) } catch {}
    }
  } catch {}
  // Chrome sometimes uses the full URL as the title of a loading tab.
  const title = (tab.title && tab.title !== raw ? tab.title.trim() : '') || host || 'Untitled tab'
  return {
    id: tab.id, win: tab.windowId, index: tab.index, title, host, path,
    active: !!tab.active, pinned: !!tab.pinned, audible: !!tab.audible,
    recent: tab.lastAccessed || 0,
    words: [tokens(title), tokens(host), tokens(path)]
  }
}

// A single typo or transposition, or a short consonant-style abbreviation.
function near(term, word) {
  if (term.length < 3 || word.length < 3) return false
  if (term.length >= 4 && Math.abs(term.length - word.length) <= 1) {
    let i = 0
    while (i < term.length && term[i] === word[i]) i++
    if (term.length !== word.length) {
      const longer = term.length > word.length ? term : word
      const shorter = longer === term ? word : term
      if (longer.slice(i + 1) === shorter.slice(i)) return true
    } else if (term.slice(i + 1) === word.slice(i + 1) ||
      (term[i] === word[i + 1] && term[i + 1] === word[i] && term.slice(i + 2) === word.slice(i + 2))) return true
  }
  if (term[0] !== word[0] || word.length > term.length * 3) return false
  let i = 0
  for (const letter of word) if (letter === term[i]) i++
  return i === term.length
}

function points(term, fields) {
  let best = 0
  for (const [i, words] of fields.entries()) {
    for (const word of words) {
      const quality = word === term ? 100 : word.startsWith(term) ? 80 :
        word.includes(term) ? 60 : near(term, word) ? 36 : 0
      best = Math.max(best, quality - [0, 4, 12][i])
    }
  }
  return best
}

export function searchTabs(rows, query, currentWindow) {
  // Support pasting a full address without matching URL credentials,
  // fragments or a tracking query. Plain text still searches all fields.
  let text = query.trim()
  if (/^https?:\/\//i.test(text)) {
    const {host, path} = describeTab({url:text})
    if (host) text = host + ' ' + path
  }
  const all = tokens(text.replace(/^www\./i, ''))
  const specific = all.filter(word => !filler.has(word))
  const terms = specific.length ? specific : all
  const phrase = terms.join(' ')
  const matches = []
  for (const tab of rows) {
    let score = 0
    if (terms.length) {
      const hits = terms.map(term => points(term, tab.words))
      if (hits.includes(0)) continue
      score = hits.reduce((a,b) => a + b, 0)
      const title = tab.words[0].join(' ')
      if (title === phrase) score += 60
      else if (title.startsWith(phrase)) score += 25
      else if (title.includes(phrase)) score += 15
    } else if (query.trim() && !fold(tab.title + ' ' + tab.host + tab.path).includes(fold(query.trim()))) {
      continue
    }
    matches.push({tab, score})
  }
  const here = t => t.win === currentWindow
  const current = t => here(t) && t.active
  return matches.sort(({tab:a, score:x}, {tab:b, score:y}) =>
    y - x || current(a) - current(b) ||
    (terms.length ? here(b) - here(a) : 0) ||
    b.recent - a.recent || here(b) - here(a) || a.win - b.win || a.index - b.index
  ).map(hit => hit.tab)
}
