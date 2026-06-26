// OpenPresence Service Worker — connects to Electron app via Socket.IO
// Uses Engine.IO protocol directly (no npm needed for MV3)

const SOCKET_URL = 'http://localhost:3020'
const RECONNECT_DELAY = 3000

let ws = null
let connected = false
let discordUser = null
let enabled = true
let presences = []
let activePresences = {} // { tabId: { clientId, presenceData } }
let pingInterval = null
let handlers = {}

// ─── Built-in Presences ──────────────────────────────────────────

const builtinPresences = [
  {
    id: 'youtube',
    name: 'YouTube',
    icon: '🎬',
    match: [{ hostEquals: 'www.youtube.com' }, { hostEquals: 'youtube.com' }],
    clientId: '1313847650956644394',
    presence: {
      details: 'Watching $title',
      state: '$channel',
      largeImageKey: 'youtube',
      largeImageText: 'YouTube',
      smallImageKey: 'play',
      smallImageText: 'Playing'
    }
  },
  {
    id: 'netflix',
    name: 'Netflix',
    icon: '🍿',
    match: [{ hostEquals: 'www.netflix.com' }, { hostEquals: 'netflix.com' }],
    clientId: '1313847650956644394',
    presence: {
      details: 'Watching $title',
      state: '$episode',
      largeImageKey: 'netflix',
      largeImageText: 'Netflix'
    }
  },
  {
    id: 'twitch',
    name: 'Twitch',
    icon: '🎮',
    match: [{ hostEquals: 'www.twitch.tv' }, { hostEquals: 'twitch.tv' }],
    clientId: '1313847650956644394',
    presence: {
      details: '$title',
      state: '$streamer',
      largeImageKey: 'twitch',
      largeImageText: 'Twitch',
      smallImageKey: 'live',
      smallImageText: 'Live'
    }
  },
  {
    id: 'spotify',
    name: 'Spotify',
    icon: '🎵',
    match: [{ hostEquals: 'open.spotify.com' }],
    clientId: '1313847650956644394',
    presence: {
      details: '$song',
      state: 'by $artist',
      largeImageKey: 'spotify',
      largeImageText: 'Spotify',
      smallImageKey: 'music',
      smallImageText: 'Listening'
    }
  },
  {
    id: 'github',
    name: 'GitHub',
    icon: '💻',
    match: [{ hostEquals: 'github.com' }],
    clientId: '1313847650956644394',
    presence: {
      details: 'Browsing $repo',
      state: '$page',
      largeImageKey: 'github',
      largeImageText: 'GitHub'
    }
  },
  {
    id: 'niggamovies',
    name: 'NiggaMovies',
    icon: '🎥',
    match: [{ hostEquals: 'niggamovies.org' }, { hostEquals: 'www.niggamovies.org' }],
    clientId: '1313847650956644394',
    presence: {
      details: 'Watching $title',
      state: '$type',
      largeImageKey: 'niggamovies',
      largeImageText: 'NiggaMovies'
    }
  }
]

// ─── Engine.IO / Socket.IO Protocol ──────────────────────────────

function emit(eventName, data) {
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(`42["${eventName}",${JSON.stringify(data)}]`)
  }
}

function on(eventName, handler) {
  handlers[eventName] = handler
}

function handleMessage(raw) {
  // Socket.IO framed messages: "42["event",data]" or "42["event",data];"
  const match = raw.match(/^42\[(.+)\];?$/)
  if (!match) return
  try {
    const [eventName, ...args] = JSON.parse('[' + match[1] + ']')
    if (handlers[eventName]) {
      handlers[eventName](...args)
    }
  } catch {}
}

async function connect() {
  try {
    // Step 1: HTTP long-poll handshake
    const handshakeRes = await fetch(`${SOCKET_URL}/socket.io/?EIO=4&transport=polling`)
    const text = await handshakeRes.text()
    const jsonMatch = text.match(/\{.*\}/)
    if (!jsonMatch) throw new Error('Bad handshake')
    const { sid } = JSON.parse(jsonMatch[0])

    // Step 2: Upgrade to WebSocket
    const wsUrl = SOCKET_URL.replace('http', 'ws') +
      `/socket.io/?EIO=4&transport=websocket&sid=${sid}`
    ws = new WebSocket(wsUrl)

    ws.onopen = () => {
      ws.send('2probe') // Engine.IO probe
    }

    ws.onmessage = (event) => {
      const msg = event.data

      // Engine.IO pong — connection alive
      if (msg === '3') return

      // Socket.IO probe response — upgrade confirmed
      if (msg === '3probe') {
        ws.send('5') // Socket.IO upgrade
        connected = true
        updateBadge()

        // Start ping interval (25s, matching server config)
        if (pingInterval) clearInterval(pingInterval)
        pingInterval = setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) ws.send('2')
        }, 25000)

        return
      }

      // Engine.IO ping — respond with pong
      if (msg === '2') {
        ws.send('3')
        return
      }

      // Socket.IO event
      handleMessage(msg)
    }

    ws.onclose = () => {
      connected = false
      if (pingInterval) { clearInterval(pingInterval); pingInterval = null }
      updateBadge()
      setTimeout(connect, RECONNECT_DELAY)
    }

    ws.onerror = () => {
      connected = false
    }
  } catch {
    setTimeout(connect, RECONNECT_DELAY)
  }
}

// ─── Event Handlers ──────────────────────────────────────────────

on('discordUser', (user) => {
  discordUser = user
  console.log('[OpenPresence] Discord user:', user?.username || 'not connected')
})

on('localPresence', (data) => {
  if (data?.metadata?.id && data?.presence) {
    const idx = presences.findIndex(p => p.id === data.metadata.id)
    if (idx !== -1) presences[idx] = { ...presences[idx], ...data }
    else presences.push(data)
  }
})

// ─── Badge Updates ───────────────────────────────────────────────

function updateBadge() {
  const count = Object.keys(activePresences).length
  if (connected && count > 0) {
    chrome.action.setBadgeText({ text: String(count) })
    chrome.action.setBadgeBackgroundColor({ color: '#5865F2' })
  } else if (connected) {
    chrome.action.setBadgeText({ text: '' })
  } else {
    chrome.action.setBadgeText({ text: '!' })
    chrome.action.setBadgeBackgroundColor({ color: '#ED4245' })
  }
}

// ─── Tab Monitoring ──────────────────────────────────────────────

function findMatchingPresence(url) {
  for (const presence of presences) {
    if (!presence.match) continue
    for (const rule of presence.match) {
      if (rule.hostEquals && rule.hostEquals === url.hostname) return presence
      if (rule.hostContains && url.hostname.includes(rule.hostContains)) return presence
      if (rule.urlPattern && new RegExp(rule.urlPattern).test(url.href)) return presence
    }
  }
  return null
}

async function checkTab(tabId, url) {
  if (!enabled || !connected || !url) return
  try {
    const parsedUrl = new URL(url)
    const match = findMatchingPresence(parsedUrl)
    if (match) {
      activePresences[tabId] = { clientId: match.clientId, presenceId: match.id, data: match.presence }
    } else if (activePresences[tabId]) {
      emit('clearActivity', { clientId: activePresences[tabId].clientId })
      delete activePresences[tabId]
    }
    updateBadge()
  } catch {}
}

// ─── Scrape Polling (every 3s for active tabs) ───────────────────

const SCRAPE_INTERVAL = 3000

async function scrapeAndForward(tabId) {
  const active = activePresences[tabId]
  if (!active || !enabled || !connected) return

  try {
    const response = await chrome.tabs.sendMessage(tabId, {
      type: 'SCRAPE_PAGE',
      presenceId: active.presenceId
    })
    if (response?.data) {
      emit('setActivity', {
        clientId: active.clientId,
        presenceData: response.data
      })
    }
  } catch {
    // Content script not injected yet — try injecting it
    try {
      await chrome.scripting.executeScript({
        target: { tabId },
        files: ['src/content.js']
      })
    } catch {}
  }
}

async function pollActiveTabs() {
  for (const tabId of Object.keys(activePresences)) {
    await scrapeAndForward(Number(tabId))
  }
}

setInterval(pollActiveTabs, SCRAPE_INTERVAL)

// ─── Content Script Messages ─────────────────────────────────────

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'GET_STATUS') {
    sendResponse({
      connected,
      discordUser,
      enabled,
      activePresences: Object.keys(activePresences).length,
      presences: presences.map(p => ({ id: p.id, name: p.name, icon: p.icon }))
    })
    return true
  }

  if (message.type === 'SET_ENABLED') {
    enabled = message.enabled
    chrome.storage.local.set({ enabled })
    if (!enabled) {
      Object.values(activePresences).forEach(p => emit('clearActivity', { clientId: p.clientId }))
      activePresences = {}
    }
    updateBadge()
    sendResponse({ ok: true })
    return true
  }

  if (message.type === 'PRESENCE_UPDATE') {
    const active = activePresences[message.tabId]
    if (active) {
      emit('setActivity', { clientId: active.clientId, presenceData: message.data })
    }
    sendResponse({ ok: true })
    return true
  }

  if (message.type === 'CLEAR_ACTIVITY') {
    const active = activePresences[message.tabId]
    if (active) {
      emit('clearActivity', { clientId: active.clientId })
      delete activePresences[message.tabId]
      updateBadge()
    }
    sendResponse({ ok: true })
    return true
  }

  // Content script detected SPA navigation
  if (message.type === 'PAGE_CHANGED') {
    // Find the tab ID from sender
    const tabId = sender.tab?.id
    if (tabId) {
      checkTab(tabId, message.url)
      // Also trigger an immediate scrape for the new page
      setTimeout(() => scrapeAndForward(tabId), 500)
    }
    return true
  }
})

// ─── Tab Lifecycle ───────────────────────────────────────────────

chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.url || changeInfo.status === 'complete') {
    checkTab(tabId, changeInfo.url || tab.url)
  }
})

chrome.tabs.onRemoved.addListener((tabId) => {
  if (activePresences[tabId]) {
    emit('clearActivity', { clientId: activePresences[tabId].clientId })
    delete activePresences[tabId]
    updateBadge()
  }
})

// ─── Init ────────────────────────────────────────────────────────

async function init() {
  const stored = await chrome.storage.local.get(['enabled', 'customPresences'])
  enabled = stored.enabled !== false
  presences = stored.customPresences || builtinPresences
  if (!stored.customPresences) {
    await chrome.storage.local.set({ customPresences: presences })
  }

  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
  if (tab?.url) checkTab(tab.id, tab.url)

  connect()
}

init()
