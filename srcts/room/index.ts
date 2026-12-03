// Making room around what the DAG places, around a stack that collapses or
// expands, around a stack whose shape a step grew or formed, and around a
// stack or a block that a step left a block or another stack on, through one
// projection that VPSC solves exactly along each axis.

export { closePairs } from "./pairs.ts";
export { project } from "./project.ts";
export type { Body, Push } from "./project.ts";
export { clearAround, clearBox, clearEach, closeUp, makeRoom } from "./room.ts";
export type { Added, Ids } from "./room.ts";
