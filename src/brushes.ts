export const WIDTH = 1600
export const HEIGHT = 1100
export const brushes = [
  { id: 'graphite', name: 'Graphite', detail: 'Dry pencil', size: 7 },
  { id: 'ink', name: 'Ink', detail: 'Smooth nib', size: 12 },
  { id: 'ribbon', name: 'Ribbon', detail: 'Calligraphic', size: 28 },
  { id: 'neon', name: 'Neon', detail: 'Luminous', size: 22 },
  { id: 'particles', name: 'Particles', detail: 'Scattered', size: 30 },
  { id: 'watercolor', name: 'Watercolor', detail: 'Translucent', size: 60 }
] as const
export type Brush = typeof brushes[number]['id']
export interface Point { x: number; y: number }
export interface Stroke { id: number; brush: Brush; color: string; size: number; opacity: number; erase: boolean; z: number; spatial?: boolean; points: Point[] }

export function addPoint(points: Point[], point: Point, minDistance = 1): boolean {
  const p = { x: Math.max(0, Math.min(WIDTH, point.x)), y: Math.max(0, Math.min(HEIGHT, point.y)) }
  const last = points[points.length - 1]
  if (last && Math.hypot(p.x - last.x, p.y - last.y) < minDistance) return false
  if (points.length >= 5000) return false
  points.push(p)
  return true
}

function noise(n: number): number {
  const x = Math.sin(n * 127.1 + 19.7) * 43758.5453
  return x - Math.floor(x)
}
const tips = new Map<string, HTMLCanvasElement>()
function tip(brush: Brush, color: string): HTMLCanvasElement {
  const key = brush + color
  const cached = tips.get(key)
  if (cached) return cached
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 96
  const c = canvas.getContext('2d')!
  c.fillStyle = color
  if (brush === 'graphite' || brush === 'particles') {
    const n = brush === 'graphite' ? 650 : 95
    for (let i = 0; i < n; i++) {
      const a = noise(i * 5 + 1) * Math.PI * 2
      const r = Math.sqrt(noise(i * 5 + 2)) * 43
      c.globalAlpha = (brush === 'graphite' ? 0.35 : 0.65) * (1 - r / 60) * (0.35 + noise(i * 5 + 3))
      const s = brush === 'graphite' ? 1 + noise(i * 5 + 4) * 2.2 : 1.4 + noise(i * 5 + 4) * 4
      c.fillRect(48 + Math.cos(a) * r, 48 + Math.sin(a) * r, s, s * 0.75)
    }
  } else if (brush === 'watercolor') {
    // An irregular pigment edge and fine granulation give each dab a wet boundary.
    const rgb = /^#([0-9a-f]{6})$/i.exec(color)?.[1] ?? '252521'
    const channels = [0, 2, 4].map(i => parseInt(rgb.slice(i, i + 2), 16))
    const image = c.createImageData(96, 96)
    for (let y = 0; y < 96; y++) for (let x = 0; x < 96; x++) {
      const dx = x - 48, dy = y - 48, angle = Math.atan2(dy, dx)
      const edge = 40 + 3 * Math.sin(angle * 7) + 2 * Math.sin(angle * 13 + 1)
      const d = Math.hypot(dx, dy), n = noise(x + y * 97)
      if (d >= edge) continue
      const pooling = Math.exp(-Math.pow((d - edge + 2.5) / 3, 2))
      const alpha = (0.025 + n * 0.045 + pooling * 0.065) * Math.min(1, (edge - d) / 2)
      const i = (y * 96 + x) * 4
      image.data[i] = channels[0]; image.data[i + 1] = channels[1]; image.data[i + 2] = channels[2]
      image.data[i + 3] = Math.round(alpha * 255)
    }
    c.putImageData(image, 0, 0)
  } else {
    const g = c.createRadialGradient(48, 48, 0, 48, 48, 46)
    g.addColorStop(0, color); g.addColorStop(0.18, '#ffffff'); g.addColorStop(0.32, color); g.addColorStop(1, 'transparent')
    c.fillStyle = g; c.fillRect(0, 0, 96, 96)
  }
  if (tips.size > 80) tips.clear()
  tips.set(key, canvas)
  return canvas
}

function smoothPoints(points: Point[]): Point[] {
  if (points.length < 3) return points
  const out: Point[] = [points[0]]
  for (let i = 1; i < points.length - 1; i++) {
    const a = points[i - 1], b = points[i], d = points[i + 1]
    out.push({ x: (a.x + 2 * b.x + d.x) / 4, y: (a.y + 2 * b.y + d.y) / 4 })
  }
  out.push(points[points.length - 1])
  return out
}

// Resampling by distance makes texture independent of pointer event frequency.
export function renderStroke(ctx: CanvasRenderingContext2D, stroke: Stroke) {
  const points = smoothPoints(stroke.points)
  if (!points.length) return
  ctx.save()
  ctx.globalAlpha = stroke.opacity
  ctx.globalCompositeOperation = stroke.erase ? 'destination-out' : 'source-over'
  const size = Math.max(1, stroke.size)
  if (!stroke.erase && stroke.brush === 'neon') {
    const path = new Path2D()
    path.moveTo(points[0].x, points[0].y)
    for (const p of points.slice(1)) path.lineTo(p.x, p.y)
    if (points.length === 1) path.lineTo(points[0].x + 0.1, points[0].y)
    ctx.lineCap = 'round'; ctx.lineJoin = 'round'
    ctx.strokeStyle = stroke.color; ctx.shadowColor = stroke.color
    ctx.shadowBlur = size * 1.7; ctx.lineWidth = size * 0.7
    ctx.stroke(path)
    ctx.shadowBlur = size * 0.45; ctx.lineWidth = size * 0.45; ctx.stroke(path)
    ctx.shadowBlur = 0; ctx.strokeStyle = '#fff8e8'; ctx.lineWidth = Math.max(1, size * 0.12); ctx.stroke(path)
  } else if (stroke.erase || stroke.brush === 'ink') {
    ctx.strokeStyle = stroke.color; ctx.fillStyle = stroke.color
    ctx.lineWidth = size; ctx.lineCap = 'round'; ctx.lineJoin = 'round'
    ctx.beginPath(); ctx.moveTo(points[0].x, points[0].y)
    for (const p of points.slice(1)) ctx.lineTo(p.x, p.y)
    if (points.length === 1) { ctx.arc(points[0].x, points[0].y, size / 2, 0, Math.PI * 2); ctx.fill() }
    else ctx.stroke()
  } else {
    const stamp = stroke.brush === 'ribbon' ? null : tip(stroke.brush, stroke.color)
    const step = Math.max(0.8, size * (stroke.brush === 'watercolor' ? 0.24 : stroke.brush === 'ribbon' ? 0.10 : 0.22))
    let index = 0
    const mark = (x: number, y: number) => {
      if (stroke.brush === 'ribbon') {
        ctx.save(); ctx.translate(x, y); ctx.rotate(-0.55)
        ctx.fillStyle = stroke.color
        ctx.beginPath(); ctx.ellipse(0, 0, size * (0.42 + 0.08 * Math.sin(index * 0.07)), Math.max(1, size * 0.065), 0, 0, Math.PI * 2); ctx.fill(); ctx.restore()
      } else if (stamp) {
        const scale = stroke.brush === 'neon' ? 2.6 : stroke.brush === 'particles' ? 1.8 : 1.25
        const r = size * scale / 2
        const offset = stroke.brush === 'particles' ? (noise(index + stroke.id) - 0.5) * size * 0.7 : 0
        ctx.drawImage(stamp, x - r + offset, y - r, r * 2, r * 2)
      }
      index++
    }
    mark(points[0].x, points[0].y)
    let remainder = 0
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1], b = points[i], dx = b.x - a.x, dy = b.y - a.y
      const length = Math.hypot(dx, dy)
      if (!length) continue
      let distance = step - remainder
      for (; distance <= length; distance += step) mark(a.x + dx * distance / length, a.y + dy * distance / length)
      remainder = length - (distance - step)
    }
  }
  ctx.restore()
}
