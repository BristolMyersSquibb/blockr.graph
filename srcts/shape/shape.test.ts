// The shape that the DAG draws an expanded stack as, which Bubble Sets draw,
// on boards built for each case. A block whose name is one letter has a node
// 32 px across and 52 px tall, so the padding of 20 px around it reaches
// 36 px from its middle across and 46 px up and down.

import { describe, expect, test } from "vitest";
import { canvasOf, NO_CHANGES } from "../geometry/index.ts";
import { defaultState } from "../state/index.ts";
import type { Point } from "../state/index.ts";
import type { Changes } from "../geometry/index.ts";
import { boardOf, stateOf } from "../testing/index.ts";
import type { BoardSpec } from "../testing/index.ts";
import { shapePath, stackShape } from "./index.ts";
import type { Shape } from "./index.ts";

function shapeOf(spec: BoardSpec, moving: Changes = NO_CHANGES): Shape {
  const board = boardOf(spec);
  const shape = stackShape(canvasOf(board, stateOf(board)), "s", moving);
  if (shape === undefined) throw new Error("No shape");
  return shape;
}

const at = (x: number, y: number) => ({ x, y });

// Whether the point lies inside the shape.
function withinShape(shape: Shape, point: Point): boolean {
  let inside = false;
  const { points } = shape;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [a, b] = [points[i], points[j]];
    if (a === undefined || b === undefined || a.y > point.y === b.y > point.y) continue;
    if (point.x < ((b.x - a.x) * (point.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

// The stack s holds p and q, 300 px apart, and block x, which s does not hold,
// lies between them.
const between: BoardSpec = {
  blocks: { p: "P", q: "Q", x: "X" },
  stacks: { s: ["p", "q"] },
  state: { positions: { p: at(0, 0), q: at(300, 0), x: at(150, 0) } },
};

describe("a stack's shape", () => {
  test("holds a block with the padding around it, with round corners, and its head above it", () => {
    // The padding around block a reaches 36 px left and right of its middle,
    // and 46 px above and below it. The head of s sits on the padding's top
    // edge, from 10 px within the padding, 37 px wide and 20 px tall, so its
    // middle lies 56 px above a's. The shape holds it with 10 px around it.
    const shape = shapeOf({ blocks: { a: "A" }, stacks: { s: ["a"] }, state: { positions: { a: at(0, 0) } } });
    for (const point of [at(0, 0), at(31, 0), at(-31, 0), at(0, 41), at(0, -41), at(26, 36), at(-20, -46), at(-20, -56), at(0, -56), at(0, -70)]) {
      expect(withinShape(shape, point), JSON.stringify(point)).toBe(true);
    }
    // Beyond the padding, in the corner of the box around the padding, above
    // the head, and beside it.
    for (const point of [at(41, 0), at(0, 51), at(34, 44), at(0, -81), at(45, -61)]) {
      expect(withinShape(shape, point), JSON.stringify(point)).toBe(false);
    }
  });

  test("leaves out a block that the stack does not hold, between two of its blocks, and holds both of them", () => {
    const shape = shapeOf(between);
    expect(withinShape(shape, at(150, 0))).toBe(false);
    expect(withinShape(shape, at(0, 0))).toBe(true);
    expect(withinShape(shape, at(300, 0))).toBe(true);
  });

  test("does not keep clear of a block that a drag moves", () => {
    const shape = shapeOf(between, { positions: { x: at(150, 0) }, points: {} });
    expect(withinShape(shape, at(150, 0))).toBe(true);
  });

  test("reaches a block apart from the others through a narrow strip, which leaves out what lies beside it", () => {
    // The example `stacks`, once Rbind joins Joins: Rbind lies far from the
    // other blocks of Joins, beyond Head.
    const shape = shapeOf({
      blocks: { iris: "Dataset", head: "Head", bound: "Rbind", bod: "Dataset", cw: "Dataset", joined: "Merge" },
      stacks: { s: ["bod", "cw", "joined", "bound"] },
      state: { positions: { iris: at(0, 0), head: at(0, 150), bound: at(0, 300), bod: at(300, 0), cw: at(450, 0), joined: at(375, 150) } },
    });
    for (const block of [at(300, 0), at(450, 0), at(375, 150), at(0, 300)]) expect(withinShape(shape, block)).toBe(true);
    for (const block of [at(0, 0), at(0, 150)]) expect(withinShape(shape, block)).toBe(false);
    // Halfway from Rbind to Merge, and 40 px off that line on either side.
    expect(withinShape(shape, at(187.5, 225))).toBe(true);
    expect(withinShape(shape, at(187.5, 185))).toBe(false);
    expect(withinShape(shape, at(187.5, 265))).toBe(false);
  });

  test("is the one that the DAG computed last for the same canvas", () => {
    expect(shapeOf(between)).toBe(shapeOf(between));
  });

  test("is none for a collapsed stack, nor for a stack that holds no block", () => {
    const board = boardOf({
      blocks: { a: "A" },
      stacks: { s: ["a"], t: [] },
      state: { positions: { a: at(0, 0) }, stacks: { s: { collapsed: 1, moved: { positions: {}, stacks: {} } }, t: at(300, 0) } },
    });
    const canvas = canvasOf(board, stateOf(board));
    expect(stackShape(canvas, "s")).toBeUndefined();
    expect(stackShape(canvas, "t")).toBeUndefined();
  });
});

// The stack s holds p, q and r in an L: q below p, and r to the right of q,
// under the stack style given.
const ell = (stack_style: "bubble" | "hull"): BoardSpec => ({
  blocks: { p: "P", q: "Q", r: "R" },
  stacks: { s: ["p", "q", "r"] },
  state: { positions: { p: at(0, 0), q: at(0, 300), r: at(300, 300) }, layout: { ...defaultState.layout, stack_style } },
});

describe("a stack's hull", () => {
  test("covers the corner of an L of the stack's blocks, which its bubble leaves out", () => {
    expect(withinShape(shapeOf(ell("hull")), at(150, 150))).toBe(true);
    expect(withinShape(shapeOf(ell("bubble")), at(150, 150))).toBe(false);
  });

  test("keeps the padding around each block and the head, with round corners, and reaches no further", () => {
    // The line from the top right corner of p to that of r runs 42 px above
    // the canvas's diagonal through the origin, so the hull, 20 px beyond
    // it, keeps (220, 80) outside. Below q and r, it reaches 20 px past
    // their nodes, 46 px below their middles.
    const hull = shapeOf(ell("hull"));
    for (const point of [at(0, 41), at(-31, 150), at(150, 341), at(-30, 340), at(0, -70)]) {
      expect(withinShape(hull, point), JSON.stringify(point)).toBe(true);
    }
    // Beyond the padding beside q, below r, past the round corner at the
    // lower left of q, above the head, and beside the edge from p to r.
    for (const point of [at(-41, 150), at(150, 351), at(-32, 342), at(0, -81), at(220, 80)]) {
      expect(withinShape(hull, point), JSON.stringify(point)).toBe(false);
    }
  });
});

describe("the path of a shape", () => {
  test("runs through its points from the origin, to a tenth of a pixel, and closes", () => {
    const shape = { points: [at(10, 20), at(30.04, 20), at(30, 40.06)] };
    expect(shapePath(shape, at(10, 10))).toBe("M0,10L20,10L20,30.1Z");
    expect(shapePath({ points: [] }, at(0, 0))).toBe("");
  });
});
