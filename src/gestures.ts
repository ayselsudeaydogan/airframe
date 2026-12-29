export interface Landmark { x: number; y: number; z: number }
export interface TrackingSample { x: number; y: number; drawing: boolean; size?: number }
const dist = (a: Landmark, b: Landmark) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)

export function pinchRatio(p: Landmark[]): number {
  if (p.length !== 21) return Infinity
  return dist(p[4], p[8]) / Math.max(0.015, dist(p[5], p[17]))
}
export function mirroredIndex(p: Landmark[], offset = { x: 0, y: 0 }) {
  return { x: 1 - p[8].x + offset.x, y: p[8].y + offset.y }
}
export class PinchTracker {
  private drawing = false
  private consecutive = 0
  private point: { x: number; y: number } | null = null
  private identity = ''
  reset() { this.drawing = false; this.consecutive = 0; this.point = null; this.identity = '' }
  update(p: Landmark[] | null, confidence: number, sensitivity: number, identity: string, offset = { x: 0, y: 0 }): TrackingSample | null {
    if (!p || p.length !== 21 || confidence < 0.55) { this.reset(); return null }
    if (this.identity && this.identity !== identity) this.reset()
    this.identity = identity
    const ratio = pinchRatio(p)
    if (this.drawing && ratio > 0.48) { this.drawing = false; this.consecutive = 0 }
    if (!this.drawing) {
      this.consecutive = ratio < 0.32 ? this.consecutive + 1 : 0
      if (this.consecutive >= 2) this.drawing = true
    }
    const raw = mirroredIndex(p, offset)
    const alpha = Math.max(0.12, Math.min(0.9, sensitivity))
    this.point = this.point ? { x: this.point.x + (raw.x - this.point.x) * alpha, y: this.point.y + (raw.y - this.point.y) * alpha } : raw
    if (this.point.x < 0 || this.point.x > 1 || this.point.y < 0 || this.point.y > 1) {
      this.drawing = false; this.consecutive = 0
    }
    return { ...this.point, drawing: this.drawing }
  }
}
