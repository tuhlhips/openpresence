// OpenPresence Popup Script

const statusDot = document.getElementById('status-dot')
const statusText = document.getElementById('status-text')
const userName = document.getElementById('user-name')
const userAvatar = document.getElementById('user-avatar')
const enableToggle = document.getElementById('enable-toggle')
const presencesList = document.getElementById('presences-list')

async function loadStatus() {
  chrome.runtime.sendMessage({ type: 'GET_STATUS' }, (res) => {
    if (!res) return

    // Connection status
    if (res.connected) {
      statusDot.className = 'status-dot connected'
      statusText.textContent = 'Connected'
    } else {
      statusDot.className = 'status-dot disconnected'
      statusText.textContent = 'Disconnected'
    }

    // Discord user
    if (res.discordUser) {
      userAvatar.textContent = '👤'
      userName.textContent = res.discordUser.username || 'Connected'
    } else {
      userAvatar.textContent = '❌'
      userName.textContent = 'Discord not connected'
    }

    // Toggle
    enableToggle.checked = res.enabled

    // Presences
    renderPresences(res.presences || [], res.activePresences)
  })
}

function renderPresences(presences, activeCount) {
  if (presences.length === 0) {
    presencesList.innerHTML = '<div class="empty">No presences installed.<br>Visit the OpenPresence store to add more.</div>'
    return
  }

  presencesList.innerHTML = presences.map(p => `
    <div class="presence-item" data-id="${p.id}">
      <div class="presence-icon">${p.icon || '🌐'}</div>
      <div class="presence-info">
        <div class="presence-name">${p.name}</div>
        <div class="presence-url">${p.service || p.id}</div>
      </div>
    </div>
  `).join('')
}

// Enable/disable toggle
enableToggle.addEventListener('change', () => {
  chrome.runtime.sendMessage({
    type: 'SET_ENABLED',
    enabled: enableToggle.checked
  })
})

// Poll status every 2s
loadStatus()
setInterval(loadStatus, 2000)
