// The class's `update`, `afterStep` and `start`, as functions of boards, on
// boards built for each case.

import type { Board, Delta } from "@blockr/core";
import { id } from "@blockr/core/stubs";
import { describe, expect, test } from "vitest";
import { collapse, expand } from "../collapse/index.ts";
import { boxOfBlock, canvasNodes, canvasOf, coveredBoxes, distance, gapOf, nodeChanges, overlaps, shownBox } from "../geometry/index.ts";
import type { Box } from "../geometry/index.ts";
import { layOut, loadDagre } from "../layout/index.ts";
import { GRAPH, isPoint } from "../state/index.ts";
import type { Layout, Point } from "../state/index.ts";
import { boardOf, folded, intruders, layeredBoard, reshaped, SHAPES, stackSpecs, stateOf, withStacks, withState } from "../testing/index.ts";
import type { BoardSpec } from "../testing/index.ts";
import { afterStep, starting, update } from "./index.ts";

const at = (x: number, y: number): Point => ({ x, y });
const NONE = { x: 0, y: 0, w: 0, h: 0 };
const path = (...segments: string[]) => `/plugins/${GRAPH.package}/${GRAPH.id}/${segments.join("/")}`;
const none = { positions: {}, stacks: {} };

// The board with the patches applied to the DAG's state, as the store would
// apply them, for patches at keys of objects.
function patched(board: Board, patches: readonly { op: string; path: string; value?: unknown }[]): Board {
  const state: Record<string, unknown> = structuredClone(stateOf(board));
  for (const patch of patches) {
    const segments = patch.path.split("/").slice(4);
    const last = segments.pop() ?? "";
    let into = state;
    for (const segment of segments) into = into[segment] as Record<string, unknown>;
    if (patch.op === "remove") Reflect.deleteProperty(into, last);
    else into[last] = patch.value;
  }
  return withState(board, state);
}

// The board after the step, with the patches of afterStep applied.
const stepped = (board: Board, before: Board) => patched(board, afterStep(board, before, GRAPH));
const positions = (board: Board, blocks: readonly string[]) => blocks.map((block) => stateOf(board).positions[block]);

// The example `stacks`: a chain of Dataset, Head and Rbind on the left, and
// the stack Joins on the right.
const example: BoardSpec = {
  blocks: { iris: "Dataset", head: "Head", bound: "Rbind", bod: "Dataset", cw: "Dataset", joined: "Merge" },
  links: [
    ["iris", "head"],
    ["head", "bound"],
    ["bod", "joined"],
    ["cw", "joined"],
  ],
  stacks: { joins: ["bod", "cw", "joined"] },
  state: { positions: { iris: at(0, 0), head: at(0, 150), bound: at(0, 300), bod: at(300, 0), cw: at(450, 0), joined: at(375, 150) } },
};

describe("the class's update", () => {
  const board = boardOf({
    blocks: { a: "A", b: "B", c: "C" },
    stacks: { s1: ["a"], s2: [], s3: ["c"] },
    state: {
      positions: { a: at(0, 0), b: at(100, 0), c: at(200, 0) },
      stacks: {
        s2: at(0, 300),
        s3: { collapsed: 1, moved: { positions: { b: { from: at(90, 0), to: at(100, 0) } }, stacks: { s2: { from: at(0, 290), to: at(0, 300) } } } },
      },
    },
  });

  test("drops the position of a block that a delta removes, and what each collapse moved of it", () => {
    expect(update({ blocks: { rm: ["b"] } }, board, GRAPH)).toEqual([
      { op: "remove", path: path("positions", "b") },
      { op: "remove", path: path("stacks", "s3", "moved", "positions", "b") },
    ]);
  });

  test("drops the entry of a stack that a delta removes, and what each collapse moved of it", () => {
    expect(update({ stacks: { rm: ["s2", "s3"] } }, board, GRAPH)).toEqual([
      { op: "remove", path: path("stacks", "s2") },
      { op: "remove", path: path("stacks", "s3") },
    ]);
  });

  test("keeps what the state holds of an id that the delta removes and adds again", () => {
    const delta: Delta = { blocks: { rm: ["b"], add: { b: { registry_id: id("blockr.core", "head_block"), state: {}, name: "B", locked: null } } } };
    expect(update(delta, board, GRAPH)).toEqual([]);
  });

  test("reads the state as the delta's patches leave it, and finds nothing more to drop the second time", () => {
    const delta: Delta = { blocks: { rm: ["b"] }, patches: [{ op: "remove", path: path("positions", "b") }] };
    expect(update(delta, board, GRAPH)).toEqual([{ op: "remove", path: path("stacks", "s3", "moved", "positions", "b") }]);
    expect(update({ ...delta, patches: [...(delta.patches ?? []), ...update(delta, board, GRAPH)] }, board, GRAPH)).toEqual([]);
  });

  test("changes nothing for a delta that removes nothing, or where the state has another shape", () => {
    expect(update({ name: "Other" }, board, GRAPH)).toEqual([]);
    expect(update({ blocks: { rm: ["b"] } }, { ...board, plugins: { [GRAPH.package]: { [GRAPH.id]: { positions: [] } } } }, GRAPH)).toEqual([]);
  });
});

describe("the class's afterStep", () => {
  test("places a block that the step adds by its links, in the step", () => {
    const before = boardOf({ blocks: { a: "A" }, state: { positions: { a: at(0, 0) } } });
    const board = boardOf({ blocks: { a: "A", n: "N" }, links: [["a", "n"]], state: { positions: { a: at(0, 0) } } });
    expect(afterStep(board, before, GRAPH)).toEqual([{ op: "add", path: path("positions", "n"), value: at(0, 122) }]);
  });

  test("changes nothing where the step adds nothing, and leaves a block that had no position before alone", () => {
    const before = boardOf({ blocks: { a: "A", b: "B" }, state: { positions: { a: at(0, 0) } } });
    expect(afterStep(withState(before, { positions: { a: at(5, 0) } }), before, GRAPH)).toEqual([]);
  });

  test("drops what Repulsion moves from what each collapse moved", () => {
    const collapse = { collapsed: 1, moved: { positions: { b: { from: at(0, 100), to: at(0, 122) } }, stacks: {} } };
    const spec = { blocks: { a: "A", b: "B", x: "X", y: "Y" }, stacks: { s: ["x", "y"] } };
    const state = { positions: { a: at(0, 0), b: at(0, 122), x: at(900, 0), y: at(900, 122) }, stacks: { s: collapse } };
    const before = boardOf({ ...spec, state });
    const board = boardOf({ ...spec, blocks: { ...spec.blocks, n: "N" }, links: [["a", "n"]], state });
    const patches = afterStep(board, before, GRAPH);
    expect(patches).toContainEqual({ op: "add", path: path("positions", "n"), value: at(0, 122) });
    expect(patches.some((patch) => patch.path === path("positions", "b"))).toBe(true);
    expect(patches).toContainEqual({ op: "remove", path: path("stacks", "s", "moved", "positions", "b") });
  });

  test("gives a stack that the step leaves without blocks a position, where its box was, in place of its collapse", () => {
    const state = { positions: { a: at(0, 0), b: at(400, 0) }, stacks: { s: { collapsed: 1, moved: none } } };
    const before = boardOf({ blocks: { a: "A", b: "B" }, stacks: { s: ["a", "b"] }, state });
    const board = boardOf({ blocks: { a: "A", b: "B" }, stacks: { s: [] }, state });
    // The stack's box held its head above block a, which reaches 30 px above
    // the padding around a, so its middle lies 15 px above a's.
    expect(afterStep(board, before, GRAPH)).toEqual([{ op: "replace", path: path("stacks", "s"), value: at(200, -15) }]);
  });

  test("drops the position of a stack that holds a block", () => {
    const before = boardOf({ blocks: { a: "A" }, stacks: { s: [] }, state: { positions: { a: at(0, 0) }, stacks: { s: at(300, 0) } } });
    const board = boardOf({ blocks: { a: "A" }, stacks: { s: ["a"] }, state: stateOf(before) });
    expect(afterStep(board, before, GRAPH)).toEqual([{ op: "remove", path: path("stacks", "s") }]);
  });

  test("places a stack without blocks that the step adds", () => {
    const before = boardOf({ blocks: { a: "A" }, state: { positions: { a: at(0, 0) } } });
    const board = boardOf({ blocks: { a: "A" }, stacks: { s: [] }, state: stateOf(before) });
    const [patch] = afterStep(board, before, GRAPH);
    expect(patch).toMatchObject({ op: "add", path: path("stacks", "s") });
  });

  test("leaves a board without the DAG's state alone", () => {
    const board = { ...boardOf({ blocks: { a: "A" } }), plugins: {} };
    expect(afterStep(board, board, GRAPH)).toEqual([]);
  });
});

describe("making room around the stacks that a step grows or forms", () => {
  const gap = gapOf("normal");

  test("makes room around every expanded stack where the step switches the stack style from bubble to box", () => {
    // Block c sits in the corner of the box of the stack s, a gap from the
    // padding around each of its blocks, so beside its shape.
    const bubbled = boardOf({ blocks: { a: "A", b: "B", c: "C" }, stacks: { s: ["a", "b"] }, state: { positions: { a: at(0, 0), b: at(300, 300), c: at(300, 0) } } });
    const boxed = withState(bubbled, { layout: { ...stateOf(bubbled).layout, stack_style: "box" } });
    expect(intruders(canvasOf(boxed, stateOf(boxed)))).toEqual([["block:c", "s"]]);
    const patches = afterStep(boxed, bubbled, GRAPH);
    expect(patches.map((patch) => patch.path)).toEqual([path("positions", "c")]);
    const after = patched(boxed, patches);
    expect(intruders(canvasOf(after, stateOf(after)), gap - 0.5)).toEqual([]);
    // Switching back moves nothing, since the shape of s lies within its box.
    expect(afterStep(bubbled, boxed, GRAPH)).toEqual([]);
  });

  test("makes room around a stack whose hull covers a block in the corner of an L, where the step switches the stack style from bubble to hull", () => {
    // Block x lies in the corner of the L that the blocks p, q and r of the
    // stack s form, a gap from the padding around each, so beside its
    // bubble, but within the gap of its hull, whose edge from p to r runs
    // about 20 px from x.
    const bubbled = boardOf({
      blocks: { p: "P", q: "Q", r: "R", x: "X" },
      stacks: { s: ["p", "q", "r"] },
      state: { positions: { p: at(0, 0), q: at(0, 300), r: at(300, 300), x: at(220, 80) } },
    });
    expect(intruders(canvasOf(bubbled, stateOf(bubbled)), gap - 0.5)).toEqual([]);
    const hulled = withState(bubbled, { layout: { ...stateOf(bubbled).layout, stack_style: "hull" } });
    expect(intruders(canvasOf(hulled, stateOf(hulled)), gap - 0.5)).toEqual([["block:x", "s"]]);
    const after = stepped(hulled, bubbled);
    expect(intruders(canvasOf(after, stateOf(after)), gap - 0.5)).toEqual([]);
    expect(positions(after, ["p", "q", "r"])).toEqual([at(0, 0), at(0, 300), at(300, 300)]);
  });

  test("makes room around a stack whose head moves over a block, where the step switches the stack style from box to bubble", () => {
    // Block p of the stack s sits above block q and to its right. Under box,
    // the head sits at the box's top right corner, and its box ends where the
    // padding around p does, 136 px right of q's middle, 148 px short of
    // block x. Under bubble, the head starts above p instead, and its long
    // name takes its box to 240 px right of q's middle, within the gap of x.
    const spec: BoardSpec = {
      blocks: { p: "P", q: "Q", x: "X" },
      stacks: { s: ["p", "q"] },
      state: { positions: { p: at(100, 0), q: at(0, 150), x: at(300, -46) } },
    };
    const plain = boardOf(spec);
    const named = { ...plain, stacks: { s: { name: "A much longer name", blocks: ["p", "q"], color: null } } };
    const boxed = withState(named, { layout: { ...stateOf(named).layout, stack_style: "box" } });
    expect(intruders(canvasOf(boxed, stateOf(boxed)), gap - 0.5)).toEqual([]);
    const bubbled = withState(boxed, { layout: { ...stateOf(boxed).layout, stack_style: "bubble" } });
    expect(intruders(canvasOf(bubbled, stateOf(bubbled)), gap - 0.5)).toEqual([["block:x", "s"]]);
    const after = stepped(bubbled, boxed);
    expect(intruders(canvasOf(after, stateOf(after)), gap - 0.5)).toEqual([]);
    expect(positions(after, ["p", "q"])).toEqual([at(100, 0), at(0, 150)]);
  });

  test("makes room around a stack whose head a rename widens over a block", () => {
    // The box of the head of s ends where the padding around block a ends, 36
    // px right of a's middle, so block x sits 98 px right of it. Renamed, the
    // head's box ends 134 px right of a's middle, where x starts.
    const before = boardOf({ blocks: { a: "A", x: "X" }, stacks: { s: ["a"] }, state: { positions: { a: at(0, 0), x: at(150, -46) } } });
    expect(intruders(canvasOf(before, stateOf(before)), gap - 0.5)).toEqual([]);
    const board = { ...before, stacks: { s: { name: "A much longer name", blocks: ["a"], color: null } } };
    const after = stepped(board, before);
    expect(intruders(canvasOf(after, stateOf(after)), gap - 0.5)).toEqual([]);
    expect(positions(after, ["a"])).toEqual([at(0, 0)]);
  });

  test("moves a stack that lies in the box of another out of it, where the step switches the stack style from bubble to box", () => {
    // The stack t, which holds block c, sits in the corner of the box of the
    // stack s, a gap from the padding around each block of s.
    const bubbled = boardOf({
      blocks: { a: "A", b: "B", c: "C" },
      stacks: { s: ["a", "b"], t: ["c"] },
      state: { positions: { a: at(0, 0), b: at(300, 300), c: at(300, 0) } },
    });
    const boxed = withState(bubbled, { layout: { ...stateOf(bubbled).layout, stack_style: "box" } });
    expect(intruders(canvasOf(boxed, stateOf(boxed)))).toEqual([["block:c", "s"]]);
    const after = stepped(boxed, bubbled);
    expect(intruders(canvasOf(after, stateOf(after)), gap - 0.5)).toEqual([]);
    expect(positions(after, ["a", "b"])).toEqual([at(0, 0), at(300, 300)]);
  });

  test("moves none of the blocks that a stack's box grows over, where they keep the gap from the padding around each of its blocks", () => {
    const before = boardOf(example);
    const board = boardOf({ ...example, stacks: { joins: ["bod", "cw", "joined", "bound"] } });
    // Once Rbind joins Joins, the box of Joins holds Dataset and Head, but its
    // shape holds neither, as neither lies within the gap of the padding
    // around a block of Joins.
    const canvas = canvasOf(board, stateOf(board));
    const box = shownBox(canvas, "joins");
    if (box === undefined) throw new Error("no box");
    for (const block of ["iris", "head"]) expect(overlaps(boxOfBlock(canvas, block) ?? box, box)).toBe(true);
    expect(intruders(canvas, gap - 0.5)).toEqual([]);
    expect(stepped(board, before)).toEqual(board);
  });

  test("moves the blocks within the gap of the padding around a block that joins a stack off it, and leaves the stack where it is", () => {
    // Head sits 28 px above Rbind, which then joins Joins.
    const spec: BoardSpec = { ...example, state: { positions: { ...example.state?.positions, head: at(0, 220) } } };
    const before = boardOf(spec);
    const board = boardOf({ ...spec, stacks: { joins: ["bod", "cw", "joined", "bound"] } });
    expect(intruders(canvasOf(board, stateOf(board)), gap - 0.5)).toEqual([["block:head", "joins"]]);
    const after = stepped(board, before);
    expect(intruders(canvasOf(after, stateOf(after)), gap - 0.5)).toEqual([]);
    const joins = ["bod", "cw", "joined", "bound"];
    expect(positions(after, joins)).toEqual(positions(board, joins));
    expect(reshaped(canvasOf(before, stateOf(before)), canvasOf(after, stateOf(after)))).toEqual([]);
  });

  test("moves a stack that a stack's shape grows towards off it, as one", () => {
    const spec: BoardSpec = {
      blocks: { a: "A", b: "B", c: "C", d: "D" },
      stacks: { s1: ["a", "b"], s2: ["c", "d"] },
      state: { positions: { a: at(0, 0), b: at(0, 122), c: at(300, 0), d: at(300, 122) } },
    };
    const before = boardOf(spec);
    const board = boardOf({ ...spec, state: { positions: { ...spec.state?.positions, b: at(200, 122) } } });
    const after = stepped(board, before);
    const canvas = canvasOf(after, stateOf(after));
    const [one, two] = [shownBox(canvas, "s1"), shownBox(canvas, "s2")];
    if (one === undefined || two === undefined) throw new Error("no box");
    expect(distance(one, two)).toBeGreaterThan(gap - 0.5);
    expect(positions(after, ["a", "b"])).toEqual([at(0, 0), at(200, 122)]);
    expect(reshaped(canvasOf(board, stateOf(board)), canvas)).toEqual([]);
    expect(stateOf(after).positions.c?.x).toBeGreaterThan(300);
  });

  test("moves what lies within the gap of the padding around a block of a stack that the step forms off it", () => {
    const spec: BoardSpec = {
      blocks: { x: "X", y: "Y", z: "Z", w: "W" },
      state: { positions: { x: at(0, 0), z: at(100, 0), y: at(300, 0), w: at(150, 100) } },
    };
    const before = boardOf(spec);
    const board = boardOf({ ...spec, stacks: { s: ["x", "y"] } });
    expect(intruders(canvasOf(board, stateOf(board)), gap - 0.5)).toEqual([["block:z", "s"]]);
    const after = stepped(board, before);
    expect(intruders(canvasOf(after, stateOf(after)), gap - 0.5)).toEqual([]);
    expect(positions(after, ["x", "y"])).toEqual([at(0, 0), at(300, 0)]);
  });

  test("leaves what lies between the blocks of a stack that the step forms, where it keeps the gap from the padding around each", () => {
    const spec: BoardSpec = {
      blocks: { x: "X", y: "Y", z: "Z", w: "W" },
      state: { positions: { x: at(0, 0), z: at(150, 0), y: at(300, 0), w: at(150, 100) } },
    };
    const before = boardOf(spec);
    const board = boardOf({ ...spec, stacks: { s: ["x", "y"] } });
    expect(stepped(board, before)).toEqual(board);
  });

  test("moves the blocks of a stack that the step leaves without blocks off its box", () => {
    const state = { positions: { a: at(0, 0), b: at(100, 0) }, stacks: { s: { collapsed: 1, moved: none } } };
    const before = boardOf({ blocks: { a: "A", b: "B" }, stacks: { s: ["a", "b"] }, state });
    const board = boardOf({ blocks: { a: "A", b: "B" }, stacks: { s: [] }, state });
    const after = stepped(board, before);
    expect(stateOf(after).stacks.s).toEqual(at(50, -15));
    const box = shownBox(canvasOf(after, stateOf(after)), "s");
    if (box === undefined) throw new Error("no box");
    for (const block of ["a", "b"]) {
      const point = stateOf(after).positions[block] ?? at(0, 0);
      expect(distance(box, { ...point, w: 32, h: 52 })).toBeGreaterThan(gap - 0.5);
    }
  });

  test("moves a stack aside as one, where Repulsion places a block that the step adds between two of its blocks, too close to both", () => {
    const spec: BoardSpec = {
      blocks: { u: "U", w: "W" },
      stacks: { s: ["u", "w"] },
      state: { positions: { u: at(0, 0), w: at(0, 244) } },
    };
    const before = boardOf(spec);
    const board = boardOf({
      ...spec,
      blocks: { ...spec.blocks, n: "N" },
      links: [
        ["u", "n"],
        ["n", "w"],
      ],
    });
    const after = stepped(board, before);
    expect(stateOf(after).positions.n).toEqual(at(0, 122));
    expect(intruders(canvasOf(after, stateOf(after)), gap - 0.5)).toEqual([]);
    expect(reshaped(canvasOf(board, stateOf(board)), canvasOf(after, stateOf(after)))).toEqual([]);
  });

  test("changes nothing after a step that collapses or expands a stack, which makes room itself", () => {
    const spec: BoardSpec = {
      blocks: { a: "A", b: "B", c: "C", d: "D", e: "E" },
      stacks: { s: ["a", "b"], t: ["c", "d"] },
      state: { positions: { a: at(0, 0), b: at(0, 122), c: at(260, 0), d: at(260, 122), e: at(0, 300) } },
    };
    const board = boardOf(spec);
    const closed = withState(board, folded(stateOf(board), collapse(board, stateOf(board), "s")));
    expect(afterStep(closed, board, GRAPH)).toEqual([]);
    const open = withState(closed, folded(stateOf(closed), expand(closed, stateOf(closed), "s")));
    expect(afterStep(open, closed, GRAPH)).toEqual([]);
  });

  // Vitest fails a test that runs past 5 s, its default timeout.
  // This test takes about 2 s, and a busy machine can make it take three
  // times as long
  // (https://github.com/BristolMyersSquibb/blockr.graph/issues/58).
  // So it gets 20 s.
  test("changes nothing after a step that lays the board out again, which keeps the gap from every stack's box", { timeout: 20_000 }, async () => {
    const dagre = await loadDagre();
    for (const direction of ["TB", "LR"] as const) {
      for (const stack_style of ["bubble", "hull", "box"] as const) {
        const layout: Layout = { direction, spacing: "normal", placement: "repulsion", snap: false, snap_size: 20, stack_style };
        const plain = layeredBoard({ ...SHAPES.square, seed: 11 });
        const first = layOut(dagre, canvasOf(plain, stateOf(plain)), layout);
        const stacked = withStacks(plain, stackSpecs(Object.keys(plain.blocks).length), first.positions);
        const before = withState(stacked, { positions: first.positions, layout });
        const laid = layOut(dagre, canvasOf(stacked, stateOf(stacked)), layout);
        expect(afterStep(withState(stacked, { positions: laid.positions, layout }), before, GRAPH), `${direction} ${stack_style}`).toEqual([]);
      }
    }
  });

  test("changes nothing after a step that leaves every stack's box as it was", () => {
    const before = boardOf(example);
    const board = boardOf({ ...example, state: { positions: { ...example.state?.positions, iris: at(-50, 0) } } });
    expect(afterStep(board, before, GRAPH)).toEqual([]);
  });
});

describe("making room where a drag leaves a block or a stack on a stack, or a stack on a block", () => {
  const gap = gapOf("normal");
  const canvas = (board: Board) => canvasOf(board, stateOf(board));

  // How far the box lies from what the stack covers, 0 where it lies in it.
  const from = (board: Board, box: Box | undefined, stack: string) =>
    Math.min(...coveredBoxes(canvas(board), stack).map((cover) => (box === undefined ? 0 : distance(box, cover))));

  // The stack s holds the blocks a and b, one above the other, and block x
  // sits 300 px to the right of them.
  const beside: BoardSpec = {
    blocks: { a: "A", b: "B", x: "X" },
    stacks: { s: ["a", "b"] },
    state: { positions: { a: at(0, 0), b: at(0, 122), x: at(300, 60) } },
  };

  test.each(["bubble", "hull", "box"] as const)(
    "moves a block that a drag drops on a stack off it, to one gap beside it, and leaves the stack where it is, under %s",
    (stack_style) => {
      // The drag drops Head on Dataset cw of the stack Joins, 30 px below the
      // middle of cw.
      const plain = boardOf(example);
      const before = withState(plain, { layout: { ...stateOf(plain).layout, stack_style } });
      const board = withState(before, { positions: { ...stateOf(before).positions, head: at(450, 30) } });
      expect(intruders(canvas(board))).toEqual([["block:head", "joins"]]);
      const after = stepped(board, before);
      expect(stateOf(after).positions.head).not.toEqual(at(450, 30));
      expect(intruders(canvas(after), gap - 0.5)).toEqual([]);
      expect(from(after, boxOfBlock(canvas(after), "head"), "joins")).toBeCloseTo(gap, 0);
      const joins = ["bod", "cw", "joined"];
      expect(positions(after, joins)).toEqual(positions(board, joins));
    },
  );

  test("moves a block that a dragged stack lands on off the stack, and leaves the stack where the drag put it", () => {
    const before = boardOf(beside);
    const board = withState(before, { positions: { a: at(280, 0), b: at(280, 122), x: at(300, 60) } });
    expect(intruders(canvas(board))).toEqual([["block:x", "s"]]);
    const after = stepped(board, before);
    expect(intruders(canvas(after), gap - 0.5)).toEqual([]);
    expect(positions(after, ["a", "b"])).toEqual([at(280, 0), at(280, 122)]);
  });

  test("moves a stack that a dragged stack lands on off it, as one, and leaves the dragged stack where the drag put it", () => {
    // The drag moves the stack s1 onto the stack s2, so that the padding
    // around the blocks of s1 overlaps the padding around those of s2.
    const spec: BoardSpec = {
      blocks: { a: "A", b: "B", c: "C", d: "D" },
      stacks: { s1: ["a", "b"], s2: ["c", "d"] },
      state: { positions: { a: at(0, 0), b: at(0, 122), c: at(400, 0), d: at(400, 122) } },
    };
    const before = boardOf(spec);
    const board = withState(before, { positions: { a: at(340, 30), b: at(340, 152), c: at(400, 0), d: at(400, 122) } });
    const apart = (of: Board) => Math.min(...coveredBoxes(canvas(of), "s1").map((box) => from(of, box, "s2")));
    expect(apart(board)).toBe(0);
    const after = stepped(board, before);
    expect(positions(after, ["a", "b"])).toEqual([at(340, 30), at(340, 152)]);
    expect(reshaped(canvas(board), canvas(after))).toEqual([]);
    expect(stateOf(after).positions.c?.x).toBeGreaterThan(400);
    expect(apart(after)).toBeGreaterThan(gap - 0.5);
  });

  test("moves a collapsed stack that a drag drops on a stack off it, as one", () => {
    const spec: BoardSpec = {
      blocks: { a: "A", b: "B", c: "C", d: "D" },
      stacks: { s1: ["a", "b"], s2: ["c", "d"] },
      state: { positions: { a: at(0, 0), b: at(0, 122), c: at(600, 0), d: at(600, 122) } },
    };
    const open = boardOf(spec);
    const before = withState(open, folded(stateOf(open), collapse(open, stateOf(open), "s1")));
    // The drag moves the small box of s1 onto s2, and the hidden blocks of s1
    // with it.
    const held = stateOf(before).positions;
    const dragged = (block: string) => at((held[block]?.x ?? 0) + 560, (held[block]?.y ?? 0) + 40);
    const board = withState(before, { positions: { ...held, a: dragged("a"), b: dragged("b") } });
    expect(intruders(canvas(board))).toEqual([["stack:s1", "s2"]]);
    const after = stepped(board, before);
    expect(intruders(canvas(after), gap - 0.5)).toEqual([]);
    expect(reshaped(canvas(board), canvas(after))).toEqual([]);
    expect(positions(after, ["c", "d"])).toEqual(positions(board, ["c", "d"]));
  });

  test("moves a stack that holds no block, which a drag drops on a stack, off it", () => {
    const spec: BoardSpec = {
      blocks: { c: "C", d: "D" },
      stacks: { e: [], s2: ["c", "d"] },
      state: { positions: { c: at(600, 0), d: at(600, 122) }, stacks: { e: at(0, 0) } },
    };
    const before = boardOf(spec);
    const board = withState(before, { stacks: { e: at(600, 60) } });
    expect(intruders(canvas(board))).toEqual([["stack:e", "s2"]]);
    const after = stepped(board, before);
    expect(intruders(canvas(after), gap - 0.5)).toEqual([]);
    expect(positions(after, ["c", "d"])).toEqual([at(600, 0), at(600, 122)]);
  });

  test("leaves a block that a drag leaves near a stack, outside it, where the drag put it", () => {
    // Block x lands 48 px from the padding around block a.
    const before = boardOf(beside);
    const board = withState(before, { positions: { ...stateOf(before).positions, x: at(100, 60) } });
    expect(intruders(canvas(board))).toEqual([]);
    expect(intruders(canvas(board), gap)).toEqual([["block:x", "s"]]);
    expect(afterStep(board, before, GRAPH)).toEqual([]);
  });

  // The board after a drag that drops the node of the block or the stack
  // given with its middle on the point, its blocks moving with it.
  const dropped = (board: Board, kind: "block" | "stack", id: string, to: Point): Board => {
    const node = canvasNodes(canvas(board)).find((each) => each.kind === kind && each.id === id);
    if (node === undefined) throw new Error(`no node of ${id}`);
    const changes = nodeChanges(canvas(board), node, { ...node.box, ...to });
    const state = stateOf(board);
    return withState(board, { positions: { ...state.positions, ...changes.positions }, stacks: { ...state.stacks, ...changes.points } });
  };

  // A board where block x sits right of the stack s, which shows as a small
  // box: collapsed, with the blocks a and b, or holding no block.
  const small = (kind: "collapsed" | "empty"): Board => {
    if (kind === "empty") return boardOf({ blocks: { x: "X" }, stacks: { s: [] }, state: { positions: { x: at(400, 60) }, stacks: { s: at(0, 60) } } });
    const open = boardOf(beside);
    return withState(open, folded(stateOf(open), collapse(open, stateOf(open), "s")));
  };

  // How far the box of block x lies from the small box of the stack s.
  const apart = (board: Board) => distance(boxOfBlock(canvas(board), "x") ?? NONE, shownBox(canvas(board), "s") ?? NONE);

  // The stacks that show as a small box.
  const smallBoxes = [
    { kind: "collapsed", what: "a collapsed stack" },
    { kind: "empty", what: "a stack that holds no block" },
  ] as const;

  test.each(smallBoxes)("moves $what, which a drag drops on a block, off the block, one gap beside it", ({ kind }) => {
    const before = small(kind);
    const x = stateOf(before).positions.x ?? at(0, 0);
    const board = dropped(before, "stack", "s", x);
    expect(apart(board)).toBe(0);
    const after = stepped(board, before);
    expect(stateOf(after).positions.x).toEqual(x);
    expect(apart(after)).toBeCloseTo(gap, 0);
  });

  test.each(smallBoxes)("moves a block that a drag drops on $what off the stack, one gap beside it", ({ kind }) => {
    const before = small(kind);
    const box = shownBox(canvas(before), "s") ?? NONE;
    const board = dropped(before, "block", "x", box);
    expect(apart(board)).toBe(0);
    const after = stepped(board, before);
    expect(shownBox(canvas(after), "s")).toEqual(box);
    expect(apart(after)).toBeCloseTo(gap, 0);
  });

  test("moves a collapsed stack that a drag drops on a stack that holds no block off it", () => {
    const open = boardOf({ ...beside, stacks: { s: ["a", "b"], e: [] }, state: { ...beside.state, stacks: { e: at(400, 300) } } });
    const before = withState(open, folded(stateOf(open), collapse(open, stateOf(open), "s")));
    const e = shownBox(canvas(before), "e") ?? NONE;
    const board = dropped(before, "stack", "s", e);
    const after = stepped(board, before);
    expect(shownBox(canvas(after), "e")).toEqual(e);
    expect(distance(shownBox(canvas(after), "s") ?? NONE, shownBox(canvas(after), "e") ?? NONE)).toBeCloseTo(gap, 0);
  });

  test("leaves a block that a drag drops on another block there", () => {
    const before = boardOf({ blocks: { x: "X", y: "Y" }, state: { positions: { x: at(400, 60), y: at(0, 0) } } });
    const board = dropped(before, "block", "x", at(0, 10));
    expect(afterStep(board, before, GRAPH)).toEqual([]);
  });

  test("moves only the block that a drag drops on a stack, of the blocks that the drag moves", () => {
    // The drag moves block x into the padding around block a, and block y
    // near block b, outside the stack.
    const spec: BoardSpec = { ...beside, blocks: { ...beside.blocks, y: "Y" }, state: { positions: { a: at(0, 0), b: at(0, 122), x: at(300, 0), y: at(300, 122) } } };
    const before = boardOf(spec);
    const board = withState(before, { positions: { ...stateOf(before).positions, x: at(20, 0), y: at(110, 122) } });
    const patches = afterStep(board, before, GRAPH);
    expect(patches.map((patch) => patch.path)).toEqual([path("positions", "x")]);
    expect(intruders(canvas(patched(board, patches)))).toEqual([]);
  });
});

describe("starting on a board", () => {
  test("waits for dagre where the board holds no position, and then lays the whole board out", async () => {
    const board = boardOf({ blocks: { a: "A", b: "B" }, links: [["a", "b"]], stacks: { empty: [] } });
    expect(starting(board, GRAPH)).toBe("layout");
    const step = starting(board, GRAPH, await loadDagre());
    if (step === "layout") throw new Error("no step");
    const after = patched(board, step.patches);
    expect(Object.keys(stateOf(after).positions)).toEqual(["a", "b"]);
    expect(Object.keys(stateOf(after).stacks)).toEqual(["empty"]);
    expect(step.dropped).toEqual([]);
  });

  test("places what lacks a position as Beside places it, and keeps every block that has one where it is", () => {
    const board = boardOf({ blocks: { a: "A", b: "B", n: "N" }, links: [["a", "n"]], state: { positions: { a: at(0, 0), b: at(0, 122) } } });
    const step = starting(board, GRAPH);
    if (step === "layout") throw new Error("no step");
    expect(step.patches).toHaveLength(1);
    expect(step.patches[0]).toMatchObject({ op: "add", path: path("positions", "n") });
    expect(stateOf(patched(board, step.patches)).positions.n).not.toEqual(at(0, 122));
  });

  test("drops what does not fit the board, and names each entry that it drops", () => {
    const board = boardOf({
      blocks: { a: "A", b: "B" },
      stacks: { s1: ["a"], s2: [], s3: ["b"] },
      state: {
        positions: { a: at(0, 0), b: at(200, 0), gone: at(0, 0) },
        stacks: {
          s1: at(5, 5),
          s2: { collapsed: 1, moved: none },
          s3: { collapsed: 2, moved: { positions: { gone: { from: at(0, 0), to: at(1, 1) } }, stacks: { lost: { from: at(0, 0), to: at(1, 1) } } } },
          s9: at(0, 0),
        },
      },
    });
    const step = starting(board, GRAPH);
    if (step === "layout") throw new Error("no step");
    expect(step.dropped).toEqual([
      'the position of the block "gone", which the board lacks',
      'the position of the stack "s1", which holds blocks',
      'the collapse of the stack "s2", which holds no block',
      'what the collapse of the stack "s3" moved of the block "gone", which the board lacks',
      'what the collapse of the stack "s3" moved of the stack "lost", which the board lacks',
      'the entry of the stack "s9", which the board lacks',
    ]);
    const state = stateOf(patched(board, step.patches));
    expect(Object.keys(state.positions)).toEqual(["a", "b"]);
    expect(Object.keys(state.stacks)).toEqual(["s2", "s3"]);
    expect(state.stacks.s2 !== undefined && isPoint(state.stacks.s2)).toBe(true);
    expect(state.stacks.s3).toEqual({ collapsed: 2, moved: none });
  });

  test("changes nothing on a board whose state fits it", () => {
    const board = boardOf({ blocks: { a: "A" }, state: { positions: { a: at(0, 0) } } });
    expect(starting(board, GRAPH)).toEqual({ patches: [], dropped: [] });
    expect(starting({ ...board, plugins: {} }, GRAPH)).toEqual({ patches: [], dropped: [] });
  });
});
