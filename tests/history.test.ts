import { describe, expect, it } from 'vitest'
import { StrokeHistory } from '../src/history'
import { addPoint, WIDTH, HEIGHT, type Stroke } from '../src/brushes'
const stroke = (id: number): Stroke => ({ id, brush: 'ink', color: '#252521', size: 8, opacity: 1, erase: false, z: 0, points: [{ x: 1, y: 1 }] })
describe('drawing history', () => {
  it('bounds history, flattens old strokes and clears redo on a new branch', () => {
    const flat: number[] = []
    const h = new StrokeHistory(2, s => flat.push(s.id))
    h.commit(stroke(1)); h.commit(stroke(2)); h.commit(stroke(3))
    expect(flat).toEqual([1]); expect(h.strokes.map(s => s.id)).toEqual([2, 3])
    expect(h.undo()).toBe(true); expect(h.redo()).toBe(true)
    h.undo(); h.commit(stroke(4)); expect(h.redo()).toBe(false)
    h.clear(); expect(h.strokes).toHaveLength(0)
  })
  it('clamps points and ignores tiny movements', () => {
    const p: { x: number; y: number }[] = []
    expect(addPoint(p, { x: -2, y: HEIGHT + 4 })).toBe(true)
    expect(p[0]).toEqual({ x: 0, y: HEIGHT })
    expect(addPoint(p, { x: 0.1, y: HEIGHT })).toBe(false)
    expect(addPoint(p, { x: WIDTH + 2, y: -5 })).toBe(true)
    expect(p[1]).toEqual({ x: WIDTH, y: 0 })
  })
})
