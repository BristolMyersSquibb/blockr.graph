// The nodes and the edges that React Flow draws, made from the board, the
// DAG's state and what the user is doing on the canvas, on every change
// (https://github.com/BristolMyersSquibb/blockr/wiki/Rewrite-1.3.2#the-canvas).
// It reads nothing on the page.
//
// - A block is a node centred at its position, whose box holds its block
//   icon and its name below it, of the nominal size from which the DAG
//   places blocks (../geometry). A block without a position gets no node.
// - A stack is a group node behind its blocks: its box fits its blocks and
//   its head, and each of its blocks gives React Flow its position relative
//   to the box's top left corner, as React Flow takes the position of a node
//   with a parentId. Under the stack styles bubble and hull, the node draws
//   the stack's shape within the box, a bubble or a hull (../shape), which
//   alone takes the pointer. Under box, it draws the box. A collapsed stack, and a stack that holds no
//   block, is a node of the box that holds its name and the number of its
//   blocks, and the blocks of a collapsed stack get no node.
// - An expanded stack's node gives where its head sits on the canvas, as the
//   stack style places it (../geometry): the stack's name with a chevron
//   right after it, which is the button that collapses the stack. React
//   Flow draws a link that ends at a block of a stack above the stack's
//   node, so the node draws the head in a layer above the links instead
//   (./nodes.tsx).
// - A link is an edge from the result of the block that it comes from into
//   the handle of the input that it feeds, or into its own handle on a
//   variadic block. A link between a block of a collapsed stack and a block
//   outside it ends on the stack's box, and one between two blocks of a
//   collapsed stack hides with them.
// - Each handle sits on the side of the block icon that faces the node at the
//   other end of its link, so that a link leaves and enters the block icons
//   on the sides that face each other. A result with several links shows on
//   each side that one of them uses. A handle that no link uses sits on the
//   side that the layout's direction gives. Several handles on one side
//   spread along it, the inputs in the order of the class's inputs, those of
//   a variadic block in the order of their links with the placeholder of its
//   next place last, and then the result.
//   A handle on the bottom sits below the block's name. Handles on the right
//   side of the block icon stay above the status dot on its lower right
//   corner.
// - The handles of a side stay on the block icon: where more share a side
//   than fit at full distance, they crowd it, closer together, overlapping
//   where they must. A crowded side spreads out at full distance while the
//   pointer is over one of its handles, past the block icon's ends, and its
//   links follow.
// - Each node gives React Flow its handles, with where each sits, so that
//   React Flow measures none of them, and an edge ends where its handle sits
//   on the first frame.

import type { BlockId, BlockRegistry, Board, LinkId, RegistryEntry, RegistryId, StackId } from "@blockr/core";
import { Position } from "../flow/index.ts";
import type { Edge, Node, NodeHandle } from "../flow/index.ts";
import { BLOCK_HEIGHT, BLOCK_ICON, blockWidth, NO_CHANGES, shownBox, stackHead, stackOf } from "../geometry/index.ts";
import type { Box, Canvas, Changes } from "../geometry/index.ts";
import { shapePath, stackShape } from "../shape/index.ts";
import type { Layout, Point } from "../state/index.ts";
import { blockNode, linkEdge, stackNode } from "./ids.ts";

export type Side = "top" | "right" | "bottom" | "left";

// The width and the height of a handle.
export const HANDLE = 8;

// The distance between the middles of two handles on one side, where they fit
// on the block icon at it, and on a crowded side that spreads out.
export const HANDLE_STEP = 12;

// How far the status dot reaches into the block icon from the block icon's
// lower right corner, along the block icon's right side: core draws the dot
// 8 px across, with an edge of 2 px around it, and the DAG places it 2 px out
// of the corner.
const DOT_REACH = 8;

// How far a handle reaches from its middle while the pointer is over it, as
// the DAG's stylesheet grows it to 1.5 times its size.
const GROWN = (HANDLE * 1.5) / 2;

// How far from the block icon's lower right corner the middle of a handle on
// the block icon's right side stays, so that no handle touches the status dot,
// even while the pointer is over it. The handles on the bottom sit below the
// block's name, far from the dot.
const DOT_ROOM = DOT_REACH + GROWN;

// The id of the placeholder handle of a variadic block's next place.
export const NEXT = "next";

// The input that a class whose inputs are these names takes any number of
// links into, as R names the dots.
const DOTS = "...";

// A handle of a node.
export interface HandleSpec {
  readonly id: string;
  readonly type: "source" | "target";
  readonly side: Side;
  // Where the handle's box starts, relative to the node's top left corner.
  readonly x: number;
  readonly y: number;
  // What the handle is: its input's name, as "data", the place of a link into
  // a variadic block that has no name, as "Input 2", "Next input" for the
  // placeholder of a variadic block's next place, or "Result".
  readonly name: string;
  // What its tooltip says: its name, with the block that the link that feeds
  // it comes from, as "data, from Filter".
  readonly label: string;
  // The link that feeds the input, where one does.
  readonly link?: LinkId;
  // The input that a link dropped on it feeds: an input's name, or "" for the
  // next place of a variadic block. Undefined for a handle that takes no new
  // link, as a result does, or a place that a link holds.
  readonly input?: string;
  // Whether a link may start or end at it.
  readonly connectable: boolean;
  // Whether the handles of its side sit closer than HANDLE_STEP, as where
  // more of them share the side than fit on the block icon at that distance.
  // Such a side spreads out while the pointer is over one of its handles.
  readonly crowded: boolean;
}

export interface BlockData extends Record<string, unknown> {
  readonly kind: "block";
  readonly block: BlockId;
  readonly name: string;
  // The registry id of the block's class, of which the node draws core's block
  // icon.
  readonly registryId: RegistryId;
  readonly handles: readonly HandleSpec[];
}

export interface StackData extends Record<string, unknown> {
  readonly kind: "stack";
  readonly stack: StackId;
  readonly name: string;
  // The colour that core keeps on the stack, or null for none.
  readonly color: string | null;
  // The number of its blocks.
  readonly count: number;
  // Whether it shows as a shape around its blocks, as a collapsed stack, or
  // as a stack that holds no block.
  readonly shows: "expanded" | "collapsed" | "empty";
  readonly handles: readonly HandleSpec[];
  // The SVG path of the shape of an expanded stack, from the top left corner
  // of its box, or "" for a stack that shows no shape.
  readonly shape: string;
  // Where the row of the head of an expanded stack starts on the canvas, at
  // its top left corner, how wide the row is, and to which end of the row the
  // head keeps, or null for a stack that shows no head. The head is as wide
  // as its name and its chevron, which the row's width estimates, and keeps
  // to the end of the row that the stack style gives: the right end under
  // box, at the box's top right corner, and the left end under bubble and
  // hull.
  readonly head: { readonly x: number; readonly y: number; readonly width: number; readonly end: "left" | "right" } | null;
  // How the DAG draws the stack where it shows expanded, as the layout's
  // stack style has it.
  readonly style: Layout["stack_style"];
}

export interface LinkData extends Record<string, unknown> {
  readonly link: LinkId;
  // The name of the input that the link feeds, which shows on the edge while
  // the pointer is over it.
  readonly label: string;
}

export type BlockNode = Node<BlockData, "block">;
export type StackNode = Node<StackData, "stack">;
export type GraphNode = BlockNode | StackNode;
export type GraphEdge = Edge<LinkData, "link">;

export interface Elements {
  readonly nodes: GraphNode[];
  readonly edges: GraphEdge[];
}

export interface Drawing {
  // The board with where its blocks and stacks sit, with the moves of a drag
  // or of the arrow keys that the DAG has not run as a command yet.
  readonly canvas: Canvas;
  readonly registry: BlockRegistry;
  readonly layout: Layout;
  // The nodes and the edges that are selected, by their ids (./ids.ts).
  readonly selected: ReadonlySet<string>;
  // The link whose edge shows as it does while the pointer is over it, as
  // while the pointer is over the handle of the input that it feeds.
  readonly hovered: LinkId | null;
  // Whether the board lock is on, under which no link starts at a handle.
  readonly locked: boolean;
  // The side of a node, by the node's id, whose crowded handles spread out,
  // as while the pointer is over one of them, or null for none.
  readonly spread: { readonly node: string; readonly side: Side } | null;
  // What the drag that goes on moves, which the shapes of stacks do not keep
  // clear of, or nothing where no drag goes on.
  readonly dragging?: Changes;
}

// Where a block shows: in its own node, centred at its position, or in the
// box of its collapsed stack.
interface Shown {
  readonly node: string;
  readonly centre: Point;
}

// A link that the DAG draws, with the sides on which it leaves and enters
// its nodes.
interface DrawnLink {
  readonly id: LinkId;
  readonly from: Shown;
  readonly to: Shown;
  readonly out: Side;
  readonly in: Side;
}

export function elementsOf(drawing: Drawing): Elements {
  const { canvas, registry, layout, selected, hovered, locked, spread, dragging = NO_CHANGES } = drawing;
  const { board } = canvas;
  const held = stackOf(board);
  const boxes = new Map<StackId, Box>();
  for (const stack of Object.keys(board.stacks)) {
    const box = shownBox(canvas, stack);
    if (box !== undefined) boxes.set(stack, whole(box));
  }

  const shown = (block: BlockId): Shown | undefined => {
    const point = canvas.positions[block];
    if (point === undefined || board.blocks[block] === undefined) return undefined;
    const stack = held.get(block);
    if (stack === undefined || !canvas.collapsed.has(stack)) return { node: blockNode(block), centre: point };
    const box = boxes.get(stack);
    return box === undefined ? undefined : { node: stackNode(stack), centre: { x: box.x, y: box.y } };
  };

  const links: DrawnLink[] = [];
  for (const [id, link] of Object.entries(board.links)) {
    const from = shown(link.from);
    const to = shown(link.to);
    if (from === undefined || to === undefined || from.node === to.node) continue;
    links.push({ id, from, to, out: sideTowards(from.centre, to.centre), in: sideTowards(to.centre, from.centre) });
  }
  const byId = new Map(links.map((link) => [link.id, link]));

  // The stacks come after the blocks, so that the first Tab from the canvas
  // reaches a block. React Flow 13 draws a stack's box behind its blocks in
  // any order.
  const stackNodes: GraphNode[] = [];
  for (const [id, stack] of Object.entries(board.stacks)) {
    const box = boxes.get(id);
    if (box === undefined) continue;
    const shows = stack.blocks.length === 0 ? "empty" : canvas.collapsed.has(id) ? "collapsed" : "expanded";
    const handles = shows === "collapsed" ? stackHandles(box, links, stackNode(id)) : [];
    const corner = { x: box.x - box.w / 2, y: box.y - box.h / 2 };
    const shape = shows === "expanded" ? stackShape(canvas, id, dragging) : undefined;
    const head = shows === "expanded" ? stackHead(canvas, id)?.row : undefined;
    stackNodes.push({
      id: stackNode(id),
      type: "stack",
      position: { x: box.x, y: box.y },
      width: box.w,
      height: box.h,
      measured: { width: box.w, height: box.h },
      handles: handles.map(nodeHandle),
      selected: selected.has(stackNode(id)),
      ...(shape === undefined ? {} : { style: { pointerEvents: "none" } }),
      data: {
        kind: "stack",
        stack: id,
        name: stack.name,
        color: stack.color,
        count: stack.blocks.length,
        shows,
        handles,
        shape: shape === undefined ? "" : shapePath(shape, corner),
        head: head === undefined ? null : { x: head.x - head.w / 2, y: head.y - head.h / 2, width: head.w, end: canvas.style === "box" ? "right" : "left" },
        style: canvas.style,
      },
    });
  }

  const nodes: GraphNode[] = [];
  for (const [id, block] of Object.entries(board.blocks)) {
    const point = canvas.positions[id];
    const stack = held.get(id);
    if (point === undefined || (stack !== undefined && canvas.collapsed.has(stack))) continue;
    const entry = registry.get(block.registry_id);
    const width = blockWidth(block.name);
    const spreading = spread?.node === blockNode(id) ? spread.side : null;
    const handles = blockHandles({ board, id, entry, width, layout, links, byId, locked, spreading });
    const parent = stack === undefined ? undefined : boxes.get(stack);
    nodes.push({
      id: blockNode(id),
      type: "block",
      position: parent === undefined ? point : { x: point.x - (parent.x - parent.w / 2), y: point.y - (parent.y - parent.h / 2) },
      ...(parent === undefined || stack === undefined ? {} : { parentId: stackNode(stack) }),
      width,
      height: BLOCK_HEIGHT,
      measured: { width, height: BLOCK_HEIGHT },
      handles: handles.map(nodeHandle),
      selected: selected.has(blockNode(id)),
      data: { kind: "block", block: id, name: block.name, registryId: block.registry_id, handles },
    });
  }

  nodes.push(...stackNodes);

  const edges: GraphEdge[] = links.map((link) => {
    const { input } = board.links[link.id] ?? { input: "" };
    const target = link.to.node.startsWith("b:") ? inputHandle(board, link.id) : `in-${link.in}`;
    return {
      id: linkEdge(link.id),
      type: "link",
      source: link.from.node,
      target: link.to.node,
      sourceHandle: `out-${link.out}`,
      targetHandle: target,
      selected: selected.has(linkEdge(link.id)),
      ...(hovered === link.id ? { className: "blockr-graph-hovered" } : {}),
      data: { link: link.id, label: input === "" ? placeLabel(board, link.id) : input },
    };
  });

  return { nodes, edges };
}

// The box with its width and its height rounded up to whole pixels, around
// the same centre. React Flow measures a node's element in whole pixels, and
// places the blocks of a stack from the top left corner of the stack's box as
// it measures it, so the DAG draws the box at that size.
function whole(box: Box): Box {
  return { ...box, w: Math.ceil(box.w), h: Math.ceil(box.h) };
}

// The side of a node centred at `from` that faces a node centred at `to`:
// left or right where they sit further apart across than along, and top or
// bottom otherwise.
export function sideTowards(from: Point, to: Point): Side {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? "right" : "left";
  return dy > 0 ? "bottom" : "top";
}

// The side of an input, and of a result, that no link uses: from top to
// bottom, an input on top of the block icon and the result below it, and from
// left to right, an input on the block icon's left and the result on its
// right.
function idleSide(layout: Layout, type: "source" | "target"): Side {
  if (layout.direction === "TB") return type === "target" ? "top" : "bottom";
  return type === "target" ? "left" : "right";
}

// Whether a class takes any number of links into its one input.
export function isVariadic(entry: RegistryEntry | undefined): boolean {
  return entry?.inputs.length === 1 && entry.inputs[0] === DOTS;
}

// The id of the handle that a link enters on a block: its input's, or its
// own on a variadic block.
function inputHandle(board: Board, link: LinkId): string {
  return `in:${board.links[link]?.input ?? ""}#${link}`;
}

// The label of a link into a variadic block that has no name: its place
// among the links into the block, as "Input 2".
function placeLabel(board: Board, link: LinkId): string {
  const to = board.links[link]?.to;
  const into = Object.entries(board.links).filter(([, other]) => other.to === to);
  return `Input ${String(into.findIndex(([id]) => id === link) + 1)}`;
}

// What blockHandles() needs to know of a block and the links drawn.
interface BlockArgs {
  readonly board: Board;
  readonly id: BlockId;
  readonly entry: RegistryEntry | undefined;
  readonly width: number;
  readonly layout: Layout;
  readonly links: readonly DrawnLink[];
  readonly byId: ReadonlyMap<LinkId, DrawnLink>;
  readonly locked: boolean;
  // The side whose crowded handles spread out, or null for none.
  readonly spreading: Side | null;
}

// The handles of a block's node, each where it sits.
function blockHandles({ board, id, entry, width, layout, links, byId, locked, spreading }: BlockArgs): HandleSpec[] {
  const into = Object.entries(board.links).filter(([, link]) => link.to === id);
  const name = (block: BlockId) => board.blocks[block]?.name ?? block;
  const wanted: Wanted[] = [];

  if (isVariadic(entry)) {
    for (const [i, [link, { from, input }]] of into.entries()) {
      const label = input === "" ? `Input ${String(i + 1)}` : input;
      wanted.push({
        id: inputHandle(board, link),
        type: "target",
        side: byId.get(link)?.in ?? idleSide(layout, "target"),
        name: label,
        label: `${label}, from ${name(from)}`,
        link,
        connectable: !locked,
      });
    }
    wanted.push({
      id: NEXT,
      type: "target",
      side: idleSide(layout, "target"),
      name: "Next input",
      label: "Next input",
      input: "",
      connectable: !locked,
    });
  } else {
    // The class's inputs, and any input that a link feeds but the class
    // lacks, as where the block registry lacks the class.
    const inputs = [...(entry?.inputs ?? [])];
    for (const [, link] of into) if (!inputs.includes(link.input)) inputs.push(link.input);
    for (const input of inputs) {
      const feeding = into.find(([, link]) => link.input === input);
      wanted.push({
        id: feeding === undefined ? `in:${input}` : inputHandle(board, feeding[0]),
        type: "target",
        side: (feeding === undefined ? undefined : byId.get(feeding[0])?.in) ?? idleSide(layout, "target"),
        name: input,
        label: feeding === undefined ? input : `${input}, from ${name(feeding[1].from)}`,
        ...(feeding === undefined ? {} : { link: feeding[0] }),
        input,
        connectable: !locked,
      });
    }
  }

  const sides = new Set(links.filter((link) => link.from.node === blockNode(id)).map((link) => link.out));
  if (sides.size === 0) sides.add(idleSide(layout, "source"));
  for (const side of SIDES) {
    if (sides.has(side)) wanted.push({ id: `out-${side}`, type: "source", side, name: "Result", label: "Result", connectable: !locked });
  }

  const iconLeft = (width - BLOCK_ICON) / 2;
  const [first, last] = [HANDLE / 2, BLOCK_ICON - HANDLE / 2];
  const lines: Readonly<Record<Side, Line>> = {
    top: { x: width / 2, y: 0, along: "x", lo: iconLeft + first, hi: iconLeft + last },
    bottom: { x: width / 2, y: BLOCK_HEIGHT, along: "x", lo: iconLeft + first, hi: iconLeft + last },
    left: { x: iconLeft, y: BLOCK_ICON / 2, along: "y", lo: first, hi: last },
    right: { x: iconLeft + BLOCK_ICON, y: BLOCK_ICON / 2, along: "y", lo: first, hi: BLOCK_ICON - DOT_ROOM, most: BLOCK_ICON - DOT_ROOM },
  };
  return placed(wanted, lines, spreading);
}

// The handles of a collapsed stack's box, where the links between its blocks
// and blocks outside it end: on each side that one of them uses, one handle
// for the links into the stack and one for the links out of it.
function stackHandles(box: Box, links: readonly DrawnLink[], node: string): HandleSpec[] {
  const wanted: Wanted[] = [];
  for (const side of SIDES) {
    if (links.some((link) => link.to.node === node && link.in === side)) {
      wanted.push({ id: `in-${side}`, type: "target", side, name: "Links in", label: "Links into the stack", connectable: false });
    }
    if (links.some((link) => link.from.node === node && link.out === side)) {
      wanted.push({ id: `out-${side}`, type: "source", side, name: "Links out", label: "Links out of the stack", connectable: false });
    }
  }
  const [first, w, h] = [HANDLE / 2, box.w, box.h];
  const lines: Readonly<Record<Side, Line>> = {
    top: { x: w / 2, y: 0, along: "x", lo: first, hi: w - first },
    bottom: { x: w / 2, y: h, along: "x", lo: first, hi: w - first },
    left: { x: 0, y: h / 2, along: "y", lo: first, hi: h - first },
    right: { x: w, y: h / 2, along: "y", lo: first, hi: h - first },
  };
  return placed(wanted, lines, null);
}

const SIDES: readonly Side[] = ["top", "right", "bottom", "left"];

// A handle before it has its place.
type Wanted = Omit<HandleSpec, "x" | "y" | "crowded">;

// The line along which the handles of one side sit: its middle, the axis along
// which it runs, the least and the most that the middle of a handle reaches
// along it on the block icon, and the most that it reaches even as the side
// spreads, where the status dot sits beyond.
interface Line {
  readonly x: number;
  readonly y: number;
  readonly along: "x" | "y";
  readonly lo: number;
  readonly hi: number;
  readonly most?: number;
}

// The handles, each placed on its side's line, in the order given, with the
// side that spreads out, if any (middles()).
function placed(wanted: readonly Wanted[], lines: Readonly<Record<Side, Line>>, spreading: Side | null): HandleSpec[] {
  const out: HandleSpec[] = [];
  for (const side of SIDES) {
    const handles = wanted.filter((handle) => handle.side === side);
    const line = lines[side];
    const { at, crowded } = middles(handles.length, line, spreading === side);
    for (const [i, handle] of handles.entries()) {
      const along = at[i] ?? 0;
      const x = line.along === "x" ? along : line.x;
      const y = line.along === "y" ? along : line.y;
      out.push({ ...handle, crowded, x: x - HANDLE / 2, y: y - HANDLE / 2 });
    }
  }
  return out;
}

// Where the middles of n handles sit along a line, and whether they crowd it:
//
// - They sit HANDLE_STEP apart, around the line's middle, moved together to
//   stay between its `lo` and `hi`, where they fit there at that distance.
// - Where they do not, they crowd the line: they sit evenly from `lo` to `hi`,
//   closer than HANDLE_STEP, and they overlap where they must, so that a side
//   never runs out of room on the block icon.
// - A crowded side that spreads out sits HANDLE_STEP apart again, around the
//   line's middle and past the block icon's ends, but for the end beyond
//   `most`, where the status dot sits.
export function middles(n: number, line: Line, spreading: boolean): { at: number[]; crowded: boolean } {
  const middle = line.along === "x" ? line.x : line.y;
  const full = Array.from({ length: n }, (_, i) => middle + (i - (n - 1) / 2) * HANDLE_STEP);
  const [first, last] = [full[0] ?? middle, full.at(-1) ?? middle];
  const crowded = (n - 1) * HANDLE_STEP > line.hi - line.lo;
  if (!crowded) {
    const shift = first < line.lo ? line.lo - first : last > line.hi ? line.hi - last : 0;
    return { at: full.map((at) => at + shift), crowded };
  }
  if (spreading) {
    const back = line.most === undefined ? 0 : Math.max(0, last - line.most);
    return { at: full.map((at) => at - back), crowded };
  }
  const step = (line.hi - line.lo) / (n - 1);
  return { at: Array.from({ length: n }, (_, i) => line.lo + i * step), crowded };
}

const POSITIONS: Readonly<Record<Side, Position>> = {
  top: Position.Top,
  right: Position.Right,
  bottom: Position.Bottom,
  left: Position.Left,
};

// A handle as React Flow takes it on a node.
function nodeHandle(handle: HandleSpec): NodeHandle {
  return { id: handle.id, type: handle.type, position: POSITIONS[handle.side], x: handle.x, y: handle.y, width: HANDLE, height: HANDLE };
}

export function positionOf(side: Side): Position {
  return POSITIONS[side];
}
