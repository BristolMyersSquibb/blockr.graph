// The nominal sizes of the DAG's nodes, their boxes on the canvas, and
// snapping.

import { describe, expect, test } from "vitest";
import { boardOf, stateOf } from "../testing/index.ts";
import {
  BLOCK_HEIGHT,
  BLOCK_ICON,
  blockBox,
  blockWidth,
  bounds,
  boxOfBlock,
  canvasNodes,
  canvasOf,
  coveredBoxes,
  distance,
  expandedBox,
  headWidth,
  nodeChanges,
  overlaps,
  padded,
  shownBox,
  snapChanges,
  snapPoint,
  STACK_HEIGHT,
  STACK_PADDING,
  STACK_WIDTH,
  stackHead,
} from "./index.ts";
import type { Box } from "./index.ts";

describe("the nominal size of a block's node", () => {
  test("is the block icon's for a short name, and the name's for a longer one, up to a cap", () => {
    expect(blockWidth("ab")).toBe(BLOCK_ICON);
    expect(blockWidth("Filter rows")).toBe(Math.round(11 * 6.2 + 10));
    expect(blockWidth("x".repeat(80))).toBe(160);
    expect(BLOCK_HEIGHT).toBe(52);
  });

  test("centres the node at the block's position", () => {
    expect(blockBox({ x: 100, y: 50 }, "Filter rows")).toEqual({ x: 100, y: 50, w: blockWidth("Filter rows"), h: BLOCK_HEIGHT });
  });
});

describe("boxes", () => {
  test("bounds hold every box, and none for no box", () => {
    expect(bounds([])).toBeUndefined();
    expect(bounds([{ x: 0, y: 0, w: 10, h: 10 }, { x: 20, y: 0, w: 10, h: 30 }])).toEqual({ x: 10, y: 0, w: 30, h: 30 });
  });

  test("two boxes overlap within a gap where they come closer than it along both axes", () => {
    const [a, b] = [{ x: 0, y: 0, w: 10, h: 10 }, { x: 30, y: 0, w: 10, h: 10 }];
    expect(distance(a, b)).toBe(20);
    expect(overlaps(a, b)).toBe(false);
    expect(overlaps(a, b, 20)).toBe(false);
    expect(overlaps(a, b, 21)).toBe(true);
  });
});

describe("the canvas", () => {
  const board = boardOf({
    blocks: { a: "A", b: "B", c: "C", d: "D" },
    stacks: { s1: ["a", "b"], s2: ["c"], s3: [] },
    state: {
      positions: { a: { x: 0, y: 0 }, b: { x: 100, y: 0 }, c: { x: 300, y: 0 }, gone: { x: 0, y: 0 } },
      stacks: { s2: { collapsed: 1, moved: { positions: {}, stacks: {} } }, s3: { x: 500, y: 0 }, s9: { x: 0, y: 0 } },
    },
  });
  const canvas = canvasOf(board, stateOf(board));

  test("counts only the entries in stacks that fit the board's stacks", () => {
    expect([...canvas.collapsed]).toEqual(["s2"]);
    expect(canvas.points).toEqual({ s3: { x: 500, y: 0 } });
  });

  test("boxes a stack around its blocks, and a collapsed one or one without blocks at its size", () => {
    const box = expandedBox(canvas, "s1");
    expect(box?.w).toBe(100 + BLOCK_ICON + 2 * STACK_PADDING);
    expect(shownBox(canvas, "s1")).toEqual(box);
    expect(shownBox(canvas, "s2")).toMatchObject({ x: 300, w: STACK_WIDTH, h: STACK_HEIGHT });
    expect(shownBox(canvas, "s3")).toEqual({ x: 500, y: 0, w: STACK_WIDTH, h: STACK_HEIGHT });
    expect(expandedBox(canvas, "s3")).toBeUndefined();
  });

  test("covers the padding around each block of an expanded stack and its head under the stack style bubble, and the box around them under box", () => {
    expect(canvas.style).toBe("bubble");
    const [a, b] = ["a", "b"].map((block) => boxOfBlock(canvas, block));
    const head = stackHead(canvas, "s1");
    if (a === undefined || b === undefined || head === undefined) throw new Error("no box");
    expect(coveredBoxes(canvas, "s1")).toEqual([padded(a, STACK_PADDING), padded(b, STACK_PADDING), head.box]);
    // Under box, the padding around a and b reaches from -36 to 136 across
    // and from -46 to 46 down, and the box of the head reaches 30 px above
    // it.
    const boxed = { ...canvas, style: "box" } as const;
    expect(coveredBoxes(boxed, "s1")).toEqual([{ x: 50, y: -15, w: 172, h: 122 }]);
    expect(expandedBox(boxed, "s1")).toEqual({ x: 50, y: -15, w: 172, h: 122 });
    expect(coveredBoxes(boxed, "s3")).toEqual([]);
  });

  test("puts the head of an expanded stack above its topmost block, of two as high the leftmost, within its padding", () => {
    // Blocks a and b are as high, so the head sits above a, the leftmost.
    // Its row sits on the top edge of the padding around a, 26 + 20 = 46 px
    // above a's middle, so the row's middle lies 56 px above it. It starts
    // 10 px within that padding, and is as wide as the name and the chevron
    // take: 8 px, 14 px for the name's two characters, 2 px and the
    // chevron's 20 px.
    const head = stackHead(canvas, "s1");
    expect(headWidth("s1")).toBe(44);
    expect(head?.row).toEqual({ x: -36 + 10 + 22, y: -56, w: 44, h: 20 });
    expect(head?.box).toEqual(padded(head?.row ?? { x: 0, y: 0, w: 0, h: 0 }, 10));
    // The stack's box holds the head, which reaches 30 px above the padding.
    expect(expandedBox(canvas, "s1")).toMatchObject({ y: -15, h: 122 });
    expect(stackHead(canvas, "s2")).toBeUndefined();
    expect(stackHead(canvas, "s3")).toBeUndefined();
  });

  test("puts the head of an expanded stack at the top right corner of its box under the stack style box, and above its topmost block under bubble", () => {
    // Block p sits above block q and to its right.
    const spec = { blocks: { p: "P", q: "Q" }, stacks: { s: ["p", "q"] }, state: { positions: { p: { x: 100, y: 0 }, q: { x: 0, y: 150 } } } };
    const bubbled = canvasOf(boardOf(spec), stateOf(boardOf(spec)));
    const w = headWidth("s");
    // Under bubble, the head starts 10 px within the padding around p, which
    // starts at 100 - 16 - 20 = 64. Under box, it ends 10 px within the box,
    // which the padding around p ends at 136. Both rows sit on the top edge
    // of the padding around p, 46 px above p's middle.
    expect(stackHead(bubbled, "s")?.row).toEqual({ x: 64 + 10 + w / 2, y: -56, w, h: 20 });
    expect(stackHead({ ...bubbled, style: "box" }, "s")?.row).toEqual({ x: 136 - 10 - w / 2, y: -56, w, h: 20 });
  });

  test("covers the hull of an expanded stack under the stack style hull with bands of boxes, which reach into the corner of an L", () => {
    // The blocks p, q and r form an L: q below p, and r to the right of q.
    const ell = boardOf({ blocks: { p: "P", q: "Q", r: "R" }, stacks: { s: ["p", "q", "r"] }, state: { positions: { p: { x: 0, y: 0 }, q: { x: 0, y: 300 }, r: { x: 300, y: 300 } } } });
    const bubbled = canvasOf(ell, stateOf(ell));
    const hulled = { ...bubbled, style: "hull" } as const;
    const corner = { x: 150, y: 150, w: 2, h: 2 };
    expect(coveredBoxes(bubbled, "s").some((box) => overlaps(box, corner))).toBe(false);
    const bands = coveredBoxes(hulled, "s");
    expect(bands.some((box) => overlaps(box, corner))).toBe(true);
    expect(bands.every((box) => box.h <= 10)).toBe(true);
    // The hull reaches as far as the padding around the blocks and the box
    // of the head, as the bubble's box does, and its head sits as under
    // bubble.
    const edges = (box: Box | undefined) => (box === undefined ? [] : [box.x - box.w / 2, box.x + box.w / 2, box.y - box.h / 2, box.y + box.h / 2].map((v) => Math.round(v * 1e6) / 1e6));
    expect(edges(bounds(bands))).toEqual(edges(expandedBox(bubbled, "s")));
    expect(stackHead(hulled, "s")).toEqual(stackHead(bubbled, "s"));
  });

  test("widens the head of an expanded stack with its name, up to a cap", () => {
    const named = { ...canvas, board: { ...board, stacks: { ...board.stacks, s1: { name: "A much longer name", blocks: ["a", "b"], color: null } } } };
    expect(stackHead(named, "s1")?.row.w).toBe(headWidth("A much longer name"));
    expect(headWidth("A much longer name")).toBe(8 + 18 * 7 + 2 + 20);
    expect(headWidth("x".repeat(80))).toBe(8 + 160 + 2 + 20);
  });

  test("shows each block with a position but those of collapsed stacks, then each stack shown as one box", () => {
    expect(canvasNodes(canvas).map((node) => `${node.kind}:${node.id}`)).toEqual(["block:a", "block:b", "stack:s2", "stack:s3"]);
  });

  test("moves a collapsed stack's blocks with it by one distance", () => {
    const node = canvasNodes(canvas).find((n) => n.id === "s2");
    if (node === undefined) throw new Error("no node");
    expect(nodeChanges(canvas, node, { ...node.box, x: node.box.x + 10, y: node.box.y + 5 })).toEqual({
      positions: { c: { x: 310, y: 5 } },
      points: {},
    });
  });

  test("moves an expanded stack's blocks with its box by one distance, and a stack without blocks alone", () => {
    const box = expandedBox(canvas, "s1");
    if (box === undefined) throw new Error("no box");
    const expanded = { kind: "stack", id: "s1", box, stack: "s1" } as const;
    expect(nodeChanges(canvas, expanded, { ...box, x: box.x + 10, y: box.y + 5 }).positions).toEqual({
      a: { x: 10, y: 5 },
      b: { x: 110, y: 5 },
    });
    const empty = canvasNodes(canvas).find((n) => n.id === "s3");
    if (empty === undefined) throw new Error("no node");
    expect(nodeChanges(canvas, empty, { ...empty.box, x: 510, y: 5 })).toEqual({ positions: {}, points: { s3: { x: 510, y: 5 } } });
  });
});

describe("snapping", () => {
  const layout = { direction: "TB", spacing: "normal", placement: "repulsion", snap: true, snap_size: 20, stack_style: "bubble" } as const;

  test("rounds a point to the nearest multiple of the snap size", () => {
    expect(snapPoint({ x: 29, y: -31 }, 20)).toEqual({ x: 20, y: -40 });
  });

  test("leaves what an operation sets as it is while snapping is off", () => {
    const board = boardOf({ blocks: { a: "A" } });
    const changes = { positions: { a: { x: 3, y: 7 } }, points: {} };
    expect(snapChanges(canvasOf(board, stateOf(board)), changes, { ...layout, snap: false })).toBe(changes);
  });

  test("moves a node on to the nearest multiple that keeps the gap, where rounding brings it too close", () => {
    // Block b sits right of block a, the gap of 70 px apart, and rounding its
    // x down would bring it 1 px closer.
    const width = blockWidth("A");
    const board = boardOf({ blocks: { a: "A", b: "A" }, state: { positions: { a: { x: 0, y: 0 } } } });
    const x = width + 70 + 1;
    const snapped = snapChanges(canvasOf(board, stateOf(board)), { positions: { b: { x, y: 0 } }, points: {} }, layout);
    expect(snapped.positions.b).toEqual({ x: 120, y: 0 });
    expect(x).toBeLessThan(110);
  });

  test("rounds only where the node sat closer than the gap already", () => {
    const board = boardOf({ blocks: { a: "A", b: "A" }, state: { positions: { a: { x: 0, y: 0 } } } });
    const snapped = snapChanges(canvasOf(board, stateOf(board)), { positions: { b: { x: 41, y: 2 } }, points: {} }, layout);
    expect(snapped.positions.b).toEqual({ x: 40, y: 0 });
  });
});
