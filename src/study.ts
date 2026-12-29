import type { Stroke, Point } from './brushes'

// An editable, procedurally drawn contour study supplied with the studio.
export function contourStudy(): Stroke[] {
  const strokes: Stroke[] = []
  let id = 1
  const curve = (fn: (t: number) => Point, brush: Stroke['brush'], color: string, size: number, opacity: number) => {
    const points = Array.from({ length: 161 }, (_, i) => fn(i / 160))
    strokes.push({ id: id++, brush, color, size, opacity, erase: false, z: 0, points })
  }
  // Translucent washes behind the graphite contour.
  for (let j = 0; j < 5; j++) {
    const k = j / 4
    curve(t => ({ x: 260 + 1080 * t, y: 630 - 210 * t + 120 * Math.sin(t * Math.PI * 2 + k * 0.5) }),
      'watercolor', '#254acb', 35 + j * 8, 0.14)
  }
  // Nested contours form a folded, asymmetric shell.
  for (let j = 0; j < 58; j++) {
    const v = j / 57
    curve(t => {
      const envelope = Math.pow(Math.sin(Math.PI * t), 0.72)
      const x = 190 + 1210 * t + 75 * Math.sin(Math.PI * t) * Math.sin(v * Math.PI * 1.4)
      const y = 690 - 300 * t + 95 * Math.sin(t * Math.PI * 2 - 0.5)
        + (v - 0.5) * 470 * envelope + 50 * Math.sin(v * Math.PI * 2 + t * 4) * envelope
      return { x, y }
    }, 'graphite', j % 4 === 0 ? '#343632' : '#57564d', 5 + (j % 3), 0.78)
  }
  for (let j = 0; j < 18; j++) {
    const v = j / 17
    curve(t => ({
      x: 355 + 820 * t + v * 55 * Math.sin(Math.PI * t),
      y: 705 - 280 * t + 55 * Math.sin(t * Math.PI * 2) + (v - 0.5) * 125 * Math.sin(Math.PI * t)
    }), 'graphite', '#343632', 4, 0.55)
  }
  curve(t => ({ x: 160 + 1270 * t, y: 755 - 440 * t + 110 * Math.sin(t * Math.PI * 2 + 0.2) }),
    'ribbon', '#2448cb', 32, 0.9)
  curve(t => ({ x: 240 + 1010 * t, y: 800 - 370 * t + 105 * Math.sin(t * Math.PI * 2 + 0.2) }),
    'ink', '#2448cb', 4, 0.9)
  return strokes
}
