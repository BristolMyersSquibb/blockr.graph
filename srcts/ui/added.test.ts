// Where the DAG starts what a board action adds, through the `extend` of
// core's menu() and trigger()
// (https://github.com/BristolMyersSquibb/blockr/wiki/Rewrite-1.3.1#placing-added-blocks).

import type { Delta } from "@blockr/core";
import { id } from "@blockr/core/stubs";
import { describe, expect, test } from "vitest";
import { defaultState } from "../state/index.ts";
import { boardOf, withState } from "../testing/index.ts";
import { startAt } from "./added.ts";

const point = { x: 40, y: 60 };

// The command that starts what is added, as the batch names it.
const CHANGE_POSITION = { package: "blockr.graph", id: "change_position" };

// The entry of a record by its key, which the test's board holds.
function held<T>(record: Readonly<Record<string, T>>, key: string): T {
  const value = record[key];
  if (value === undefined) throw new Error(`The board holds no "${key}".`);
  return value;
}

describe("what a board action adds", () => {
  test("starts at the point, a block", () => {
    const after = boardOf({ blocks: { a: "A", n: "New" }, links: [["a", "n"]] });
    const deltas: Delta[] = [{ blocks: { add: { n: held(after.blocks, "n") } } }, { links: { add: { l1: held(after.links, "l1") } } }];
    expect(startAt(after, deltas, point, { id })).toEqual([{ id: CHANGE_POSITION, args: { positions: { n: point } } }]);
  });

  test("starts at the point with the first of several blocks, in the order of their links", () => {
    const after = boardOf({ blocks: { b: "Second", c: "First" }, links: [["c", "b"]] });
    const deltas: Delta[] = [{ blocks: { add: { b: held(after.blocks, "b"), c: held(after.blocks, "c") } } }];
    expect(startAt(after, deltas, point, { id })).toEqual([{ id: CHANGE_POSITION, args: { positions: { c: point } } }]);
  });

  test("starts at the point, a stack that holds no block, but not one with blocks", () => {
    const after = boardOf({ blocks: { a: "A" }, stacks: { s: [], t: ["a"] } });
    expect(startAt(after, [{ stacks: { add: { s: held(after.stacks, "s") } } }], point, { id })).toEqual([
      { id: CHANGE_POSITION, args: { stacks: { s: point } } },
    ]);
    expect(startAt(after, [{ stacks: { add: { t: held(after.stacks, "t") } } }], point, { id })).toEqual([]);
  });

  test("starts at the free spot nearest the point, out of the padding around a block of a stack that does not hold the block", () => {
    const after = boardOf({
      blocks: { a: "A", b: "B", n: "N" },
      stacks: { s: ["a", "b"] },
      state: { positions: { a: { x: 0, y: 0 }, b: { x: 400, y: 0 } } },
    });
    // The block's node keeps the gap of 70 px from the padding of 20 px
    // around block a 122 px from a's middle, which the grid rounds up to 130.
    expect(startAt(after, [{ blocks: { add: { n: held(after.blocks, "n") } } }], { x: 100, y: 0 }, { id })).toEqual([
      { id: CHANGE_POSITION, args: { positions: { n: { x: 130, y: 0 } } } },
    ]);
  });

  test("starts at the free spot nearest the point, out of the box of a stack that does not hold the block, under the stack style box", () => {
    const after = boardOf({
      blocks: { a: "A", b: "B", n: "N" },
      stacks: { s: ["a", "b"] },
      state: { positions: { a: { x: 0, y: 0 }, b: { x: 400, y: 0 } }, layout: { ...defaultState.layout, stack_style: "box" } },
    });
    // The stack's box reaches 76 px above its blocks' middles, with its head,
    // and 46 px below them. So the block's node keeps the gap of 70 px from it
    // 142 px below its middle, which the grid rounds up to 150, nearer than
    // the 172 px above it.
    expect(startAt(after, [{ blocks: { add: { n: held(after.blocks, "n") } } }], { x: 200, y: 0 }, { id })).toEqual([
      { id: CHANGE_POSITION, args: { positions: { n: { x: 200, y: 150 } } } },
    ]);
  });

  test("keeps the place that the batch gives what it adds, as Paste's", () => {
    const after = withState(boardOf({ blocks: { n: "New" } }), { positions: { n: { x: 500, y: 500 } } });
    expect(startAt(after, [{ blocks: { add: { n: held(after.blocks, "n") } } }], point, { id })).toEqual([]);
  });

  test("adds nothing where the batch adds nothing", () => {
    expect(startAt(boardOf({ blocks: { a: "A" } }), [{ blocks: { mod: { a: { name: "Renamed" } } } }], point, { id })).toEqual([]);
  });
});
