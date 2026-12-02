// The nominal sizes of the DAG's nodes, their boxes on the canvas, and
// snapping, from which placing, making room and laying out work.

export { apart, bounds, distance, overlaps, padded, shifted } from "./box.ts";
export type { Box } from "./box.ts";
export {
  blockBox,
  blockBoxes,
  boxOfBlock,
  canvasNodes,
  canvasOf,
  changed,
  covered,
  coveredBoxes,
  expandedBox,
  headOf,
  hullOf,
  merged,
  NO_CHANGES,
  nodeChanges,
  shownBox,
  stackBoxAt,
  stackHead,
  stackOf,
} from "./canvas.ts";
export type { Canvas, CanvasNode, Changes, Head } from "./canvas.ts";
export { BLOCK_HEIGHT, BLOCK_ICON, blockWidth, gapOf, HEAD_MARGIN, headWidth, STACK_HEIGHT, STACK_PADDING, STACK_WIDTH } from "./sizes.ts";
export { snapChanges, snapPoint } from "./snap.ts";
