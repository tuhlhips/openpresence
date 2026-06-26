# OpenPresence

Free, open-source Discord Rich Presence for the web. No accounts, no paywall, no central server.

## What is this?

OpenPresence is a self-hosted alternative to PreMiD. It shows what you're doing on the web (watching YouTube, Netflix, Spotify, etc.) as your Discord "Now Playing" status.

## Architecture

```
Browser Extension  →  Electron App  →  Discord
(DOM scraping)       (relay)         (Rich Presence)
```

- **Browser Extension** (Chrome/Firefox): detects what website you're on, scrapes page data, sends it to the Electron app via Socket.IO
- **Electron App**: headless tray app, receives presence data from the extension and pushes it to Discord via Discord RPC
- **Presence Definitions**: JSON files that tell the extension how to scrape each website

## Setup

### 1. Start the Electron app

```bash
cd app
npm install
npm run build
npm start
```

The app runs as a tray icon (hidden from dock on macOS). It listens on `localhost:3020`.

### 2. Install the browser extension

1. Open `chrome://extensions/`
2. Enable "Developer mode"
3. Click "Load unpacked"
4. Select the `extension/` folder

### 3. Make sure Discord is running

Discord must be running on your desktop for Rich Presence to work.

## Built-in Presences

- YouTube
- Netflix
- Twitch
- Spotify
- GitHub
- NiggaMovies

## Creating a Presence

Each presence is a JSON file:

```json
{
  "id": "yourservice",
  "name": "Your Service",
  "icon": "🌐",
  "match": [{ "hostEquals": "example.com" }],
  "clientId": "YOUR_DISCORD_APP_ID",
  "presence": {
    "details": "Doing $thing",
    "state": "$status",
    "largeImageKey": "your_icon",
    "largeImageText": "Your Service"
  }
}
```

Create a Discord Application at [discord.com/developers](https://discord.com/developers/applications) and upload artwork to the Rich Presence settings.

## License

MIT
