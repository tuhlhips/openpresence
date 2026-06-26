import { Tray, Menu, nativeImage, NativeImage } from 'electron'
import * as path from 'path'

export class TrayManager {
  private tray: Tray | null = null

  constructor() {
    this.tray = new Tray(this.getIcon())
    this.tray.setToolTip('OpenPresence')
    this.tray.setContextMenu(this.buildMenu())
  }

  private getIcon(): NativeImage {
    const iconPath = path.join(__dirname, '../assets/iconTemplate.png')
    return nativeImage.createFromPath(iconPath)
  }

  private buildMenu(): Menu {
    return Menu.buildFromTemplate([
      {
        label: 'OpenPresence v1.0.0',
        enabled: false
      },
      { type: 'separator' },
      {
        label: 'Extension: Not connected',
        enabled: false
      },
      { type: 'separator' },
      {
        label: 'Quit',
        click: () => {
          process.exit(0)
        }
      }
    ])
  }

  updateStatus(connected: boolean) {
    if (!this.tray) return
    this.tray.setContextMenu(Menu.buildFromTemplate([
      {
        label: 'OpenPresence v1.0.0',
        enabled: false
      },
      { type: 'separator' },
      {
        label: connected ? 'Extension: Connected' : 'Extension: Not connected',
        enabled: false
      },
      { type: 'separator' },
      {
        label: 'Quit',
        click: () => {
          process.exit(0)
        }
      }
    ]))
  }

  destroy() {
    this.tray?.destroy()
    this.tray = null
  }
}
