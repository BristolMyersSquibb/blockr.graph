// Where the board's blocks and stacks sit on the canvas, as the DAG's state
// gives it, and the nodes that the DAG shows there, each with its box
// (https://github.com/BristolMyersSquibb/blockr/wiki/Rewrite-1.3.2#nodes).
// Placing, making room and laying out all work from these boxes.
//
// - A block's node is its block icon with its name below it, centred at the
//   block's position.
// - An expanded stack has a head: the row with the stack's name and a
//   chevron, which is the button that collapses the stack, at the top of the
//   stack, which the stack covers.
// - How the DAG draws an expanded stack depends on the layout's stack_style
//   (../shape):
//   - Under bubble, it draws a rounded shape that holds each of the stack's
//     blocks with STACK_PADDING around it, and its head, which sits above
//     its topmost block.
//   - Under hull, it draws the convex hull of the stack's blocks and its
//     head, grown by STACK_PADDING with round corners. The head sits above
//     the topmost block, as under bubble.
//   - Under box, it draws the stack's box, which fits its blocks with
//     STACK_PADDING around them and its head, which sits at the box's top
//     right corner.
//   The stack's box fits what the DAG draws.
// - Placing and making room keep the nodes that the stack does not hold out
//   of what the stack covers: under bubble, the boxes of its blocks with
//   that padding and the box of its head; under hull, the boxes that cover
//   its hull, band by band; and under box, its box.
// - A collapsed stack shows as a box of its own size, centred where its
//   expanded box is, and its blocks hide.
// - A stack that holds no block shows as a box of the same size, centred at
//   its position.

import type { BlockId, Board, StackId } from "@blockr/core";
import { isCollapse } from "../state/index.ts";
import type { GraphState, Layout, Point } from "../state/index.ts";
import { bounds, padded } from "./box.ts";
import type { Box } from "./box.ts";
import { grownHull, slices } from "./hull.ts";
import { BLOCK_HEIGHT, blockWidth, HEAD_HEIGHT, HEAD_INDENT, HEAD_MARGIN, headWidth, STACK_HEIGHT, STACK_PADDING, STACK_WIDTH } from "./sizes.ts";

// The board with where its blocks and stacks sit.
export interface Canvas {
  readonly board: Board;
  // The positions of blocks, which may lack some blocks of the board and
  // hold some that the board lacks.
  readonly positions: Readonly<Record<BlockId, Point>>;
  // The positions of the stacks of the board that hold no block.
  readonly points: Readonly<Record<StackId, Point>>;
  // The stacks of the board with blocks that the DAG shows collapsed.
  readonly collapsed: ReadonlySet<StackId>;
  // How the DAG draws a stack that shows its blocks, as the layout has it.
  readonly style: Layout["stack_style"];
}

// The canvas of the board, from the DAG's state on it.
// An entry in `stacks` counts only where the board holds its stack, and only
// where it fits it: a position for a stack that holds no block, and a
// collapse for one with blocks.
export function canvasOf(board: Board, state: GraphState): Canvas {
  const points: Record<StackId, Point> = {};
  const collapsed = new Set<StackId>();
  for (const [id, entry] of Object.entries(state.stacks)) {
    const stack = board.stacks[id];
    if (stack === undefined) continue;
    if (isCollapse(entry)) {
      if (stack.blocks.length > 0) collapsed.add(id);
    } else if (stack.blocks.length === 0) {
      points[id] = entry;
    }
  }
  return { board, positions: state.positions, points, collapsed, style: state.layout.stack_style };
}

// The stack that holds each block, by the block's id.
export function stackOf(board: Board): ReadonlyMap<BlockId, StackId> {
  const held = new Map<BlockId, StackId>();
  for (const [id, stack] of Object.entries(board.stacks)) {
    for (const block of stack.blocks) if (!held.has(block)) held.set(block, id);
  }
  return held;
}

// The box of a block's node, centred at the point.
export function blockBox(point: Point, name: string): Box {
  return { x: point.x, y: point.y, w: blockWidth(name), h: BLOCK_HEIGHT };
}

// The box of a collapsed stack or of a stack that holds no block, centred
// at the point.
export function stackBoxAt(point: Point): Box {
  return { x: point.x, y: point.y, w: STACK_WIDTH, h: STACK_HEIGHT };
}

// The box of a block of the board where the canvas places it, or undefined
// where it has no position.
export function boxOfBlock(canvas: Canvas, block: BlockId): Box | undefined {
  const point = canvas.positions[block];
  const name = canvas.board.blocks[block]?.name;
  return point === undefined || name === undefined ? undefined : blockBox(point, name);
}

// The box of a stack with blocks, expanded: the box around what it covers,
// its blocks with STACK_PADDING around them and its head, or undefined where
// none of its blocks has a position.
export function expandedBox(canvas: Canvas, stack: StackId): Box | undefined {
  return bounds(coveredBoxes(canvas, stack));
}

// The head of an expanded stack, from the boxes of its blocks and its name:
// the row with the stack's name and a chevron, which is the button that
// collapses the stack (./sizes.ts).
// - Its `row` is where the DAG draws the head. It sits on the top edge of
//   the box that the head sits on: under the stack style box, the box around
//   the blocks with STACK_PADDING, and under bubble and hull, that padding
//   around the topmost block, of two as high the leftmost. Under box, it
//   ends HEAD_INDENT within that box's right edge, and under bubble and
//   hull, it starts HEAD_INDENT within that box's left edge. It is as wide
//   as the name and the chevron take.
// - Its `box` is what the head adds to what the stack covers: the row with
//   HEAD_MARGIN around it, which the stack's bubble, hull or box holds.
export interface Head {
  readonly row: Box;
  readonly box: Box;
}

export function headOf(style: Layout["stack_style"], blocks: readonly Box[], name: string): Head | undefined {
  const on = style === "box" ? bounds(blocks) : topmost(blocks);
  if (on === undefined) return undefined;
  const padding = padded(on, STACK_PADDING);
  const w = headWidth(name);
  const x = style === "box" ? padding.x + padding.w / 2 - HEAD_INDENT - w / 2 : padding.x - padding.w / 2 + HEAD_INDENT + w / 2;
  const row = { x, y: padding.y - padding.h / 2 - HEAD_HEIGHT / 2, w, h: HEAD_HEIGHT };
  return { row, box: padded(row, HEAD_MARGIN) };
}

// The topmost of the boxes, of two as high the leftmost, or undefined for
// none.
function topmost(boxes: readonly Box[]): Box | undefined {
  const top = (box: Box) => box.y - box.h / 2;
  const left = (box: Box) => box.x - box.w / 2;
  return [...boxes].sort((a, b) => top(a) - top(b) || left(a) - left(b))[0];
}

// The height of the bands in which boxes cover a stack's hull.
const HULL_BAND = 10;

// How many corners a hull's round corner takes for each quarter turn.
const HULL_STEPS = 4;

// What an expanded stack covers, from the boxes of the blocks given and the
// stack's name, as boxes. The nodes that the stack does not hold keep out of
// them.
// - Under the stack style bubble, it covers the box of each block with
//   STACK_PADDING around it, and the box of its head. The stack's bubble
//   holds these boxes, and bends around everything else.
// - Under hull, it covers the boxes that cover its hull, one for each band
//   of HULL_BAND px down the canvas, as wide as the hull is within its band.
//   So the boxes reach past the hull only where its edges slant, by less
//   than a band.
// - Under box, it covers the box around all the blocks with that padding and
//   the box of its head, which is the stack's box.
export function covered(style: Layout["stack_style"], blocks: readonly Box[], name: string): Box[] {
  const head = headOf(style, blocks, name);
  if (style === "hull") return slices(hullOf(blocks, head), HULL_BAND);
  const boxes = [...blocks.map((box) => padded(box, STACK_PADDING)), ...(head === undefined ? [] : [head.box])];
  if (style === "bubble") return boxes;
  const box = bounds(boxes);
  return box === undefined ? [] : [box];
}

// The hull of an expanded stack under the stack style hull, from the boxes of
// its blocks and its head, as the corners of a polygon: the convex hull of
// the corners of the blocks' boxes and of the line along the middle of the
// head's row, grown by STACK_PADDING with round corners. So it keeps
// STACK_PADDING around each block, and HEAD_MARGIN around the head's row, as
// the line runs HEAD_MARGIN short of either end of the row.
export function hullOf(blocks: readonly Box[], head: Head | undefined): Point[] {
  const corners = blocks.flatMap((box) => [
    { x: box.x - box.w / 2, y: box.y - box.h / 2 },
    { x: box.x + box.w / 2, y: box.y - box.h / 2 },
    { x: box.x + box.w / 2, y: box.y + box.h / 2 },
    { x: box.x - box.w / 2, y: box.y + box.h / 2 },
  ]);
  const inset = STACK_PADDING - HEAD_MARGIN;
  const line =
    head === undefined
      ? []
      : [
          { x: head.row.x - head.row.w / 2 + inset, y: head.row.y },
          { x: head.row.x + head.row.w / 2 - inset, y: head.row.y },
        ];
  return grownHull([...corners, ...line], STACK_PADDING, HULL_STEPS);
}

// The boxes of the stack's blocks that have a position.
export function blockBoxes(canvas: Canvas, stack: StackId): Box[] {
  return (canvas.board.stacks[stack]?.blocks ?? []).flatMap((block) => boxOfBlock(canvas, block) ?? []);
}

// What the stack covers where it shows expanded, from its blocks that have a
// position, as the canvas's stack style has it.
export function coveredBoxes(canvas: Canvas, stack: StackId): Box[] {
  return covered(canvas.style, blockBoxes(canvas, stack), canvas.board.stacks[stack]?.name ?? "");
}

// The head of the stack where it shows expanded, as the canvas's stack style
// places it, or undefined where the stack is collapsed, holds no block, or
// none of its blocks has a position.
export function stackHead(canvas: Canvas, stack: StackId): Head | undefined {
  if (canvas.collapsed.has(stack) || canvas.points[stack] !== undefined) return undefined;
  return headOf(canvas.style, blockBoxes(canvas, stack), canvas.board.stacks[stack]?.name ?? "");
}

// The box of a stack as the DAG shows it: the box of a collapsed stack,
// centred where its expanded box is, the expanded box of a stack with
// blocks, or the box at the position of a stack that holds no block.
// It is undefined where the stack has nowhere to show.
export function shownBox(canvas: Canvas, stack: StackId): Box | undefined {
  const point = canvas.points[stack];
  if (point !== undefined) return stackBoxAt(point);
  const box = expandedBox(canvas, stack);
  return box === undefined || !canvas.collapsed.has(stack) ? box : stackBoxAt(box);
}

// A node that the DAG shows: a block in no stack or in an expanded stack, or
// a stack that shows as one box, collapsed or holding no block.
export interface CanvasNode {
  readonly kind: "block" | "stack";
  // The id of the block or of the stack.
  readonly id: string;
  readonly box: Box;
  // For a block, the stack that holds it, whose box holds its node, or null
  // for none. For a stack, the stack itself.
  readonly stack: StackId | null;
}

// The nodes that the DAG shows, blocks first, each in the order that the
// board holds them, then stacks: every block with a position but those of
// collapsed stacks, each collapsed stack whose blocks have positions, and
// each stack that holds no block and has a position.
export function canvasNodes(canvas: Canvas): CanvasNode[] {
  const held = stackOf(canvas.board);
  const nodes: CanvasNode[] = [];
  for (const block of Object.keys(canvas.board.blocks)) {
    const stack = held.get(block) ?? null;
    const box = boxOfBlock(canvas, block);
    if (box === undefined || (stack !== null && canvas.collapsed.has(stack))) continue;
    nodes.push({ kind: "block", id: block, box, stack });
  }
  for (const stack of Object.keys(canvas.board.stacks)) {
    if (!canvas.collapsed.has(stack) && canvas.points[stack] === undefined) continue;
    const box = shownBox(canvas, stack);
    if (box !== undefined) nodes.push({ kind: "stack", id: stack, box, stack });
  }
  return nodes;
}

// What moving nodes sets: the positions of blocks, and of stacks that hold no
// block.
export interface Changes {
  readonly positions: Readonly<Record<BlockId, Point>>;
  readonly points: Readonly<Record<StackId, Point>>;
}

// The changes that move nothing.
export const NO_CHANGES: Changes = { positions: {}, points: {} };

// The positions that moving the node to the box sets: the block's, or for a
// stack with blocks, collapsed or expanded, those of its blocks, which move
// with it by one distance, or for a stack that holds no block, its own.
export function nodeChanges(canvas: Canvas, node: CanvasNode, box: Box): Changes {
  const point = { x: box.x, y: box.y };
  if (node.kind === "block") return { positions: { [node.id]: point }, points: {} };
  if (canvas.points[node.id] !== undefined) return { positions: {}, points: { [node.id]: point } };
  const [dx, dy] = [box.x - node.box.x, box.y - node.box.y];
  const positions: Record<BlockId, Point> = {};
  for (const block of canvas.board.stacks[node.id]?.blocks ?? []) {
    const point = canvas.positions[block];
    if (point !== undefined) positions[block] = { x: point.x + dx, y: point.y + dy };
  }
  return { positions, points: {} };
}

// The canvas with the changes made.
export function changed(canvas: Canvas, changes: Changes): Canvas {
  return {
    ...canvas,
    positions: { ...canvas.positions, ...changes.positions },
    points: { ...canvas.points, ...changes.points },
  };
}

// The changes of both, those of `later` winning.
export function merged(first: Changes, later: Changes): Changes {
  return { positions: { ...first.positions, ...later.positions }, points: { ...first.points, ...later.points } };
}
