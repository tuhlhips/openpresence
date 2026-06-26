import { app } from 'electron'
import { TrayManager } from './managers/trayManager'
import { SocketManager } from './managers/socketManager'
import { DiscordManager } from './managers/discordManager'
import { SettingsManager } from './managers/settingsManager'

// Prevent multiple instances
const gotLock = app.requestSingleInstanceLock()
if (!gotLock) {
  app.quit()
}

let tray: TrayManager
let socket: SocketManager
let discord: DiscordManager
let settings: SettingsManager

app.on('ready', async () => {
  // Hide from dock on macOS
  if (process.platform === 'darwin') {
    app.dock?.hide()
  }

  settings = new SettingsManager()
  discord = new DiscordManager()
  tray = new TrayManager()
  socket = new SocketManager(discord)

  console.log('[OpenPresence] Ready')
  console.log('[OpenPresence] Listening on port 3020')
})

app.on('second-instance', () => {
  app.quit()
})

app.on('will-quit', () => {
  discord.destroyAll()
  socket.close()
})
