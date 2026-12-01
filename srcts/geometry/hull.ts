// The convex hull of points on the canvas, the hull grown by a distance with
// round corners, and the boxes that cover a convex polygon band by band.
// Making room keeps nodes out of boxes alone, so it keeps them out of a
// convex polygon through the boxes that cover it.

import type { Point } from "../state/index.ts";
import type { Box } from "./box.ts";

// The corners of the convex hull of the points, in order around it: the
// smallest convex polygon that holds them all. A point on one of its edges
// is no corner.
export function convexHull(points: readonly Point[]): Point[] {
  const sorted = [...points].sort((a, b) => a.x - b.x || a.y - b.y);
  // Whether going from a through b to c turns one way rather than the other
  // or not at all.
  const turns = (a: Point, b: Point, c: Point) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x) > 0;
  const half = (from: readonly Point[]): Point[] => {
    const chain: Point[] = [];
    for (const point of from) {
      for (;;) {
        const [a, b] = [chain.at(-2), chain.at(-1)];
        if (a === undefined || b === undefined || turns(a, b, point)) break;
        chain.pop();
      }
      chain.push(point);
    }
    return chain.slice(0, -1);
  };
  if (sorted.length < 3) return sorted;
  return [...half(sorted), ...half([...sorted].reverse())];
}

// The corners of the convex hull of the points grown by `by` on every side:
// the polygon that the points' circles of radius `by` span, each circle
// drawn with `steps` corners to a quarter turn. So its edges keep `by` from
// the hull's edges, and its corners round about the hull's.
export function grownHull(points: readonly Point[], by: number, steps: number): Point[] {
  const around = 4 * steps;
  const circles = points.flatMap((point) =>
    Array.from({ length: around }, (_, i) => {
      const angle = (2 * Math.PI * i) / around;
      return { x: point.x + by * Math.cos(angle), y: point.y + by * Math.sin(angle) };
    }),
  );
  return convexHull(circles);
}

// The boxes that cover the convex polygon: one for each band of `band` px
// down the canvas that the polygon reaches into, as tall as the polygon
// reaches within the band and as wide as it is there. The bands start at
// multiples of `band`, so a polygon that holds another gives each band a box
// that holds the other's.
export function slices(polygon: readonly Point[], band: number): Box[] {
  const ys = polygon.map((point) => point.y);
  const [top, bottom] = [Math.min(...ys), Math.max(...ys)];
  if (!Number.isFinite(top) || !Number.isFinite(bottom)) return [];
  const boxes: Box[] = [];
  for (let k = Math.floor(top / band); k * band < bottom; k++) {
    const [y0, y1] = [Math.max(k * band, top), Math.min((k + 1) * band, bottom)];
    if (y1 <= y0) continue;
    const xs = [...spanAt(polygon, y0), ...spanAt(polygon, y1), ...polygon.filter((p) => p.y > y0 && p.y < y1).map((p) => p.x)];
    const [left, right] = [Math.min(...xs), Math.max(...xs)];
    boxes.push({ x: (left + right) / 2, y: (y0 + y1) / 2, w: right - left, h: y1 - y0 });
  }
  return boxes;
}

// Where the line across the canvas at height y crosses the convex polygon's
// edges, or meets an edge that runs along it.
function spanAt(polygon: readonly Point[], y: number): number[] {
  const xs: number[] = [];
  for (const [i, a] of polygon.entries()) {
    const b = polygon[(i + 1) % polygon.length] ?? a;
    if (y < Math.min(a.y, b.y) || y > Math.max(a.y, b.y)) continue;
    if (a.y === b.y) xs.push(a.x, b.x);
    else xs.push(a.x + ((y - a.y) * (b.x - a.x)) / (b.y - a.y));
  }
  return xs;
}
