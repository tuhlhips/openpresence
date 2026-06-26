import { Client } from 'discord-rpc'

// PreMiD uses a hardcoded client ID for fetching user info
// We use our own open-source client ID
const DISCORD_USER_CLIENT = '1313847650956644394'

interface RPCClientInstance {
  client: Client
  clientId: string
  connected: boolean
  presenceData: any
  login(): Promise<any>
  setActivity(data: any): void
  clearActivity(): void
  destroy(): void
}

class RPCClient implements RPCClientInstance {
  client: Client
  clientId: string
  connected: boolean
  presenceData: any

  constructor(clientId: string) {
    this.clientId = clientId
    this.connected = false
    this.presenceData = null

    this.client = new Client({ transport: 'ipc' })

    this.client.on('ready', () => {
      this.connected = true
      if (this.presenceData) {
        this.client.setActivity(this.presenceData)
      }
    })

    this.client.on('disconnected', () => {
      this.connected = false
      this.destroy()
    })
  }

  login() {
    return this.client.login({ clientId: this.clientId })
  }

  setActivity(data: any) {
    this.presenceData = data
    if (this.connected) {
      this.client.setActivity(data)
    }
  }

  clearActivity() {
    if (this.connected) {
      this.client.clearActivity()
    }
    this.presenceData = null
  }

  destroy() {
    this.clearActivity()
    this.client.destroy().catch(() => {})
    const idx = rpcClients.indexOf(this)
    if (idx !== -1) rpcClients.splice(idx, 1)
  }
}

const rpcClients: RPCClientInstance[] = []

export class DiscordManager {
  async setActivity(presence: any) {
    const clientId = presence.clientId
    let rpc = rpcClients.find(c => c.clientId === clientId) as RPCClient | undefined

    if (rpc) {
      rpc.setActivity(presence.presenceData)
      return
    }

    rpc = new RPCClient(clientId)
    rpc.presenceData = presence.presenceData
    rpcClients.push(rpc)

    try {
      await rpc.login()
    } catch (err) {
      console.error(`[OpenPresence] Failed to connect RPC for ${clientId}:`, err)
      rpc.destroy()
    }
  }

  async clearActivity(clientId?: string) {
    if (clientId) {
      const rpc = rpcClients.find(c => c.clientId === clientId)
      if (rpc) rpc.clearActivity()
      return
    }
    rpcClients.forEach(rpc => rpc.clearActivity())
  }

  async getDiscordUser(): Promise<any> {
    return new Promise((resolve) => {
      const client = new Client({ transport: 'ipc' })

      client.on('ready', async () => {
        try {
          const user = await client.getUser()
          resolve(user)
        } catch {
          resolve(null)
        }
        client.destroy().catch(() => {})
      })

      client.on('disconnected', () => {
        resolve(null)
      })

      client.login({ clientId: DISCORD_USER_CLIENT }).catch(() => {
        resolve(null)
      })

      // Timeout after 5s
      setTimeout(() => {
        client.destroy().catch(() => {})
        resolve(null)
      }, 5000)
    })
  }

  destroyAll() {
    rpcClients.forEach(rpc => rpc.destroy())
    rpcClients.length = 0
  }
}
