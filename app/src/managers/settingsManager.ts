import Store from 'electron-store'

interface Settings {
  autoLaunch: boolean
}

const defaults: Settings = {
  autoLaunch: true
}

export class SettingsManager {
  private store: Store<Settings>

  constructor() {
    this.store = new Store<Settings>({ defaults })
  }

  get<K extends keyof Settings>(key: K): Settings[K] {
    return this.store.get(key)
  }

  set<K extends keyof Settings>(key: K, value: Settings[K]) {
    this.store.set(key, value)
  }

  getAll(): Settings {
    return this.store.store
  }

  update(extensionSettings: any) {
    if (extensionSettings && typeof extensionSettings.autoLaunch === 'boolean') {
      this.set('autoLaunch', extensionSettings.autoLaunch)
    }
  }
}
