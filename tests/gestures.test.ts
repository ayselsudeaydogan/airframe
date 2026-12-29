import { describe, expect, it } from 'vitest'
import { PinchTracker, mirroredIndex, pinchRatio, type Landmark } from '../src/gestures'
import { cameraError } from '../src/camera'

function hand(pinch: number): Landmark[] {
  const p = Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.5, z: 0 }))
  p[5] = { x: 0.3, y: 0.5, z: 0 }; p[17] = { x: 0.7, y: 0.5, z: 0 }
  p[8] = { x: 0.4, y: 0.2, z: 0 }; p[4] = { x: 0.4 + pinch * 0.4, y: 0.2, z: 0 }
  return p
}
describe('pinch tracking', () => {
  it('normalizes by palm width and mirrors the index tip', () => {
    expect(pinchRatio(hand(0.25))).toBeCloseTo(0.25)
    expect(mirroredIndex(hand(0.25), { x: 0.1, y: -0.1 })).toEqual({ x: 0.7, y: 0.1 })
    expect(pinchRatio([])).toBe(Infinity)
  })
  it('requires two frames, uses hysteresis and lifts immediately on loss', () => {
    const t = new PinchTracker()
    expect(t.update(hand(0.2), 0.9, 0.5, 'right')?.drawing).toBe(false)
    expect(t.update(hand(0.2), 0.9, 0.5, 'right')?.drawing).toBe(true)
    expect(t.update(hand(0.4), 0.9, 0.5, 'right')?.drawing).toBe(true)
    expect(t.update(null, 0, 0.5, 'right')).toBeNull()
    expect(t.update(hand(0.2), 0.9, 0.5, 'right')?.drawing).toBe(false)
  })
  it('smooths motion and lifts on low confidence or identity changes', () => {
    const t = new PinchTracker()
    t.update(hand(0.2), 0.9, 0.25, 'right')
    t.update(hand(0.2), 0.9, 0.25, 'right')
    const moved = hand(0.2); moved[8].x += 0.2; moved[4].x += 0.2
    const sample = t.update(moved, 0.9, 0.25, 'right')!
    expect(sample.x).toBeCloseTo(0.55)
    expect(t.update(moved, 0.2, 0.25, 'right')).toBeNull()
    expect(t.update(hand(0.2), 0.9, 0.25, 'left')?.drawing).toBe(false)
  })
  it('explains camera failures', () => {
    expect(cameraError(new DOMException('', 'NotAllowedError'))).toContain('denied')
    expect(cameraError(new DOMException('', 'NotFoundError'))).toContain('No camera')
    expect(cameraError(new Error())).toContain('could not start')
  })
})
