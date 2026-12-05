try {
  var boot = JSON.parse(localStorage.getItem('pane:boot') || 'null')
  if (boot) {
    var root = document.documentElement
    root.className = boot.classes
    for (var key in boot.vars) root.style.setProperty(key, boot.vars[key])
  }
} catch (error) {
  localStorage.removeItem('pane:boot')
}
