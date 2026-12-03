// The four times the DAG makes room, each through the projection of
// ./project.ts, from targets of its own
// (https://github.com/BristolMyersSquibb/blockr/wiki/Rewrite-1.3.1#making-room):
//
// - Around a stack that collapses, each node's target closes up on it.
// - Around a stack that expands, each node's target is where it sits, and
//   the stack stays where it is, so that what lies in what the stack covers
//   moves out (../geometry).
// - For what Repulsion places, each node's target is where it sits, and what
//   the step adds stays where it starts, so that what lies within the gap of
//   it moves off it.
// - For the stacks that a step grew or formed, and for those in which it
//   left a block or another stack that they do not hold, each node's target
//   is where it sits, and each of those stacks stays where it is, so that
//   what lies in what the stack covers or within the gap of it moves off it.
//   The same holds for a block, or a stack that shows as one box, on which
//   a drag dropped a stack that shows as one box, or a block.
//
// Each gives the changes of the nodes that it moves: the positions of
// blocks, and of stacks that hold no block. Each stack moves as one, so that
// a stack moves aside as a block does. A collapsed stack, and a stack that
// holds no block, is one node of its box, whose blocks move with it by one
// distance. An expanded stack moves as one as the stack style has it:
// - Under bubble, it is a node for each of its blocks, the block's box with
//   the padding, and a node of the box of its head, which its bubble holds
//   (../shape). Those nodes move by one distance (./project.ts). So the nodes
//   around the stack keep the gap from the padding around its blocks and
//   from its head, rather than from its box.
// - Under hull, it is a node for each of its blocks, as under bubble, and a
//   node for each box that covers its hull, band by band (../geometry),
//   which move by one distance. So the nodes around the stack keep the gap
//   from its hull.
// - Under box, it is one node of its box, which holds its head.
// The blocks of an expanded stack that holds a block that the step adds
// move one by one instead, as blocks in no stack do, so that they make room
// for it.

import type { BlockId, BoardObject, StackId } from "@blockr/core";
import {
  canvasNodes,
  changed,
  coveredBoxes,
  expandedBox,
  merged,
  NO_CHANGES,
  nodeChanges,
  overlaps,
  padded,
  shifted,
  shownBox,
  STACK_PADDING,
  stackBoxAt,
  stackHead,
} from "../geometry/index.ts";
import type { Box, Canvas, CanvasNode, Changes } from "../geometry/index.ts";
import type { Point } from "../state/index.ts";
import { project } from "./project.ts";
import type { Body, Push } from "./project.ts";

// How far the moves of a collapse reach: σ of the bell, as a multiple of the
// furthest that the box's edge moves.
const SIGMA = 3;

// The least move that counts, in pixels, below which a node stays.
const LEAST = 0.5;

// Collapsing the stack: its box shrinks to its collapsed size, and each node
// around it gets a target that closes up on it.
// The target lies on the line from the stack's centre through the node,
// nearer the centre by a share of how far the box's edge moves along that
// line, exp(-s² / 2σ²). There s is how far the node sits beyond the expanded
// box's edge, and σ is three times the furthest that the box's edge moves,
// or the gap where that is more.
// The collapsed box stays where it is, and keeps what each node had.
export function closeUp(canvas: Canvas, stack: StackId, gap: number): Changes {
  const full = expandedBox(canvas, stack);
  if (full === undefined) return NO_CHANGES;
  const small = stackBoxAt(full);
  const nodes = roomNodes(canvas).filter((node) => node.stack !== stack);
  const spread = Math.max(gap, (SIGMA * Math.max(full.w - small.w, full.h - small.h)) / 2);
  const targets = nodes.map(({ box }): Point => {
    const [vx, vy] = [box.x - full.x, box.y - full.y];
    const length = Math.hypot(vx, vy);
    if (length === 0) return box;
    const [ux, uy] = [vx / length, vy / length];
    const edge = edgeAlong(full, ux, uy);
    const share = Math.exp(-(Math.max(0, length - edge) ** 2) / (2 * spread ** 2));
    const by = (edge - edgeAlong(small, ux, uy)) * share;
    return { x: box.x - ux * by, y: box.y - uy * by };
  });
  const bodies = [...nodes.map((node) => bodyOf(node)), fixedBox(small, "none")];
  return changesOf(canvas, nodes, project(bodies, [...targets, small], gap, canvas.style));
}

// Expanding the stack, whose blocks sit where they were in it: the stack
// stays where it is, and whatever lies in what it covers moves out, taking
// along the nodes in its way.
export function clearBox(canvas: Canvas, stack: StackId, gap: number): Changes {
  const covers = coveredBoxes(canvas, stack);
  if (covers.length === 0) return NO_CHANGES;
  const nodes = roomNodes(canvas).filter((node) => node.stack !== stack);
  const fixed = covers.map((box): Body => ({ ...box, holder: stack, asOne: true, fixed: "inside" }));
  const bodies = [...nodes.map((node) => bodyOf(node)), ...fixed];
  return changesOf(canvas, nodes, project(bodies, bodies, gap, canvas.style));
}

// What a step adds, which stays where it starts.
export interface Added {
  readonly blocks: ReadonlySet<BlockId>;
  readonly stacks: ReadonlySet<StackId>;
}

// Blocks and stacks, by their ids.
export interface Ids {
  readonly blocks: ReadonlySet<BlockId>;
  readonly stacks: ReadonlySet<StackId>;
}

// Making room for what a step adds, as Repulsion places it: what it adds
// stays where it starts, and so does each block that the same step moves, as
// where the assistant moves a block in the edit that adds another beside it,
// with the stack that holds it. The nodes within the gap of what the step
// adds move off it, a stack as one, so that a block that the step adds in
// the padding around a block of a stack moves the stack aside. Those around
// a block that the step moves keep what they had, since it takes the block's
// place as given.
// An expanded stack that holds a block that the step adds gives its blocks as
// nodes of their own, so that they make room for the block within the stack.
export function makeRoom(canvas: Canvas, added: Added, moved: ReadonlySet<BlockId>, gap: number): Changes {
  const holds = (stack: StackId, of: ReadonlySet<BlockId>) => (canvas.board.stacks[stack]?.blocks ?? []).some((block) => of.has(block));
  const split = new Set(Object.keys(canvas.board.stacks).filter((stack) => !canvas.collapsed.has(stack) && holds(stack, added.blocks)));
  const push = (node: RoomNode): Push | undefined => {
    const stack = asStack(node);
    if (stack !== null) {
      if (added.stacks.has(stack) || holds(stack, added.blocks)) return "all";
      return holds(stack, moved) ? "none" : undefined;
    }
    if (added.blocks.has(node.id)) return "all";
    return moved.has(node.id) ? "none" : undefined;
  };
  return pushing(canvas, roomNodes(canvas, split), push, gap);
}

// Making room around the blocks and the stacks that `around` names, once the
// DAG has placed what the step adds: each of them stays where it is, as a
// stack that expands does, and the nodes that lie in it or within the gap of
// it move off it, each stack as one. The stacks are those that a step grew
// or formed, and those that a step left a block or another stack on. The
// blocks are those on which a drag dropped a collapsed stack, or a stack
// that holds no block (../plugin).
// The blocks and the stacks that `kept` names stay where they are, with the
// stacks that hold them, and keep what they had, as what the step adds or
// moves does under Repulsion.
// It moves nothing where no node lies in one of them or within the gap of
// it, by more than the least move that counts.
export function clearAround(canvas: Canvas, around: Ids, kept: Ids, gap: number): Changes {
  const nodes = roomNodes(canvas);
  const holds = (stack: StackId) => (canvas.board.stacks[stack]?.blocks ?? []).some((block) => kept.blocks.has(block));
  const push = (node: RoomNode): Push | undefined => {
    const stack = asStack(node);
    if (stack === null) {
      if (around.blocks.has(node.id)) return "all";
      return kept.blocks.has(node.id) ? "none" : undefined;
    }
    if (around.stacks.has(stack)) return "all";
    return kept.stacks.has(stack) || holds(stack) ? "none" : undefined;
  };
  const fixed = nodes.filter((node) => push(node) === "all").map((node) => node.box);
  const crowded = nodes.some((node) => push(node) === undefined && fixed.some((box) => overlaps(node.box, box, gap - LEAST)));
  return crowded ? pushing(canvas, nodes, push, gap) : NO_CHANGES;
}

// Making room around each of the blocks and the stacks in turn, in the order
// given, as clearAround() does around one, on the canvas that the turns
// before leave. So a stack that lies in what another covers moves out of it,
// which making room around both at once would not do, since it holds both
// where they are.
export function clearEach(
  canvas: Canvas,
  around: readonly Extract<BoardObject, { block: BlockId } | { stack: StackId }>[],
  kept: Ids,
  gap: number,
): Changes {
  return around.reduce((done, object) => {
    const one: Ids = "block" in object ? { blocks: new Set([object.block]), stacks: new Set() } : { blocks: new Set(), stacks: new Set([object.stack]) };
    return merged(done, clearAround(changed(canvas, done), one, kept, gap));
  }, NO_CHANGES);
}

// The changes of the nodes that move as the fixed nodes push them, from
// where each sits, each fixed node pushing as `push` gives.
function pushing(canvas: Canvas, nodes: readonly RoomNode[], push: (node: RoomNode) => Push | undefined, gap: number): Changes {
  const bodies = nodes.map((node) => bodyOf(node, push(node)));
  return changesOf(canvas, nodes, project(bodies, bodies, gap, canvas.style), (i) => bodies[i]?.fixed !== undefined);
}

// A node that making room moves: a node that the DAG shows, the box of an
// expanded stack under the stack style box, with its head, or under bubble
// and hull the box of a block of an expanded stack that moves as one, with
// the padding, where `asOne` holds, or another box that the stack covers.
type RoomNode = (CanvasNode & { readonly asOne: boolean }) | PartNode;

// A box that an expanded stack covers besides the boxes of its blocks, which
// moves as one with the stack's blocks and sets no position itself: under
// the stack style bubble, the box of the stack's head, and under hull, each
// box that covers its hull.
interface PartNode {
  readonly kind: "part";
  readonly id: StackId;
  readonly box: Box;
  readonly stack: StackId;
  readonly asOne: true;
}

// The stack that the node moves as one with: the stack of a stack's node, of
// the box of one of its blocks or of another box that it covers, or null
// for a block that moves on its own.
function asStack(node: RoomNode): StackId | null {
  if (node.kind === "stack") return node.id;
  return node.asOne ? node.stack : null;
}

// The nodes that making room moves, each in the order that the board holds
// it: each block in no stack, each collapsed stack and each stack that holds
// no block as one node of its box, and each expanded stack as the stack
// style has it. Under bubble, each block of the stack is a node of the
// block's box with the padding, and its head a node of its box, and those
// nodes move as one. Under hull, each block is such a node, and each box
// that covers its hull a node, and those nodes move as one. Under box, the
// stack is one node of its box, which holds its head. An expanded stack that
// `split` names gives its blocks as nodes of their own instead, as the DAG
// shows them, which move one by one, and nothing else, since the DAG places
// its head and its hull anew once they have moved.
function roomNodes(canvas: Canvas, split: ReadonlySet<StackId> = new Set()): RoomNode[] {
  const whole = (stack: StackId) => canvas.style === "box" && !split.has(stack);
  const blocks = canvasNodes(canvas).flatMap((node): RoomNode[] => {
    if (node.kind !== "block") return [];
    if (node.stack === null || split.has(node.stack)) return [{ ...node, asOne: false }];
    return whole(node.stack) ? [] : [{ ...node, box: padded(node.box, STACK_PADDING), asOne: true }];
  });
  const parts = Object.keys(canvas.board.stacks).flatMap((stack): RoomNode[] => {
    const head = canvas.style === "box" || split.has(stack) ? undefined : stackHead(canvas, stack);
    if (head === undefined) return [];
    const boxes = canvas.style === "hull" ? coveredBoxes(canvas, stack) : [head.box];
    return boxes.map((box) => ({ kind: "part", id: stack, box, stack, asOne: true }));
  });
  const stacks = Object.keys(canvas.board.stacks).flatMap((stack): RoomNode[] => {
    const expanded = !canvas.collapsed.has(stack) && canvas.points[stack] === undefined;
    if (expanded && !whole(stack)) return [];
    const box = shownBox(canvas, stack);
    return box === undefined ? [] : [{ kind: "stack", id: stack, box, stack, asOne: false }];
  });
  return [...blocks, ...parts, ...stacks];
}

function bodyOf(node: RoomNode, fixed?: Push): Body {
  const holder = node.kind === "stack" ? null : node.stack;
  return { ...node.box, holder, ...(node.asOne ? { asOne: true } : {}), ...(fixed === undefined ? {} : { fixed }) };
}

function fixedBox(box: Box, push: Push): Body {
  return { ...box, holder: null, fixed: push };
}

// The changes of the nodes that the places move, in the order of the nodes,
// but for those that `skip` names by their index. The blocks of a stack that
// moves as one all move as its first block moves, which they move with, and
// the other boxes that it covers set no position.
function changesOf(canvas: Canvas, nodes: readonly RoomNode[], places: readonly Point[], skip?: (i: number) => boolean): Changes {
  const positions: Record<BlockId, Point> = {};
  const points: Record<StackId, Point> = {};
  const moves = new Map<StackId, Point>();
  for (const [i, node] of nodes.entries()) {
    const place = places[i];
    if (place === undefined || skip?.(i) === true) continue;
    const stack = node.kind === "stack" ? null : asStack(node);
    const first = stack === null ? undefined : moves.get(stack);
    const [dx, dy] = first === undefined ? [place.x - node.box.x, place.y - node.box.y] : [first.x, first.y];
    if (stack !== null && first === undefined) moves.set(stack, { x: dx, y: dy });
    if (node.kind === "part" || Math.hypot(dx, dy) < LEAST) continue;
    const changes = nodeChanges(canvas, node, shifted(node.box, dx, dy));
    Object.assign(positions, changes.positions);
    Object.assign(points, changes.points);
  }
  return { positions, points };
}

// How far it is from a box's centre to its edge, along the direction of the
// unit vector (ux, uy).
function edgeAlong(box: Box, ux: number, uy: number): number {
  const across = Math.abs(ux) > 1e-9 ? box.w / 2 / Math.abs(ux) : Infinity;
  const down = Math.abs(uy) > 1e-9 ? box.h / 2 / Math.abs(uy) : Infinity;
  return Math.min(across, down);
}
