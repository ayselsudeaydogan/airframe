import { WIDTH, HEIGHT, renderStroke, type Stroke } from './brushes'
import { StrokeHistory } from './history'

let grain: HTMLCanvasElement | null = null
export function paintPaper(ctx: CanvasRenderingContext2D, color: string) {
  ctx.fillStyle = color; ctx.fillRect(0, 0, WIDTH, HEIGHT)
  if (!grain) {
    grain = document.createElement('canvas'); grain.width = grain.height = 180
    const g = grain.getContext('2d')!
    const image = g.createImageData(180, 180)
    let seed = 42
    for (let i = 0; i < image.data.length; i += 4) {
      seed = (seed * 1664525 + 1013904223) >>> 0
      const dark = (seed & 255) < 125
      image.data[i] = image.data[i + 1] = image.data[i + 2] = dark ? 40 : 255
      image.data[i + 3] = (seed >>> 24) % 13
    }
    g.putImageData(image, 0, 0)
  }
  const pattern = ctx.createPattern(grain, 'repeat')
  if (pattern) { ctx.fillStyle = pattern; ctx.fillRect(0, 0, WIDTH, HEIGHT) }
}

function buffer() {
  const c = document.createElement('canvas')
  const scale = Math.min(1.5, Math.max(1, devicePixelRatio || 1))
  c.width = Math.round(WIDTH * scale); c.height = Math.round(HEIGHT * scale)
  return c
}
function logical(ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement) {
  ctx.setTransform(canvas.width / WIDTH, 0, 0, canvas.height / HEIGHT, 0, 0)
}
export class Paper {
  private base = buffer()
  private committed = buffer()
  private visible: CanvasRenderingContext2D
  private baseUsed = false
  readonly history = new StrokeHistory(80, s => {
    const ctx = this.base.getContext('2d')!
    logical(ctx, this.base); renderStroke(ctx, s); this.baseUsed = true
  })
  color = '#f8f2e6'
  constructor(private canvas: HTMLCanvasElement) {
    canvas.width = this.committed.width; canvas.height = this.committed.height
    this.visible = canvas.getContext('2d')!
    this.rebuild()
  }
  get hasContent() { return this.baseUsed || this.history.strokes.length > 0 }
  rebuild() {
    const ctx = this.committed.getContext('2d')!
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, this.committed.width, this.committed.height)
    ctx.drawImage(this.base, 0, 0); logical(ctx, this.committed)
    for (const s of this.history.strokes) renderStroke(ctx, s)
    this.preview(null)
  }
  preview(stroke: Stroke | null) {
    const ctx = this.visible
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height)
    ctx.drawImage(this.committed, 0, 0)
    if (stroke) { logical(ctx, this.canvas); renderStroke(ctx, stroke) }
  }
  commit(stroke: Stroke) {
    this.history.commit(stroke)
    const ctx = this.committed.getContext('2d')!
    logical(ctx, this.committed); renderStroke(ctx, stroke)
    this.preview(null)
  }
  undo() { if (this.history.undo()) this.rebuild() }
  redo() { if (this.history.redo()) this.rebuild() }
  clear() {
    this.history.clear(); this.baseUsed = false
    this.base.getContext('2d')!.clearRect(0, 0, this.base.width, this.base.height)
    this.rebuild()
  }
  load(strokes: Stroke[], color = this.color) {
    this.clear(); this.color = color
    for (const s of strokes) this.history.commit(s)
    this.rebuild()
  }
  flatTexture() {
    const c = document.createElement('canvas')
    c.width = WIDTH; c.height = HEIGHT
    const ctx = c.getContext('2d')!
    ctx.drawImage(this.base, 0, 0, WIDTH, HEIGHT)
    for (const s of this.history.strokes) if (!s.spatial) renderStroke(ctx, s)
    return c
  }
  exportCanvas(width: number, transparent: boolean) {
    const c = document.createElement('canvas')
    c.width = width; c.height = Math.round(width * HEIGHT / WIDTH)
    const ctx = c.getContext('2d')!
    logical(ctx, c)
    if (!transparent) paintPaper(ctx, this.color)
    const layer = document.createElement('canvas')
    layer.width = c.width; layer.height = c.height
    const ink = layer.getContext('2d')!
    logical(ink, layer)
    ink.drawImage(this.base, 0, 0, WIDTH, HEIGHT)
    for (const s of this.history.strokes) renderStroke(ink, s)
    ctx.drawImage(layer, 0, 0, WIDTH, HEIGHT)
    return c
  }
  snapshot() {
    return { version: 1, color: this.color, strokes: this.history.strokes,
      base: this.baseUsed ? this.base.toDataURL('image/png') : null }
  }
  async restore(data: { version: number; color: string; strokes: Stroke[]; base: string | null }) {
    if (data.version !== 1 || !Array.isArray(data.strokes) || data.strokes.length > 80 || !/^#[0-9a-f]{6}$/i.test(data.color)) return false
    this.load(data.strokes, data.color)
    if (data.base?.startsWith('data:image/png;base64,')) {
      const image = new Image()
      image.src = data.base
      try { await image.decode(); this.base.getContext('2d')!.drawImage(image, 0, 0, this.base.width, this.base.height); this.baseUsed = true } catch { /* keep vector history */ }
      this.rebuild()
    }
    return true
  }
}
export function downloadPng(canvas: HTMLCanvasElement, name: string) {
  return new Promise<void>((resolve, reject) => canvas.toBlob(blob => {
    if (!blob) { reject(new Error('PNG encoding failed')); return }
    const url = URL.createObjectURL(blob), a = document.createElement('a')
    a.href = url; a.download = name; a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000); resolve()
  }, 'image/png'))
}
