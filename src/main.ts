import '@fontsource-variable/bodoni-moda'
import '@fontsource/ibm-plex-sans/400.css'
import '@fontsource/ibm-plex-sans/500.css'
import '@fontsource/ibm-plex-mono/400.css'
import './style.css'
import { brushes, WIDTH, HEIGHT, addPoint, renderStroke, type Brush, type Stroke, type Point } from './brushes'
import { Paper, downloadPng, paintPaper } from './paper'
import { Camera, type CameraState } from './camera'
import { SpatialView } from './spatial'
import { contourStudy } from './study'
import type { Landmark, TrackingSample } from './gestures'

const svg = (path: string) => '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true">' + path + '</svg>'
const icons = {
  mark: svg('<path d="M4 9V4h5m6 0h5v5M4 15v5h5m6 0h5v-5M12 7v10M7 12h10"/>'),
  camera: svg('<rect x="3" y="6" width="13" height="12" rx="1"/><path d="m16 10 5-3v10l-5-3z"/>'),
  download: svg('<path d="M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4"/>'),
  undo: svg('<path d="M8 5 3 10l5 5M3 10h11a6 6 0 0 1 6 6v3"/>'),
  redo: svg('<path d="m16 5 5 5-5 5m5-5H10a6 6 0 0 0-6 6v3"/>'),
  erase: svg('<path d="m3 14 10-11 8 8-9 10H9zM7 10l8 8m-3 3h9"/>'),
  cube: svg('<path d="m12 3 9 5v9l-9 5-9-5V8zM3 8l9 5 9-5m-9 5v9"/>'),
  target: svg('<circle cx="12" cy="12" r="7"/><path d="M12 2v5m0 10v5M2 12h5m10 0h5"/>')
}
const palette = ['#252521', '#2448cb', '#9d3c29', '#72754b', '#98627b', '#b27835']
const $ = <T extends Element>(s: string) => document.querySelector<T>(s)!
const app = $<HTMLDivElement>('#app')
app.innerHTML = `
<div class="studio">
  <header class="masthead">
    <div class="identity"><span class="brand-mark">${icons.mark}</span><span class="wordmark">AIRFRAME</span><span class="brand-divider"></span><span class="studio-label">Drawing studio</span></div>
    <div class="header-actions">
      <button id="tracking" class="quiet-button" title="Tracking settings">${icons.target}<span>Tracking</span></button>
      <button id="camera" class="outline-button">${icons.camera}<span>Enable camera</span></button>
      <button id="export" class="primary-button">${icons.download}<span>Export PNG</span></button>
    </div>
  </header>
  <div class="camera-alert" role="alert" hidden><span></span><button aria-label="Dismiss camera message">×</button></div>
  <main class="workspace">
    <aside class="brush-panel" aria-label="Brush library">
      <div class="panel-heading"><span>Brush library</span><span class="count">01—06</span></div>
      <div class="brush-list"></div>
      <div class="brush-foot">Select with 1–6</div>
    </aside>
    <section class="desk" aria-label="Drawing workspace">
      <div class="desk-toolbar">
        <div class="document-title"><span class="document-index">01</span><input id="title" aria-label="Drawing title" value="Untitled study" maxlength="40"></div>
        <div class="mode-switch" aria-label="Drawing mode">
          <button id="flat" class="active" aria-pressed="true">Paper</button><button id="spatial" aria-pressed="false">${icons.cube} Spatial</button>
        </div>
      </div>
      <div class="stage">
        <div class="artboard" id="artboard">
          <canvas id="paper" aria-label="Drawing canvas" tabindex="0"></canvas>
          <div class="spatial-host" hidden></div>
          <div class="empty-state"><span class="empty-mark">${icons.mark}</span><span>Begin on the paper</span><button id="sample">Open contour study <b>↗</b></button></div>
        </div>
      </div>
      <div class="desk-bottom"><span id="surface-info">Paper / 1600 × 1100</span><span id="hint">Draw with mouse, touch or camera</span></div>
    </section>
    <aside class="properties" aria-label="Drawing properties">
      <section><div class="panel-heading"><span>Stroke</span><span class="count">01</span></div>
        <label class="range-label" for="size">Size <output id="size-out">7 px</output></label>
        <input id="size" type="range" min="2" max="100" value="7">
        <label class="range-label" for="opacity">Opacity <output id="opacity-out">85%</output></label>
        <input id="opacity" type="range" min="5" max="100" value="85">
        <button id="eraser" class="tool-toggle" aria-pressed="false">${icons.erase} Eraser <kbd>E</kbd></button>
      </section>
      <section><div class="panel-heading"><span>Ink color</span><span class="count">02</span></div>
        <div class="swatches" id="colors"></div>
        <label class="custom-color">Custom color <input type="color" id="color" value="#252521" aria-label="Custom ink color"></label>
      </section>
      <section><div class="panel-heading"><span>Paper</span><span class="count">03</span></div>
        <div class="paper-colors">
          <button data-paper="#f8f2e6" aria-label="Warm ivory" title="Warm ivory" class="chosen"></button>
          <button data-paper="#ffffff" aria-label="White paper" title="White paper"></button>
          <button data-paper="#e4dfd1" aria-label="Stone paper" title="Stone paper"></button>
          <button data-paper="#242521" aria-label="Dark paper" title="Dark paper"></button>
        </div>
      </section>
      <section id="spatial-tools" hidden>
        <div class="panel-heading"><span>Drawing plane</span></div>
        <label class="range-label" for="depth">Depth <output id="depth-out">0.0</output></label>
        <input type="range" id="depth" min="-4" max="4" step=".1" value="0">
        <button id="orbit" class="tool-toggle" aria-pressed="false">Orbit view</button>
      </section>
      <section class="history-tools"><div class="panel-heading"><span>History</span><span class="count">04</span></div>
        <div class="history-buttons"><button id="undo" title="Undo (Ctrl/⌘ Z)" aria-label="Undo">${icons.undo}</button><button id="redo" title="Redo (Ctrl/⌘ Shift Z)" aria-label="Redo">${icons.redo}</button><button id="clear">Clear</button></div>
      </section>
    </aside>
  </main>
  <footer class="statusbar"><span><i id="status-dot"></i><span id="status-text">Camera off · Pointer ready</span></span><span id="save-status">Local session</span><button id="shortcuts">Shortcuts <kbd>?</kbd></button></footer>
  <div class="preview" hidden><div class="preview-title">Local camera <button id="hide-preview" aria-label="Hide preview">×</button></div><div class="preview-frame"><video autoplay muted playsinline></video><canvas></canvas></div></div>
  <dialog id="tracking-dialog">
    <div class="dialog-top"><span>Camera / Tracking</span><button class="close" aria-label="Close tracking settings">×</button></div>
    <h2>Hand tracking</h2>
    <p>Pinch thumb and index finger to draw. Release to lift the pen. Your second hand can adjust brush size.</p>
    <label class="range-label" for="sensitivity">Sensitivity <output id="sensitivity-out">45%</output></label>
    <input type="range" id="sensitivity" min="12" max="90" value="45">
    <label class="check-row"><input id="preview-toggle" type="checkbox"> Show local preview and landmarks</label>
    <div class="calibration"><strong>Center calibration</strong><p>With the camera on, hold your index fingertip at the center of the preview and capture its position.</p><button id="calibrate" class="outline-button">Capture center</button><button id="reset-calibration" class="quiet-button">Reset</button><p id="calibration-status" role="status"></p></div>
    <p class="privacy-note">Frames stay in this browser. No video is recorded or uploaded.</p>
  </dialog>
  <dialog id="export-dialog">
    <div class="dialog-top"><span>File / Export</span><button class="close" aria-label="Close export">×</button></div>
    <h2>Export PNG</h2><p>Choose the output size for your drawing.</p>
    <label class="field-label" for="resolution">Width</label>
    <select id="resolution"><option value="1600">1600 px</option><option value="2400" selected>2400 px</option><option value="3200">3200 px</option></select>
    <label class="check-row"><input id="transparent" type="checkbox"> Transparent background</label>
    <button id="save-png" class="primary-button">Download PNG</button>
  </dialog>
  <dialog id="confirm-dialog">
    <div class="dialog-top"><span>Paper / Confirm</span><button class="close" aria-label="Cancel">×</button></div>
    <h2 id="confirm-title">Clear drawing?</h2><p id="confirm-text">This removes the current drawing and its undo history.</p>
    <div class="dialog-actions"><button class="outline-button close">Cancel</button><button id="confirm-action" class="primary-button">Clear drawing</button></div>
  </dialog>
  <dialog id="help-dialog">
    <div class="dialog-top"><span>Studio / Keys</span><button class="close" aria-label="Close shortcuts">×</button></div>
    <h2>Shortcuts</h2>
    <dl class="key-list"><div><dt>1–6</dt><dd>Select brush</dd></div><div><dt>E</dt><dd>Toggle eraser</dd></div><div><dt>⌘/Ctrl Z</dt><dd>Undo</dd></div><div><dt>⌘/Ctrl Shift Z</dt><dd>Redo</dd></div><div><dt>V</dt><dd>Toggle spatial view</dd></div><div><dt>?</dt><dd>Show shortcuts</dd></div></dl>
  </dialog>
</div>`

const canvas = $<HTMLCanvasElement>('#paper')
const artboard = $<HTMLDivElement>('#artboard')
const paper = new Paper(canvas)
const spatialHost = $<HTMLDivElement>('.spatial-host')
const empty = $<HTMLDivElement>('.empty-state')
const size = $<HTMLInputElement>('#size'), opacity = $<HTMLInputElement>('#opacity')
const colorInput = $<HTMLInputElement>('#color')
let brush: Brush = 'graphite', color = palette[0], erasing = false, spatial: SpatialView | null = null
let orbit = false, depth = 0, active: Stroke | null = null, pointer: number | null = null
let nextId = 1000, frame = 0, saveTimer = 0, previewEnabled = false, cameraState: CameraState = 'off'
let confirmation: (() => void) | null = null
const brushList = $<HTMLDivElement>('.brush-list')
brushList.innerHTML = brushes.map((b, i) => `<button class="brush-item ${i === 0 ? 'selected' : ''}" data-brush="${b.id}" aria-pressed="${i === 0}"><span class="brush-name"><span>${b.name}</span><small>0${i + 1}</small></span><canvas aria-hidden="true"></canvas></button>`).join('')
function drawSwatches() {
  document.querySelectorAll<HTMLCanvasElement>('.brush-item canvas').forEach((c, i) => {
    c.width = 300; c.height = 68
    const ctx = c.getContext('2d')!
    const b = brushes[i]
    const points = Array.from({ length: 81 }, (_, n) => {
      const t = n / 80
      const waves = [2.0, 1.1, 1.7, 1.0, 2.4, 1.4]
      return { x: 10 + t * 278, y: 37 + (10 + i * 0.6) * Math.sin(t * Math.PI * waves[i] - 0.7) }
    })
    const swatchColor = b.id === 'neon' ? '#2448cb' : b.id === 'watercolor' ? '#4863bd' : '#393934'
    renderStroke(ctx, { id: i, brush: b.id, color: swatchColor, size: b.id === 'graphite' ? 16 : b.id === 'ink' ? 9 : b.id === 'ribbon' ? 22 : b.id === 'watercolor' ? 30 : 17, opacity: 1, erase: false, z: 0, points })
  })
}
drawSwatches()
function selectBrush(id: Brush) {
  brush = id; erasing = false
  size.value = String(brushes.find(b => b.id === id)!.size)
  document.querySelectorAll<HTMLButtonElement>('.brush-item').forEach(b => {
    const selected = b.dataset.brush === id
    b.classList.toggle('selected', selected); b.setAttribute('aria-pressed', String(selected))
  })
  updateControls()
}
brushList.addEventListener('click', e => {
  const item = (e.target as Element).closest<HTMLButtonElement>('[data-brush]')
  if (item) selectBrush(item.dataset.brush as Brush)
})
$<HTMLDivElement>('#colors').innerHTML = palette.map(c => `<button class="swatch" style="--swatch:${c}" data-color="${c}" aria-label="Ink ${c}" title="${c}"></button>`).join('')
function updateControls() {
  $<HTMLOutputElement>('#size-out').value = size.value + ' px'
  $<HTMLOutputElement>('#opacity-out').value = opacity.value + '%'
  const erase = $<HTMLButtonElement>('#eraser')
  erase.classList.toggle('active', erasing); erase.setAttribute('aria-pressed', String(erasing))
  document.querySelectorAll<HTMLButtonElement>('.swatch').forEach(b => b.classList.toggle('chosen', b.dataset.color === color))
  $<HTMLButtonElement>('#undo').disabled = !paper.history.strokes.length
  $<HTMLButtonElement>('#redo').disabled = !paper.history.redoStack.length
  $<HTMLButtonElement>('#clear').disabled = !paper.hasContent
  empty.hidden = paper.hasContent || !!active || !!spatial
}
function setColor(c: string) { color = c; colorInput.value = c; updateControls() }
$<HTMLDivElement>('#colors').addEventListener('click', e => {
  const b = (e.target as Element).closest<HTMLButtonElement>('[data-color]')
  if (b) setColor(b.dataset.color!)
})
colorInput.addEventListener('input', () => setColor(colorInput.value))
size.addEventListener('input', updateControls); opacity.addEventListener('input', updateControls)
function setPaper(c: string) {
  paper.color = c
  if (c === '#242521' && color === '#252521') setColor('#f5f0e5')
  else if (c !== '#242521' && color === '#f5f0e5') setColor('#252521')
  const tile = document.createElement('canvas'); tile.width = WIDTH; tile.height = HEIGHT
  paintPaper(tile.getContext('2d')!, c)
  artboard.style.backgroundImage = 'url(' + tile.toDataURL('image/png') + ')'
  document.querySelectorAll<HTMLButtonElement>('[data-paper]').forEach(b => {
    const chosen = b.dataset.paper === c; b.classList.toggle('chosen', chosen); b.setAttribute('aria-pressed', String(chosen))
  })
}
document.querySelectorAll<HTMLButtonElement>('[data-paper]').forEach(b => {
  b.style.setProperty('--paper-color', b.dataset.paper!)
  b.addEventListener('click', () => { setPaper(b.dataset.paper!); refreshSpatial(); save() })
})
function save() {
  clearTimeout(saveTimer)
  saveTimer = window.setTimeout(() => {
    try {
      localStorage.setItem('airframe-session-v1', JSON.stringify({ ...paper.snapshot(), title: $<HTMLInputElement>('#title').value }))
      $<HTMLSpanElement>('#save-status').textContent = 'Saved locally'
    } catch { $<HTMLSpanElement>('#save-status').textContent = 'Session storage full' }
  }, 500)
}
$<HTMLInputElement>('#title').addEventListener('input', save)
function refreshSpatial() {
  if (spatial) { spatial.setPaperLayer(paper.flatTexture(), paper.color); spatial.setStrokes(paper.history.strokes.slice()) }
}
function refresh() {
  paper.rebuild(); refreshSpatial(); updateControls(); save()
}
function commit() {
  if (!active) return
  const s = active; active = null; pointer = null
  paper.commit(s); spatial?.setStrokes(paper.history.strokes.slice()); updateControls(); save()
}
function requestPreview() {
  if (frame) return
  frame = requestAnimationFrame(() => {
    frame = 0; paper.preview(active)
    if (spatial && active) spatial.setStrokes([...paper.history.strokes, active])
  })
}
function pointAt(x: number, y: number): Point | null {
  if (spatial) return spatial.pick(x, y)
  const r = canvas.getBoundingClientRect()
  const px = (x - r.left) / r.width, py = (y - r.top) / r.height
  return px >= 0 && px <= 1 && py >= 0 && py <= 1 ? { x: px * WIDTH, y: py * HEIGHT } : null
}
function begin(p: Point) {
  active = { id: nextId++, brush, color, size: Number(size.value), opacity: Number(opacity.value) / 100, erase: erasing && !spatial, z: depth, spatial: !!spatial, points: [] }
  addPoint(active.points, p); empty.hidden = true; requestPreview()
}
function move(p: Point) { if (active && addPoint(active.points, p, 1.5)) requestPreview() }
artboard.addEventListener('pointerdown', e => {
  if ((e.target as Element).closest('button') || orbit || cameraState === 'on' || e.button !== 0 || pointer !== null) return
  const p = pointAt(e.clientX, e.clientY); if (!p) return
  e.preventDefault(); pointer = e.pointerId; artboard.setPointerCapture(e.pointerId); begin(p)
})
artboard.addEventListener('pointermove', e => {
  if (pointer !== e.pointerId || !active) return
  const events = e.getCoalescedEvents?.() ?? [e]
  for (const event of events.length ? events : [e]) {
    const p = pointAt(event.clientX, event.clientY); if (p) move(p)
  }
})
for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) artboard.addEventListener(event, e => {
  if ((e as PointerEvent).pointerId === pointer) commit()
})
function onTracking(sample: TrackingSample | null, landmarks: Landmark[][]) {
  drawLandmarks(landmarks)
  if (sample?.size !== undefined && !active) { size.value = String(Math.round(sample.size)); updateControls() }
  if (cameraState !== 'on') return
  if (document.querySelector('dialog[open]')) { commit(); return }
  $<HTMLSpanElement>('#status-text').textContent = sample ? sample.drawing ? 'Pinch · drawing' : 'Hand detected · pen lifted' : 'Tracking lost · pen lifted'
  if (!sample?.drawing) { commit(); return }
  const r = artboard.getBoundingClientRect()
  const p = pointAt(r.left + sample.x * r.width, r.top + sample.y * r.height)
  if (!p) { commit(); return }
  if (!active) begin(p); else move(p)
}
const camera = new Camera((state, message) => {
  cameraState = state
  const alert = $<HTMLDivElement>('.camera-alert')
  alert.hidden = state !== 'error'
  alert.querySelector('span')!.textContent = state === 'error' ? message : ''
  $<HTMLButtonElement>('#camera').querySelector('span')!.textContent = state === 'on' ? 'Stop camera' : state === 'starting' ? 'Cancel camera' : 'Enable camera'
  $<HTMLButtonElement>('#camera').classList.toggle('camera-on', state === 'on')
  $<HTMLElement>('#status-dot').classList.toggle('on', state === 'on')
  $<HTMLSpanElement>('#status-text').textContent = state === 'error' ? 'Camera off · Pointer ready' : state === 'on' ? 'No hand in view' : state === 'starting' ? 'Starting camera…' : 'Camera off · Pointer ready'
  if (state === 'off' || state === 'error') commit()
  updatePreview()
}, onTracking)
$<HTMLButtonElement>('.camera-alert button').addEventListener('click', () => { $<HTMLDivElement>('.camera-alert').hidden = true })
$<HTMLButtonElement>('#camera').addEventListener('click', () => {
  if (cameraState === 'on' || cameraState === 'starting') camera.stop()
  else { commit(); void camera.start() }
})
function updatePreview() {
  const preview = $<HTMLDivElement>('.preview'), video = $<HTMLVideoElement>('.preview video')
  const show = previewEnabled && cameraState === 'on'
  preview.hidden = !show
  if (show) { video.srcObject = camera.streamValue; void video.play().catch(() => {}) }
  else { video.pause(); video.srcObject = null }
}
function drawLandmarks(hands: Landmark[][]) {
  const c = $<HTMLCanvasElement>('.preview canvas'), ctx = c.getContext('2d')!
  if (!previewEnabled) return
  if (c.width !== 320) { c.width = 320; c.height = 240 }
  ctx.clearRect(0, 0, 320, 240); ctx.fillStyle = '#7ea5ff'
  for (const hand of hands) for (const p of hand) {
    ctx.beginPath(); ctx.arc((1 - p.x) * 320, p.y * 240, 2.5, 0, Math.PI * 2); ctx.fill()
  }
}
$<HTMLInputElement>('#preview-toggle').addEventListener('change', e => { previewEnabled = (e.target as HTMLInputElement).checked; updatePreview() })
$<HTMLButtonElement>('#hide-preview').addEventListener('click', () => { previewEnabled = false; $<HTMLInputElement>('#preview-toggle').checked = false; updatePreview() })
$<HTMLInputElement>('#sensitivity').addEventListener('input', e => {
  camera.sensitivity = Number((e.target as HTMLInputElement).value) / 100
  $<HTMLOutputElement>('#sensitivity-out').value = Math.round(camera.sensitivity * 100) + '%'
})
$<HTMLButtonElement>('#calibrate').addEventListener('click', () => {
  $<HTMLParagraphElement>('#calibration-status').textContent = camera.calibrate() ? 'Center captured.' : 'Enable the camera and show your index finger first.'
})
$<HTMLButtonElement>('#reset-calibration').addEventListener('click', () => { camera.offset = { x: 0, y: 0 }; $<HTMLParagraphElement>('#calibration-status').textContent = 'Calibration reset.' })
function toggleErase() { if (spatial) return; erasing = !erasing; updateControls() }
$<HTMLButtonElement>('#eraser').addEventListener('click', toggleErase)
$<HTMLButtonElement>('#undo').addEventListener('click', () => { commit(); paper.undo(); refreshSpatial(); updateControls(); save() })
$<HTMLButtonElement>('#redo').addEventListener('click', () => { commit(); paper.redo(); refreshSpatial(); updateControls(); save() })
const dialog = (id: string) => $<HTMLDialogElement>(id)
function confirmAction(title: string, message: string, label: string, action: () => void) {
  confirmation = action
  $<HTMLHeadingElement>('#confirm-title').textContent = title
  $<HTMLParagraphElement>('#confirm-text').textContent = message
  $<HTMLButtonElement>('#confirm-action').textContent = label
  dialog('#confirm-dialog').showModal()
}
$<HTMLButtonElement>('#clear').addEventListener('click', () => confirmAction('Clear drawing?', 'This removes the current drawing and its undo history.', 'Clear drawing', () => { paper.clear(); refresh() }))
$<HTMLButtonElement>('#sample').addEventListener('click', () => {
  paper.load(contourStudy()); $<HTMLInputElement>('#title').value = 'Contour study'; setPaper('#f8f2e6'); refresh()
})
$<HTMLButtonElement>('#confirm-action').addEventListener('click', () => { dialog('#confirm-dialog').close(); const action = confirmation; confirmation = null; action?.() })
document.querySelectorAll<HTMLButtonElement>('.close').forEach(b => b.addEventListener('click', () => b.closest('dialog')?.close()))
$<HTMLButtonElement>('#tracking').addEventListener('click', () => dialog('#tracking-dialog').showModal())
$<HTMLButtonElement>('#shortcuts').addEventListener('click', () => dialog('#help-dialog').showModal())
$<HTMLButtonElement>('#export').addEventListener('click', () => dialog('#export-dialog').showModal())
$<HTMLButtonElement>('#save-png').addEventListener('click', async () => {
  const width = Number($<HTMLSelectElement>('#resolution').value)
  const transparent = $<HTMLInputElement>('#transparent').checked
  const name = $<HTMLInputElement>('#title').value.trim().replace(/[^a-z0-9_-]+/gi, '-').toLowerCase() || 'airframe'
  try {
    const out = spatial ? spatial.exportCanvas(width, transparent, paper.color) : paper.exportCanvas(width, transparent)
    await downloadPng(out, name + '.png'); dialog('#export-dialog').close()
    $<HTMLSpanElement>('#save-status').textContent = 'PNG exported'
  } catch { $<HTMLSpanElement>('#save-status').textContent = 'Export failed. Try a smaller size.' }
})
function setMode(useSpatial: boolean) {
  commit()
  if (useSpatial === !!spatial) return
  if (useSpatial) {
    try {
      spatialHost.hidden = false; canvas.hidden = true
      spatial = new SpatialView(spatialHost); spatial.setPaperLayer(paper.flatTexture(), paper.color); spatial.setStrokes(paper.history.strokes.slice())
    } catch {
      spatialHost.hidden = true; canvas.hidden = false
      $<HTMLSpanElement>('#status-text').textContent = 'WebGL unavailable. Paper mode is still available.'; return
    }
    erasing = false
  } else {
    spatial?.dispose(); spatial = null; spatialHost.hidden = true; canvas.hidden = false; orbit = false
  }
  $<HTMLButtonElement>('#flat').classList.toggle('active', !spatial)
  $<HTMLButtonElement>('#spatial').classList.toggle('active', !!spatial)
  $<HTMLButtonElement>('#flat').setAttribute('aria-pressed', String(!spatial))
  $<HTMLButtonElement>('#spatial').setAttribute('aria-pressed', String(!!spatial))
  $<HTMLElement>('#spatial-tools').hidden = !spatial
  $<HTMLButtonElement>('#eraser').disabled = !!spatial
  $<HTMLInputElement>('#preview-toggle').disabled = false
  $<HTMLSpanElement>('#surface-info').textContent = spatial ? 'Spatial / adjustable plane' : 'Paper / 1600 × 1100'
  $<HTMLSpanElement>('#hint').textContent = spatial ? 'Draw on plane · Orbit to view' : 'Draw with mouse, touch or camera'
  updateControls()
}
$<HTMLButtonElement>('#flat').addEventListener('click', () => setMode(false))
$<HTMLButtonElement>('#spatial').addEventListener('click', () => setMode(true))
$<HTMLInputElement>('#depth').addEventListener('input', e => {
  depth = Number((e.target as HTMLInputElement).value)
  $<HTMLOutputElement>('#depth-out').value = depth.toFixed(1); spatial?.setDepth(depth)
})
$<HTMLButtonElement>('#orbit').addEventListener('click', () => {
  orbit = !orbit; spatial?.setOrbit(orbit)
  $<HTMLButtonElement>('#orbit').setAttribute('aria-pressed', String(orbit))
})
artboard.addEventListener('wheel', e => { if (spatial) { e.preventDefault(); spatial.zoom(e.deltaY * 0.001) } }, { passive: false })
document.addEventListener('keydown', e => {
  if (document.querySelector('dialog[open]') || e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
    e.preventDefault(); if (e.shiftKey) paper.redo(); else paper.undo()
    refreshSpatial(); updateControls(); save(); return
  }
  if (e.metaKey || e.ctrlKey || e.altKey) return
  if (/^[1-6]$/.test(e.key)) selectBrush(brushes[Number(e.key) - 1].id)
  else if (e.key.toLowerCase() === 'e') toggleErase()
  else if (e.key.toLowerCase() === 'v') setMode(!spatial)
  else if (e.key === '?') dialog('#help-dialog').showModal()
})
setPaper(paper.color); updateControls()
try {
  const saved = localStorage.getItem('airframe-session-v1')
  if (saved) {
    const data = JSON.parse(saved)
    void paper.restore(data).then(ok => {
      if (ok) { $<HTMLInputElement>('#title').value = data.title || 'Untitled study'; setPaper(paper.color); updateControls() }
    })
  }
} catch { /* An unavailable local store does not block drawing. */ }
window.addEventListener('pagehide', () => { camera.dispose(); spatial?.dispose() }, { once: true })
