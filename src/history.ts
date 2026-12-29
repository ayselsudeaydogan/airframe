import type { Stroke } from './brushes'
export class StrokeHistory {
  strokes: Stroke[] = []
  redoStack: Stroke[] = []
  constructor(private limit = 80, private flatten: (stroke: Stroke) => void = () => {}) {}
  commit(stroke: Stroke) {
    if (!stroke.points.length) return
    this.strokes.push(stroke)
    this.redoStack = []
    if (this.strokes.length > this.limit) this.flatten(this.strokes.shift()!)
  }
  undo() { const s = this.strokes.pop(); if (s) this.redoStack.push(s); return !!s }
  redo() { const s = this.redoStack.pop(); if (s) this.strokes.push(s); return !!s }
  clear() { this.strokes = []; this.redoStack = [] }
}
