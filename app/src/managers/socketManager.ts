import { Server } from 'socket.io'
import { createServer } from 'http'
import { DiscordManager } from './discordManager'

const PORT = 3020

export class SocketManager {
  private io: Server
  private server: ReturnType<typeof createServer>
  private discord: DiscordManager
  private extensionSocket: any = null

  constructor(discord: DiscordManager) {
    this.discord = discord
    this.server = createServer()
    this.io = new Server(this.server, {
      cors: {
        origin: '*',
        methods: ['GET', 'POST']
      }
    })

    this.io.on('connection', (socket) => {
      this.extensionSocket = socket
      console.log('[OpenPresence] Browser extension connected')

      // Send Discord user info on connect
      this.discord.getDiscordUser().then(user => {
        socket.emit('discordUser', user)
      })

      // Handle presence data from extension
      socket.on('setActivity', (data) => {
        this.discord.setActivity(data)
      })

      socket.on('clearActivity', (data) => {
        this.discord.clearActivity(data?.clientId)
      })

      socket.on('settingUpdate', (data) => {
        console.log('[OpenPresence] Settings updated:', data)
      })

      socket.on('getVersion', (callback) => {
        if (typeof callback === 'function') {
          callback(require('../../package.json').version)
        }
      })

      socket.on('disconnect', () => {
        console.log('[OpenPresence] Browser extension disconnected')
        this.discord.destroyAll()
        this.extensionSocket = null
      })
    })

    this.server.listen(PORT, () => {
      console.log(`[OpenPresence] Socket.IO server listening on port ${PORT}`)
    })

    this.server.on('error', (err: any) => {
      if (err.code === 'EADDRINUSE') {
        console.error(`[OpenPresence] Port ${PORT} is already in use. Is another instance running?`)
        process.exit(1)
      }
    })
  }

  isConnected(): boolean {
    return this.extensionSocket?.connected === true
  }

  close() {
    this.io.close()
    this.server.close()
  }
}
