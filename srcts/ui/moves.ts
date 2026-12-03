// What dragging nodes and pressing the arrow keys move, which the DAG keeps in
// its component until the drag ends or the user pauses, and then runs as one
// change_position of blockr.graph
// (https://github.com/BristolMyersSquibb/blockr/wiki/Rewrite-1.3.2#gestures).
// Each node is named by its id in React Flow (./ids.ts), and each point is a
// centre on the canvas, as the DAG's state keeps a position.
//
// - A block moves to its new position, and a stack that holds no block to the
//   new position of its box.
// - A stack with blocks, expanded or collapsed, moves its blocks by the
//   distance that its box moves.
// - While snapping is on, each position that a move gives rounds to the snap
//   size, so that the drag ends where change_position of blockr.graph keeps
//   each node.
// - A drag moves every node by the move of the node under the pointer, since
//   React Flow moves the node under the pointer by its drag threshold, 5 px,
//   more than the others where one of them is in a stack.
// - A move changes no stack.
//   A block that the user drops on the shape or the box of another stack
//   stays out of that stack, and the class's afterStep moves it off the
//   stack, one gap beside it (../plugin). A block that the user drags out of
//   its stack's shape or box stays in the stack, whose shape or box grows to
//   hold it.
//   A block changes its stack through a board action alone, such as Add to
//   stack.

import type { CommandCall, CoreApi, Json } from "@blockr/core";
import { boxOfBlock, merged, nodeChanges, shifted, shownBox, snapPoint, stackOf } from "../geometry/index.ts";
import type { Canvas, CanvasNode, Changes } from "../geometry/index.ts";
import type { Layout, Point } from "../state/index.ts";
import { objectOf } from "./ids.ts";

export const NO_MOVES: Changes = { positions: {}, points: {} };

// A node of the canvas, by its id in React Flow, with its box as the DAG shows
// it, or undefined where it has none.
function canvasNode(canvas: Canvas, node: string): CanvasNode | undefined {
  const object = objectOf(node);
  if (object === undefined) return undefined;
  if ("block" in object) {
    const box = boxOfBlock(canvas, object.block);
    return box === undefined ? undefined : { kind: "block", id: object.block, box, stack: stackOf(canvas.board).get(object.block) ?? null };
  }
  if (!("stack" in object)) return undefined;
  const box = shownBox(canvas, object.stack);
  return box === undefined ? undefined : { kind: "stack", id: object.stack, box, stack: object.stack };
}

// The centre of a node on the canvas: a block's position, or the centre of a
// stack's box as the DAG shows it, or undefined where it has none.
export function centreOf(canvas: Canvas, node: string): Point | undefined {
  const box = canvasNode(canvas, node)?.box;
  return box === undefined ? undefined : { x: box.x, y: box.y };
}

// The moves of the nodes given, each by the same distance, from where they sit
// on the canvas, each position rounded to the snap size while snapping is on.
export function movedBy(canvas: Canvas, nodes: Iterable<string>, dx: number, dy: number, layout: Layout): Changes {
  let changes = NO_MOVES;
  for (const id of nodes) {
    const node = canvasNode(canvas, id);
    if (node !== undefined) changes = merged(changes, nodeChanges(canvas, node, shifted(node.box, dx, dy)));
  }
  return layout.snap ? snapped(changes, layout.snap_size) : changes;
}

// The changes with each position rounded to the snap size.
function snapped(changes: Changes, size: number): Changes {
  const round = (points: Readonly<Record<string, Point>>) =>
    Object.fromEntries(Object.entries(points).map(([id, point]) => [id, snapPoint(point, size)]));
  return { positions: round(changes.positions), points: round(changes.points) };
}

// The moves of a drag of the nodes given, from where they sat as the drag
// started, by the distance that the node under the pointer has moved, from
// `from` to `to`.
export function dragMoves(start: Canvas, nodes: Iterable<string>, from: Point, to: Point, layout: Layout): Changes {
  return movedBy(start, nodes, to.x - from.x, to.y - from.y, layout);
}

// The moves of a press of an arrow key, after which React Flow has moved each
// node given to the centre given, by 5 px, or 20 px with Shift.
// While snapping is on, each node moves by the snap size instead, along the
// axis along which React Flow moved it, and its centre rounds.
// The DAG sets no snapping of React Flow's, since React Flow would round a
// node's top left corner rather than its centre, which moves the node along
// the other axis too.
export function keyMoves(canvas: Canvas, moved: ReadonlyMap<string, Point>, layout: Layout): Changes {
  const step = (by: number) => (Math.abs(by) < 1 ? 0 : Math.sign(by) * layout.snap_size);
  let changes: Changes = NO_MOVES;
  for (const [node, to] of moved) {
    const from = centreOf(canvas, node);
    if (from === undefined) continue;
    let [dx, dy] = [to.x - from.x, to.y - from.y];
    if (layout.snap) [dx, dy] = [step(dx), step(dy)];
    changes = merged(changes, movedBy(canvas, [node], dx, dy, layout));
  }
  return changes;
}

// The batch that ends a drag or a run of presses: the DAG's change_position
// with every block and every stack without blocks that moved, as one step.
// It is empty where nothing moved.
// It names the command by the Id that the caller's core.id() gives.
export function movesBatch(canvas: Canvas, moves: Changes, core: Pick<CoreApi, "id">): CommandCall[] {
  const positions = movedOnly(canvas.positions, moves.positions);
  const stacks = movedOnly(canvas.points, moves.points);
  if (Object.keys(positions).length === 0 && Object.keys(stacks).length === 0) return [];
  return [{ id: core.id("blockr.graph", "change_position"), args: { positions, stacks } }];
}

// The points of `moved` that differ from those of `from`, as JSON.
function movedOnly(from: Readonly<Record<string, Point>>, moved: Readonly<Record<string, Point>>): Record<string, Json> {
  const out: Record<string, Json> = {};
  for (const [id, point] of Object.entries(moved)) {
    const was = from[id];
    if (was?.x !== point.x || was.y !== point.y) out[id] = { x: point.x, y: point.y };
  }
  return out;
}
