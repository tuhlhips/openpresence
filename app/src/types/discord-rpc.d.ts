declare module 'discord-rpc' {
  import { EventEmitter } from 'events'
  class Client extends EventEmitter {
    constructor(options: { transport: string })
    login(options: { clientId: string }): Promise<any>
    setActivity(activity: any): Promise<any>
    clearActivity(activityId?: string): Promise<any>
    getUser(): Promise<any>
    destroy(): Promise<any>
  }
  export { Client }
}
