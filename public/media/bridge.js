// Now Playing, extension side of the page. Runs in an isolated world next to hook.js: forwards
// its reports to Pane's open new tab pages, and their commands back to it.
;(() => {
  // A copy left by an earlier version of the extension has a dead runtime; replace it.
  if (globalThis.paneMediaBridge?.()) return
  const runtime = chrome.runtime
  globalThis.paneMediaBridge = () => Boolean(runtime.id)

  let reported = false
  const post = (state) => {
    if (!runtime.id || (state === null && !reported)) return
    reported = state !== null
    runtime.sendMessage({ type: 'pane:media', state }).catch(() => {})
  }
  const command = (command) => document.dispatchEvent(new CustomEvent('pane:media-command', { detail: JSON.stringify(command) }))

  document.addEventListener('pane:media-state', (event) => {
    if (typeof event.detail !== 'string') return
    try {
      post(JSON.parse(event.detail))
    } catch {}
  })

  runtime.onMessage.addListener((message, _sender, reply) => {
    if (message?.type !== 'pane:media-command') return
    command(message.command)
    reply(true)
  })

  addEventListener('pagehide', () => post(null))
  addEventListener('pageshow', (event) => event.persisted && command({ action: 'report' }))
})()
