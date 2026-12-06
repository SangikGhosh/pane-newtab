// Now Playing, page side. Runs in the page's own JavaScript world (registered by
// src/features/media/media.ts) so it sees what the page tells the browser's media session and can
// call the page's own media handlers, as the system media controls do. It talks only to
// bridge.js, through DOM events, and reports display data only.
;(() => {
  const STATE = 'pane:media-state'
  const COMMAND = 'pane:media-command'
  const FLAG = Symbol.for('pane.media')
  // Injected again into a page that already has it (after an extension reload): just report.
  if (window[FLAG]) {
    document.dispatchEvent(new CustomEvent(COMMAND, { detail: '{"action":"report"}' }))
    return
  }
  Object.defineProperty(window, FLAG, { value: true })

  const EVENTS = ['play', 'playing', 'pause', 'waiting', 'ended', 'seeked', 'ratechange', 'durationchange', 'loadedmetadata', 'volumechange', 'emptied']
  const session = navigator.mediaSession
  const handlers = new Map()
  const tracked = new WeakSet()
  const elements = new Set()
  let current = null
  let positionState = null
  let playing = false
  let since = 0
  let timer = 0
  let lastSent = null

  const report = () => {
    if (!timer) timer = setTimeout(emit, 80)
  }

  if (session) {
    const proto = MediaSession.prototype
    const { setActionHandler, setPositionState } = proto
    proto.setActionHandler = function (action, handler) {
      setActionHandler.call(this, action, handler)
      if (this !== session) return
      if (handler) handlers.set(action, handler)
      else handlers.delete(action)
      report()
    }
    if (setPositionState) {
      proto.setPositionState = function (state) {
        setPositionState.call(this, state)
        if (this !== session) return
        positionState = state && state.duration ? { ...state, at: Date.now() } : null
        report()
      }
    }
    for (const name of ['metadata', 'playbackState']) {
      const desc = Object.getOwnPropertyDescriptor(proto, name)
      if (!desc || !desc.set) continue
      Object.defineProperty(proto, name, {
        ...desc,
        set(value) {
          desc.set.call(this, value)
          report()
          // Sites move their queue's "now playing" mark a moment after the track changes.
          setTimeout(report, 1000)
        },
      })
    }
  }

  // Short clips (UI sounds) and muted autoplay (previews, hero videos) are not "playing".
  const audible = (el) => !el.muted && el.volume > 0 && !(el.duration < 5)

  function onEvent(event) {
    const el = event.target
    if (!(el instanceof HTMLMediaElement)) return
    track(el)
    if ((event.type === 'play' || event.type === 'playing') && audible(el)) current = el
    report()
  }

  function track(el) {
    if (tracked.has(el)) return
    tracked.add(el)
    elements.add(el)
    for (const type of EVENTS) el.addEventListener(type, onEvent)
  }

  // Events of elements in the document reach this capture listener; detached players
  // (new Audio()) are caught when they are told to play.
  for (const type of EVENTS) document.addEventListener(type, onEvent, true)
  const play = HTMLMediaElement.prototype.play
  HTMLMediaElement.prototype.play = function () {
    track(this)
    return play.apply(this, arguments)
  }

  function pickElement() {
    for (const el of elements) if (!el.isConnected && el.paused && el !== current) elements.delete(el)
    if (current && !current.currentSrc && current.paused) current = null
    if (current && !current.paused) return current
    for (const el of elements) if (!el.paused && audible(el)) return (current = el)
    return current
  }

  function artwork(meta, el) {
    const images = meta && meta.artwork ? [...meta.artwork] : []
    const size = (image) => parseInt(image.sizes, 10) || 0
    images.sort((a, b) => size(b) - size(a))
    if (el instanceof HTMLVideoElement && el.poster) images.push({ src: el.poster })
    for (const image of images) {
      try {
        const src = new URL(image.src, document.baseURI).href
        if (/^https?:/.test(src) || (src.startsWith('data:image/') && src.length < 400_000)) return src
      } catch {}
    }
    return null
  }

  // Up next. Browsers expose no queue, so it is read from the page on the sites that show it.
  const text = (el, selector) => (el.querySelector(selector)?.textContent || '').trim()
  const image = (el) => {
    const src = el.querySelector('img')?.src
    return src && /^https:/.test(src) ? src : null
  }
  const after = (items) => {
    const at = items.findIndex((el) => el.hasAttribute('selected'))
    return at < 0 ? [] : items.slice(at + 1)
  }
  const QUEUES = {
    'music.youtube.com': () =>
      after([...document.querySelectorAll('ytmusic-player-queue-item')].filter((el) => !el.closest('#counterpart-renderer, [hidden]'))).map((el) => ({
        title: text(el, '.song-title'),
        artist: text(el, '.byline'),
        // Thumbnails further down load lazily; the item's own data has them.
        artwork: image(el) || el.data?.thumbnail?.thumbnails?.[0]?.url || null,
        play: () => (el.querySelector('ytmusic-play-button-renderer') || el).click(),
      })),
    'www.youtube.com': () =>
      after([...document.querySelectorAll('ytd-playlist-panel-renderer#playlist ytd-playlist-panel-video-renderer')].filter((el) => !el.closest('[hidden]'))).map((el) => {
        const link = el.querySelector('a#wc-endpoint')
        // Thumbnails further down load lazily; the video id gives one anyway.
        const id = link && new URL(link.href).searchParams.get('v')
        return {
          title: text(el, '#video-title'),
          artist: text(el, '#byline'),
          artwork: image(el) || (id ? `https://i.ytimg.com/vi/${id}/mqdefault.jpg` : null),
          play: () => link && link.click(),
        }
      }),
    // Only while Spotify's queue is open, and only in English: its lists are "Next in queue", "Next from: …".
    'open.spotify.com': () =>
      [...document.querySelectorAll('[role="grid"][aria-label^="Next"] [data-testid="tracklist-row"]')].map((el) => ({
        title: text(el, '[data-testid="internal-track-link"]'),
        artist: [...el.querySelectorAll('a[href^="/artist/"]')].map((a) => a.textContent).join(', '),
        artwork: image(el),
        play: () => el.querySelector('button[aria-label^="Play"]')?.click(),
      })),
  }
  const readQueue = () => {
    try {
      return (QUEUES[location.hostname]?.() || []).filter((item) => item.title).slice(0, 10)
    } catch {
      return []
    }
  }

  function emit() {
    timer = 0
    const el = pickElement()
    const meta = session && session.metadata
    if (!el && !(meta && session.playbackState !== 'none')) return send(null)

    const isPlaying = el ? !el.paused && !el.ended : session.playbackState === 'playing'
    if (isPlaying !== playing) {
      playing = isPlaying
      since = Date.now()
    }

    let duration = 0
    let position = 0
    let rate = 1
    if (positionState) {
      rate = positionState.playbackRate || 1
      duration = positionState.duration
      position = (positionState.position || 0) + (isPlaying ? ((Date.now() - positionState.at) / 1000) * rate : 0)
    } else if (el) {
      duration = el.duration
      position = el.currentTime
      rate = el.playbackRate
    }
    // A paused element's time is exact, while the page's last setPositionState may predate
    // much of what played since (YouTube Music sets it only now and then).
    if (el && !isPlaying) position = el.currentTime
    const live = duration === Infinity
    if (!Number.isFinite(duration)) duration = 0
    // Buffering holds the position still.
    if (el && isPlaying && el.readyState < 3) rate = 0

    send({
      title: (meta && meta.title) || document.title,
      artist: (meta && meta.artist) || '',
      album: (meta && meta.album) || '',
      artwork: artwork(meta, el),
      playing: isPlaying,
      since,
      position,
      duration,
      rate,
      live,
      at: Date.now(),
      video: el instanceof HTMLVideoElement && el.videoWidth > 0,
      queue: readQueue().map(({ title, artist, artwork }) => ({ title, artist, artwork })),
      actions: {
        prev: handlers.has('previoustrack'),
        next: handlers.has('nexttrack'),
        seek: handlers.has('seekto') || (Boolean(el) && duration > 0),
      },
    })
  }

  function send(state) {
    if (state === null && lastSent === null) return
    lastSent = state
    document.dispatchEvent(new CustomEvent(STATE, { detail: JSON.stringify(state) }))
  }

  const call = (action, details) => {
    const handler = handlers.get(action)
    if (!handler) return false
    try {
      handler({ action, ...details })
    } catch {}
    return true
  }

  function run({ action, time, title }) {
    const el = current
    if (action === 'play') call('play') || (el && el.play().catch(() => {}))
    else if (action === 'pause') call('pause') || (el && el.pause())
    else if (action === 'next') call('nexttrack')
    else if (action === 'prev') call('previoustrack')
    else if (action === 'seekto' && Number.isFinite(time)) call('seekto', { seekTime: time }) || (el && (el.currentTime = time))
    else if (action === 'seekby' && Number.isFinite(time)) {
      call(time < 0 ? 'seekbackward' : 'seekforward', { seekOffset: Math.abs(time) }) || (el && (el.currentTime = Math.max(0, el.currentTime + time)))
    }
    else if (action === 'jump') {
      const queue = readQueue()
      const item = queue[time]?.title === title ? queue[time] : queue.find((q) => q.title === title)
      item?.play()
      setTimeout(report, 1000)
    }
    if (action === 'report') lastSent = undefined
    report()
  }

  document.addEventListener(COMMAND, (event) => {
    try {
      run(JSON.parse(event.detail))
    } catch {}
  })

  // Injected into a page that is already playing: find what is there now.
  for (const el of document.querySelectorAll('audio, video')) {
    track(el)
    if (!el.paused && audible(el)) current = el
  }
  if (current) {
    playing = true
    since = Date.now()
  }
  report()
})()
