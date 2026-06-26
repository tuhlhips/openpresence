// OpenPresence Content Script — scrapes page data and sends to service worker
// Each presence definition tells us WHAT to scrape. This script does the scraping.

(function() {
  'use strict'

  // Listen for messages from service worker
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.type === 'SCRAPE_PAGE') {
      const data = scrapePage(message.presenceId)
      sendResponse({ data })
      return true
    }
  })

  // Notify service worker when page changes (SPA navigation)
  let lastUrl = location.href
  const observer = new MutationObserver(() => {
    if (location.href !== lastUrl) {
      lastUrl = location.href
      chrome.runtime.sendMessage({
        type: 'PAGE_CHANGED',
        url: location.href,
        hostname: location.hostname
      })
    }
  })
  observer.observe(document, { subtree: true, childList: true })

  // ─── Scrapers per service ────────────────────────────────────

  function scrapePage(presenceId) {
    const scrapers = {
      youtube: scrapeYouTube,
      netflix: scrapeNetflix,
      twitch: scrapeTwitch,
      spotify: scrapeSpotify,
      github: scrapeGitHub,
      niggamovies: scrapeNiggaMovies
    }

    const scraper = scrapers[presenceId]
    if (!scraper) return null
    return scraper()
  }

  function scrapeYouTube() {
    const title = document.querySelector('meta[name="title"]')?.content ||
                  document.title?.replace(' - YouTube', '').trim() || null
    const channel = document.querySelector('ytd-channel-name a, #channel-name a')?.textContent?.trim() ||
                    document.querySelector('link[itemprop="name"]')?.content || null
    const isPlaying = !document.querySelector('.ytp-play-button[aria-label="Play"]')
    const thumbnail = document.querySelector('meta[property="og:image"]')?.content || null
    const videoId = new URLSearchParams(location.search).get('v')

    if (!title) return null

    return {
      details: title,
      state: channel || 'YouTube',
      largeImageKey: thumbnail ? 'youtube_playing' : 'youtube',
      largeImageText: title,
      smallImageKey: isPlaying ? 'play' : 'pause',
      smallImageText: isPlaying ? 'Playing' : 'Paused',
      buttons: videoId ? [{ label: 'Watch', url: `https://www.youtube.com/watch?v=${videoId}` }] : []
    }
  }

  function scrapeNetflix() {
    const title = document.querySelector('.video-title h4, .preview-modal-title')?.textContent?.trim() ||
                  document.querySelector('meta[property="og:title"]')?.content || null
    const episode = document.querySelector('.video-title .episode-title, .preview-modal-seasonsEpisodes')?.textContent?.trim() || null
    const thumbnail = document.querySelector('meta[property="og:image"]')?.content || null

    if (!title) return null

    return {
      details: title,
      state: episode || 'Netflix',
      largeImageKey: 'netflix',
      largeImageText: 'Netflix',
      buttons: [{ label: 'Watch', url: location.href }]
    }
  }

  function scrapeTwitch() {
    const streamer = document.querySelector('.channel-name, [data-a-target="channel-header-offline-channel-name"]')?.textContent?.trim() ||
                     document.querySelector('meta[property="og:title"]')?.content?.split(' - ')?.[0] || null
    const title = document.querySelector('[data-a-target="stream-game-header"] .tw-title, .stream-title')?.textContent?.trim() ||
                  document.querySelector('meta[name="description"]')?.content?.split(' - ')?.[1]?.trim() || null
    const isLive = !!document.querySelector('.live-indicator, [data-a-target="player-play-pause-button"]')

    if (!streamer) return null

    return {
      details: title || 'Twitch',
      state: streamer,
      largeImageKey: 'twitch',
      largeImageText: 'Twitch',
      smallImageKey: isLive ? 'live' : 'offline',
      smallImageText: isLive ? 'Live' : 'Offline',
      buttons: [{ label: 'Watch', url: location.href }]
    }
  }

  function scrapeSpotify() {
    const song = document.querySelector('[data-testid="now-playing-track"] a, .track-info__name a')?.textContent?.trim() ||
                 document.querySelector('meta[property="og:title"]')?.content?.split(' - ')?.[0] || null
    const artist = document.querySelector('[data-testid="now-playing-artist"] a, .track-info__artists a')?.textContent?.trim() ||
                   document.querySelector('meta[property="og:title"]')?.content?.split(' - ')?.[1] || null
    const isPlaying = !document.querySelector('[data-testid="play-button"] [aria-label="Play"]')

    if (!song) return null

    return {
      details: song,
      state: artist || 'Spotify',
      largeImageKey: 'spotify',
      largeImageText: 'Spotify',
      smallImageKey: isPlaying ? 'play' : 'pause',
      smallImageText: isPlaying ? 'Playing' : 'Paused',
      buttons: [{ label: 'Listen', url: location.href }]
    }
  }

  function scrapeGitHub() {
    const parts = location.pathname.split('/').filter(Boolean)
    const repo = parts.length >= 2 ? `${parts[0]}/${parts[1]}` : null
    const page = parts.length === 2 ? 'Repository' :
                 parts[2] === 'issues' ? 'Issues' :
                 parts[2] === 'pulls' ? 'Pull Requests' :
                 parts[2] === 'actions' ? 'Actions' :
                 parts[2] === 'wiki' ? 'Wiki' :
                 parts.length > 2 ? parts.slice(2).join('/') : 'Home'

    return {
      details: repo || 'GitHub',
      state: page,
      largeImageKey: 'github',
      largeImageText: 'GitHub',
      buttons: [{ label: 'View', url: location.href }]
    }
  }

  function scrapeNiggaMovies() {
    const title = document.querySelector('h1, .movie-title, .detail-title')?.textContent?.trim() ||
                  document.querySelector('meta[property="og:title"]')?.content || null
    const type = location.pathname.includes('/tv/') ? 'TV Show' :
                 location.pathname.includes('/movie/') ? 'Movie' : 'Browsing'
    const poster = document.querySelector('meta[property="og:image"]')?.content || null

    return {
      details: title || 'NiggaMovies',
      state: type,
      largeImageKey: 'niggamovies',
      largeImageText: 'NiggaMovies',
      buttons: [{ label: 'Watch', url: location.href }]
    }
  }

})()
