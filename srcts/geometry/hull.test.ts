// The convex hull of points, the hull grown with round corners, and the
// boxes that cover a convex polygon band by band.

import { describe, expect, test } from "vitest";
import type { Point } from "../state/index.ts";
import { convexHull, grownHull, slices } from "./hull.ts";

const at = (x: number, y: number): Point => ({ x, y });

// Whether the point lies in the convex polygon or on its edges.
function inConvex(polygon: readonly Point[], point: Point): boolean {
  const signs = polygon.map((a, i) => {
    const b = polygon[(i + 1) % polygon.length] ?? a;
    return Math.sign((b.x - a.x) * (point.y - a.y) - (b.y - a.y) * (point.x - a.x));
  });
  return signs.every((s) => s >= 0) || signs.every((s) => s <= 0);
}

describe("the convex hull of points", () => {
  test("is the corners that hold the rest, in order around them", () => {
    // A square's corners, a point inside it and a point on its top edge.
    const hull = convexHull([at(0, 0), at(10, 0), at(10, 10), at(0, 10), at(5, 5), at(5, 0)]);
    expect(hull).toHaveLength(4);
    expect(new Set(hull.map((p) => `${String(p.x)},${String(p.y)}`))).toEqual(new Set(["0,0", "10,0", "10,10", "0,10"]));
    // Each corner neighbours the two that share an edge with it.
    const index = (x: number, y: number) => hull.findIndex((p) => p.x === x && p.y === y);
    expect(Math.abs(index(0, 0) - index(10, 10))).toBe(2);
  });

  test("covers the inside of an L of boxes, which the boxes leave empty", () => {
    // Two boxes, one above the other at the left, and one to the right of
    // the lower one: the hull spans the corner above the right one.
    const corners = [at(0, 0), at(10, 0), at(0, 30), at(10, 30), at(20, 20), at(30, 20), at(20, 30), at(30, 30)];
    const hull = convexHull(corners);
    expect(inConvex(hull, at(20, 12))).toBe(true);
    expect(inConvex(hull, at(28, 5))).toBe(false);
  });

  test("is the points themselves for fewer than three", () => {
    expect(convexHull([])).toEqual([]);
    expect(convexHull([at(1, 2)])).toEqual([at(1, 2)]);
  });
});

describe("a hull grown with round corners", () => {
  test("keeps the distance from the hull's edges, and rounds its corners", () => {
    // A box from (0, 0) to (40, 20), grown by 10.
    const grown = grownHull([at(0, 0), at(40, 0), at(40, 20), at(0, 20)], 10, 4);
    const xs = grown.map((p) => p.x);
    const ys = grown.map((p) => p.y);
    expect([Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]).toEqual([-10, 50, -10, 30]);
    // Beside the edges, 9 px out, and within the rounded corner, 7 px out
    // along both axes, which lies 9.9 px from the corner.
    for (const point of [at(20, -9), at(49, 10), at(-6, -6)]) expect(inConvex(grown, point), JSON.stringify(point)).toBe(true);
    // In the square corner that the rounding leaves out, 8 px out along both
    // axes, 11.3 px from the corner.
    expect(inConvex(grown, at(-8, -8))).toBe(false);
  });
});

describe("the boxes that cover a convex polygon", () => {
  test("cover it band by band, each as wide as the polygon within its band", () => {
    // A triangle with its apex at the top, 30 px tall and 60 px wide at the
    // bottom, in bands of 10 px.
    const triangle = [at(30, 0), at(60, 30), at(0, 30)];
    expect(slices(triangle, 10)).toEqual([
      { x: 30, y: 5, w: 20, h: 10 },
      { x: 30, y: 15, w: 40, h: 10 },
      { x: 30, y: 25, w: 60, h: 10 },
    ]);
  });

  test("start the bands at multiples of their height, and keep within the polygon's height", () => {
    // A box from y 5 to 23, which reaches into three bands of 10 px.
    const box = [at(0, 5), at(10, 5), at(10, 23), at(0, 23)];
    expect(slices(box, 10).map((b) => [b.y - b.h / 2, b.y + b.h / 2])).toEqual([
      [5, 10],
      [10, 20],
      [20, 23],
    ]);
  });

  test("of a polygon that holds another, each hold that other's box of the same band", () => {
    const inner = grownHull([at(0, 0), at(30, 10)], 12, 4);
    const outer = grownHull([at(0, 0), at(30, 10), at(40, 40)], 20, 4);
    const outerBoxes = slices(outer, 10);
    for (const box of slices(inner, 10)) {
      const holder = outerBoxes.find((o) => Math.floor(o.y / 10) === Math.floor(box.y / 10));
      if (holder === undefined) throw new Error("No band");
      expect(box.x - box.w / 2).toBeGreaterThanOrEqual(holder.x - holder.w / 2);
      expect(box.x + box.w / 2).toBeLessThanOrEqual(holder.x + holder.w / 2);
      expect(box.y - box.h / 2).toBeGreaterThanOrEqual(holder.y - holder.h / 2);
      expect(box.y + box.h / 2).toBeLessThanOrEqual(holder.y + holder.h / 2);
    }
  });
});
