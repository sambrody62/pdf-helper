export interface Point { x: number; y: number }
export interface Curve { cx: number; cy: number; x: number; y: number }

/**
 * Turn the points of one pen stroke into smooth quadratic curves: each curve
 * ends at the midpoint between two points and bends toward the real point.
 */
export function smoothStroke(points: Point[]): { start: Point | null; curves: Curve[] } {
  if (points.length === 0) return { start: null, curves: [] }
  const [first] = points
  if (points.length === 1) return { start: first, curves: [{ cx: first.x, cy: first.y, x: first.x + 0.01, y: first.y }] }
  const curves: Curve[] = []
  for (let i = 0; i < points.length - 1; i++) {
    const p = points[i], q = points[i + 1]
    curves.push({ cx: p.x, cy: p.y, x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 })
  }
  const last = points[points.length - 1]
  curves.push({ cx: last.x, cy: last.y, x: last.x, y: last.y })
  return { start: first, curves }
}
