# The client of blockr.graph

The client of blockr.graph is the TypeScript in `srcts/`. The client’s
build writes into `inst/js` the files that the page loads. The package
does not ship declarations for other packages, since no package builds
against the DAG.

This guide first maps the source. It then shows how the DAG plugin’s
class keeps the DAG’s state in the board, how the DAG’s commands and the
class change that state, and how the DAG’s UI draws the board. Last, for
each module, the guide names the entry point, the data that the module
holds, the modules that it calls and the tests that show how it behaves.
The [TypeScript
reference](https://bristolmyerssquibb.github.io/blockr.graph/dev/articles/typescript/index.md)
documents the module that core mounts and each part of the DAG plugin’s
class.

The DAG builds on core’s client, and core’s guides explain what this
guide takes as given:

- [Plugins and the basic
  frontend](https://bristolmyerssquibb.github.io/blockr.core/dev/articles/plugins.html)
  shows what a plugin class defines, how core registers the class, and
  how core keeps a plugin’s state.
- [The store, deltas and
  steps](https://bristolmyerssquibb.github.io/blockr.core/dev/articles/store.html)
  shows how the store applies a step, and when it calls the `update` and
  the `afterStep` of a plugin’s class.
- [The command
  registry](https://bristolmyerssquibb.github.io/blockr.core/dev/articles/command-registry.html)
  shows how a command runs, from its preflight to the delta that it
  returns.
- [Board
  actions](https://bristolmyerssquibb.github.io/blockr.core/dev/articles/board-actions.html)
  shows how core offers board actions in menus, and how a caller
  triggers one.
- [Mounting
  modules](https://bristolmyerssquibb.github.io/blockr.core/dev/articles/mounting-modules.html)
  shows how core mounts a plugin’s UI.

Three design pages give the reasons for the DAG’s design: [Client-drawn
DAG](https://github.com/BristolMyersSquibb/blockr/wiki/Rewrite-1.3),
[The DAG’s state, commands and
placement](https://github.com/BristolMyersSquibb/blockr/wiki/Rewrite-1.3.1)
and [Drawing the DAG: nodes, links, stacks, menus and the
toolbar](https://github.com/BristolMyersSquibb/blockr/wiki/Rewrite-1.3.2).
This guide takes the code and the tests as its source for what the DAG
does.

## The source

Each directory of `srcts/` is a module. A lint rule in
[`eslint.config.ts`](https://github.com/BristolMyersSquibb/blockr.graph/blob/js-state/eslint.config.ts)
has every file outside a module import it through its `index.ts`, so the
`index.ts` of a module names what it offers. The directory `modules/`
holds the module that core mounts, and the directory `testing/` holds
only the helpers of the tests.

| Directory | What it holds |
|----|----|
| [`modules/graph/`](https://github.com/BristolMyersSquibb/blockr.graph/tree/js-state/srcts/modules/graph) | The module of the DAG plugin’s class, which core mounts, and the DAG’s stylesheet. |
| [`state/`](https://github.com/BristolMyersSquibb/blockr.graph/tree/js-state/srcts/state) | The DAG’s state: its types, its default, the checks of its shape, and the JSON Patch through which the DAG reads the state that a delta leaves. |
| [`plugin/`](https://github.com/BristolMyersSquibb/blockr.graph/tree/js-state/srcts/plugin) | The `update`, the `afterStep` and the `start` of the DAG plugin’s class. |
| [`commands/`](https://github.com/BristolMyersSquibb/blockr.graph/tree/js-state/srcts/commands) | The DAG’s six commands. |
| [`actions/`](https://github.com/BristolMyersSquibb/blockr.graph/tree/js-state/srcts/actions) | The DAG’s four board actions, Copy, Cut, Paste and Layout, and the clipboard that the first three use. |
| [`patches/`](https://github.com/BristolMyersSquibb/blockr.graph/tree/js-state/srcts/patches) | The patches through which the commands and the class write into the DAG’s state. |
| [`geometry/`](https://github.com/BristolMyersSquibb/blockr.graph/tree/js-state/srcts/geometry) | The nominal sizes of the DAG’s nodes, the canvas with the box of each node, and snapping. |
| [`placement/`](https://github.com/BristolMyersSquibb/blockr.graph/tree/js-state/srcts/placement) | Placing what a step adds: where it starts, and how the placement in the layout fits it in. |
| [`room/`](https://github.com/BristolMyersSquibb/blockr.graph/tree/js-state/srcts/room) | Making room, through a projection that WebCola’s solver of VPSC solves. |
| [`layout/`](https://github.com/BristolMyersSquibb/blockr.graph/tree/js-state/srcts/layout) | Laying the whole board out with dagre. |
| [`collapse/`](https://github.com/BristolMyersSquibb/blockr.graph/tree/js-state/srcts/collapse) | Collapsing and expanding a stack. |
| [`shape/`](https://github.com/BristolMyersSquibb/blockr.graph/tree/js-state/srcts/shape) | The shape of an expanded stack: the bubble that Bubble Sets draw, or the hull. |
| [`ui/`](https://github.com/BristolMyersSquibb/blockr.graph/tree/js-state/srcts/ui) | The DAG’s UI, which draws the board with React Flow. |
| [`flow/`](https://github.com/BristolMyersSquibb/blockr.graph/tree/js-state/srcts/flow) | The parts of React Flow that the UI draws with. |
| [`build/`](https://github.com/BristolMyersSquibb/blockr.graph/tree/js-state/srcts/build) | The build of the DAG’s client. |
| [`testing/`](https://github.com/BristolMyersSquibb/blockr.graph/tree/js-state/srcts/testing) | The boards and the criteria that the tests share. |

### What the build writes

The build, `npm run build`, runs
[`srcts/build/build.ts`](https://github.com/BristolMyersSquibb/blockr.graph/blob/js-state/srcts/build/build.ts).
It writes the directory `inst/js`, which git keeps, since `R CMD check`
and CRAN do not run Node. CI checks that a rebuild changes nothing
there.

| File | What the build writes it from | Who reads it |
|----|----|----|
| `graph.js` | `srcts/modules/graph/index.ts`, unminified, through core’s build preset | Core, which loads it as the module of the DAG plugin’s class |
| `graph.css` | `srcts/modules/graph/index.css`, unminified | The page, beside `graph.js` |
| `graph.schema.json` | The type `GraphState` of `srcts/state/types.ts` | The module, as the schema of its class’s state, and R, which writes the state by it |
| `xyflow-<hash>.js` and `xyflow-<hash>.css` | React Flow and its stylesheet, from `srcts/flow/vendor.ts` and `srcts/flow/vendor.css`, minified | `graph.js` and `graph.css` |
| `bubblesets-<hash>.js` | Bubble Sets, from `srcts/shape/vendor.ts`, minified | `graph.js` |
| `vpsc-<hash>.js` | WebCola’s solver of VPSC, from `srcts/room/vendor.ts`, minified | `graph.js` |
| `dagre-<hash>.js` | The layout library dagre, from `srcts/layout/vendor.ts`, minified | `graph.js`, which loads the file only when it first lays a board out |
| `preload.json` | What each file imports up front | Core’s R code, which names those files in the head of the page |
| `LICENSES` | The npm packages whose code the files hold | The readers of the package |

The build fails if a file of the DAG’s own code would hold code from
`node_modules`. So `graph.js` holds only the DAG’s code, and a diff of
`inst/js` shows what an edit of `srcts/` changed. The build also runs
blockr.ui’s theme check, `themeCheck()`. It fails if `graph.css` reads a
variable under the prefix `bk` that blockr.ui does not declare, or sets
a variable under that prefix. It fails too if the code in `srcts/` names
a CSS class under blockr.ui’s prefix, or a CSS class that blockr.ui’s
preset drops, such as a colour of Tailwind’s palette. Another script,
`npm run docs`, writes the TypeScript reference into
`vignettes/articles/typescript`, which git ignores.

## The DAG’s state

The board holds the DAG’s state at `/plugins/blockr.graph/graph_plugin`,
under the package and the id of the DAG plugin’s class ([A plugin’s
state](https://bristolmyerssquibb.github.io/blockr.core/dev/articles/plugins.html#a-plugins-state),
[The
state](https://github.com/BristolMyersSquibb/blockr/wiki/Rewrite-1.3.1#the-state)).
The type `GraphState` in
[`srcts/state/types.ts`](https://github.com/BristolMyersSquibb/blockr.graph/blob/js-state/srcts/state/types.ts)
defines its three parts:

- The `positions` give where each block sits on the canvas, by the
  block’s id. A position is the centre of the block’s node, which holds
  the block icon and, below the icon, the block’s name.
- The `stacks` give what the DAG keeps about a stack, by the stack’s id.
  For a stack that holds no block, that is its position. For a stack
  that the DAG shows collapsed, it is the collapse: the stack’s place
  among the collapses, and what collapsing the stack moved. A stack that
  holds blocks and shows expanded has no entry.
- The `layout` gives how the DAG arranges the board: the direction and
  the spacing of a layout, the placement of the blocks that a step adds,
  snapping, and the stack style.

The build generates the state’s JSON Schema from that type, with the
comment of each type and property as its description. The store checks
the state against the schema after every change. In R, core writes the
state that
[`new_graph_plugin()`](https://bristolmyerssquibb.github.io/blockr.graph/dev/reference/new_graph_plugin.md)
builds, shaped by the same schema. The assistant’s model reads the
descriptions too.

Of the DAG’s own code, only the class and the DAG’s commands write the
state. Core’s command `set_plugin_state` can write it too, if the board
is not locked. The class and the DAG’s commands write the state through
patches, each at the path of the block, the stack or the setting of the
layout that they change. The function `at()` of
[`srcts/patches/patches.ts`](https://github.com/BristolMyersSquibb/blockr.graph/blob/js-state/srcts/patches/patches.ts)
gives each patch its path. A patch names a block, a stack or a setting,
rather than the index of an array, so that undo and redo apply the patch
to what it changed. The UI changes the state only through the DAG’s
commands. Every part of the DAG but two reads the state through
`graphState()` of
[`srcts/state/state.ts`](https://github.com/BristolMyersSquibb/blockr.graph/blob/js-state/srcts/state/state.ts).
The function gives undefined if the board holds no state of the DAG’s
shape, for example if the app does not run the DAG. The class’s `update`
reads the state as the delta’s patches leave it. Copy reads the state
from the store’s JSON board.

### The canvas

The DAG works from the canvas of
[`srcts/geometry/canvas.ts`](https://github.com/BristolMyersSquibb/blockr.graph/blob/js-state/srcts/geometry/canvas.ts)
in every part that places, makes room, lays out or draws. The function
`canvasOf()` makes it from the board and the state. The canvas holds the
positions of the blocks, the positions of the stacks that hold no block,
the stacks that show collapsed, and the stack style. Each node on the
canvas is a block, a collapsed stack or a stack that holds no block, and
the DAG gives each node a box. A block’s box has a nominal size, which
[`sizes.ts`](https://github.com/BristolMyersSquibb/blockr.graph/blob/js-state/srcts/geometry/sizes.ts)
computes only from the block’s name. The box of a collapsed stack, or of
a stack that holds no block, has one fixed size.

The parts of the DAG that place blocks do not read the page. So the same
board gives the same positions wherever the DAG runs. The class’s
`update` and `afterStep` need that. Core has them read only what the
store hands them, so that two browsers that apply the same change
compute the same patches. The DAG moves nodes through a `Changes`: the
new positions of blocks, and of stacks that hold no block. The function
`changePatches()` of the patches turns a `Changes` into patches of the
state.

## How the DAG starts on a board

Core loads `graph.js` as the module of the DAG plugin’s class. It
registers the class, with the class’s commands and board actions
([Registering a
class](https://bristolmyerssquibb.github.io/blockr.core/dev/articles/plugins.html#registering-a-class)).
When a board opens, the store gives the board the class’s default state
if the board holds none. That state holds no position. The DAG then
gives each block a position, in these steps:

``` mermaid
sequenceDiagram
    participant C as Core
    participant F as The frontend
    participant UI as The DAG's UI
    participant S as The class's start
    participant St as The store
    C->>F: Calls render()
    F->>C: Places the DAG's UI
    C->>UI: Mounts it
    C->>S: Calls start
    S->>S: Lays the board out, or places what lacks a position
    S->>St: Applies the positions as one delta
    St->>UI: Announces the delta
    UI->>UI: Draws the blocks, and fits the view to them
```

1.  Core calls the frontend’s `render()`. The frontend places the DAG’s
    UI, as it places the UI of any plugin whose class has a `ui`. Core
    mounts the UI in the element that the frontend gives ([Mounting a
    plugin’s
    UI](https://bristolmyerssquibb.github.io/blockr.core/dev/articles/mounting-modules.html#mounting-a-plugins-ui)).
2.  The UI draws the board as the state has it, and a block without a
    position does not get a node.
3.  Once the frontend’s `render()` has returned, core calls the class’s
    `start`, in
    [`srcts/plugin/start.ts`](https://github.com/BristolMyersSquibb/blockr.graph/blob/js-state/srcts/plugin/start.ts).
4.  If the board holds no position for any block or stack, `start` loads
    dagre and lays the whole board out
    ([`srcts/layout/layout.ts`](https://github.com/BristolMyersSquibb/blockr.graph/blob/js-state/srcts/layout/layout.ts)).
    If only some blocks or stacks lack a position, `start` places those
    as the placement Beside places what a step adds. So every other
    block opens where it was when the board was saved.
5.  In the same delta, `start` drops what the state holds that does not
    fit the board, such as the position of a block that the board lacks.
    It names each entry that it drops in one warning, of the code
    `graph_state_dropped`.
6.  The store applies the delta, with the id of the DAG plugin’s class
    as its origin. The delta has `undo: false`, so that undo never takes
    the board back to blocks without positions.
7.  The UI follows the store and draws the blocks at their positions. It
    fits the view to the board, at most at a zoom of 100%.

The function `starting()` of `start.ts` computes that delta only from
the board, so the tests run it on boards built for each case. The UI
keeps the zoom and the pan for the page, by the board’s id, in
[`srcts/ui/view.ts`](https://github.com/BristolMyersSquibb/blockr.graph/blob/js-state/srcts/ui/view.ts).
They stay out of the DAG’s state, since what one user looks at is no
part of the board.

## How a drag moves blocks

The UI draws the board from the store, and changes the DAG’s state only
through the DAG’s commands ([How the DAG moves
blocks](https://github.com/BristolMyersSquibb/blockr/wiki/Rewrite-1.3.1#how-the-dag-moves-blocks)).
So a drag is one step, which the class’s `afterStep` completes:

``` mermaid
sequenceDiagram
    actor U as The user
    participant UI as The DAG's canvas
    participant R as The command registry
    participant St as The store
    participant A as The class's afterStep
    U->>UI: Drags a block
    UI->>UI: Keeps the block's new position in its component
    U->>UI: Drops the block
    UI->>R: Runs change_position of blockr.graph
    R->>St: Applies the command's delta as one step
    St->>A: Calls afterStep with the boards before and after the step
    A->>St: Returns the patches that make room
    St->>UI: Announces the step
    UI->>UI: Draws the board as the store holds it
```

1.  While the user drags, the canvas keeps the new positions of the
    nodes only in its component, through
    [`srcts/ui/moves.ts`](https://github.com/BristolMyersSquibb/blockr.graph/blob/js-state/srcts/ui/moves.ts).
    A stack moves its blocks by the distance that its box moves. If
    snapping is on, each position rounds to the snap size.
2.  When the drag ends, the canvas runs `change_position` of
    blockr.graph once, through `core.commands.run()`, with every block
    that moved and every stack that holds no block and moved.
3.  The command, in
    [`srcts/commands/positions.ts`](https://github.com/BristolMyersSquibb/blockr.graph/blob/js-state/srcts/commands/positions.ts),
    checks in its preflight that the board holds each block and stack.
    Its run returns patches that set the positions. From what collapses
    moved, the patches also drop each block that moved, so that
    expanding a stack does not put the block back.
4.  The store applies the command’s delta ([Applying a
    step](https://bristolmyerssquibb.github.io/blockr.core/dev/articles/store.html#applying-a-step)).
    It calls the class’s `update` with the delta. The class’s `update`
    finds nothing to drop, since the delta removes nothing.
5.  Once the delta is in, the store calls the class’s `afterStep`, in
    [`srcts/plugin/after-step.ts`](https://github.com/BristolMyersSquibb/blockr.graph/blob/js-state/srcts/plugin/after-step.ts).
    If a block lies on a stack after the drag, and no stack holds the
    block, `afterStep` moves the block off the stack, one gap beside it.
    If the shape of a stack grew during the drag, `afterStep` makes room
    around the stack. If the grown stack now lies on another stack,
    `afterStep` moves the other stack off the grown one, as one.
6.  The store applies those patches as one more delta of the same step.
    So one undo takes back the drag and what the DAG moved for it.
7.  The canvas follows the store through
    [`useBoard()`](https://bristolmyerssquibb.github.io/blockr.core/dev/articles/typescript/React-SDK.html#useboard)
    of core’s React SDK, and draws the board again. It forgets the
    positions that it kept, since the store holds them now.

The user moves the selected nodes with the arrow keys in the same way,
and a run of presses becomes one step once the user pauses. The user
never moves a block into a stack or out of one by dragging it. In the
DAG, a block changes its stack only through a board action, such as Add
to stack.

## How the DAG places what a step adds

The class’s `afterStep` places every block that a step adds, in that
step, whoever adds it ([Placing added
blocks](https://github.com/BristolMyersSquibb/blockr/wiki/Rewrite-1.3.1#placing-added-blocks)).
Take a link that the user drags from a block’s result and drops on the
canvas, away from every node:

``` mermaid
sequenceDiagram
    actor U as The user
    participant UI as The DAG's canvas
    participant C as Core
    participant St as The store
    participant A as The class's afterStep
    U->>UI: Drops a link on the canvas
    UI->>C: Triggers the role append_block_role, with extend()
    U->>C: Picks a block class in the quick action
    C->>UI: Calls extend() with the deltas of the batch
    UI->>C: Returns change_position for the new block
    C->>St: Runs the batch and change_position as one step
    St->>A: Calls afterStep
    A->>St: Returns the patches that place the block and make room
```

1.  The canvas triggers the board action that plays the role
    `append_block_role`, through `core.boardActions.trigger()`
    ([`srcts/ui/actions.ts`](https://github.com/BristolMyersSquibb/blockr.graph/blob/js-state/srcts/ui/actions.ts)).
    Core’s Append block plays that role, unless the app picks another
    board action for it
    ([Roles](https://bristolmyerssquibb.github.io/blockr.core/dev/articles/board-actions.html#roles)).
2.  The user picks a block class in the board action’s quick action.
3.  Core plans the batch, which adds the block and its link, and hands
    the batch’s deltas to the DAG’s `extend()` ([Triggering a board
    action](https://bristolmyerssquibb.github.io/blockr.core/dev/articles/board-actions.html#triggering-a-board-action)).
4.  The DAG’s `extend()`, in
    [`srcts/ui/added.ts`](https://github.com/BristolMyersSquibb/blockr.graph/blob/js-state/srcts/ui/added.ts),
    finds the new block in the deltas. It returns `change_position` of
    blockr.graph, which starts the block at the drop. If the block would
    come within the spacing’s gap of another node there, it starts at
    the free spot nearest the drop instead
    ([`srcts/placement/free.ts`](https://github.com/BristolMyersSquibb/blockr.graph/blob/js-state/srcts/placement/free.ts)).
5.  Core runs the batch and `change_position` as one step of the user.
6.  The store calls the class’s `afterStep`, which places what the step
    adds through `placeAdded()` of
    [`srcts/placement/place.ts`](https://github.com/BristolMyersSquibb/blockr.graph/blob/js-state/srcts/placement/place.ts):
    1.  Each block starts where the step puts it. If the step does not
        give a block a position, placing picks a start from the board’s
        links, so that the block joins the blocks around it in the way
        that their links run
        ([`start.ts`](https://github.com/BristolMyersSquibb/blockr.graph/blob/js-state/srcts/placement/start.ts)).
        An inserted block, for example, starts between the two blocks
        that it joins.
    2.  The placement in the layout fits the blocks in. Under Repulsion,
        they stay where they start, and the blocks around them move to
        make room. Under Beside, they move on together to the nearest
        free spot, and no other block moves
        ([`beside.ts`](https://github.com/BristolMyersSquibb/blockr.graph/blob/js-state/srcts/placement/beside.ts)).
    3.  If snapping is on, placing snaps every position that it sets.

Repulsion makes room through one projection, in
[`srcts/room/project.ts`](https://github.com/BristolMyersSquibb/blockr.graph/blob/js-state/srcts/room/project.ts).
Each node gets a target. The projection finds the places that keep the
spacing’s gap between the nodes and their order along each axis, and
that lie nearest the targets. WebCola’s solver of VPSC solves it exactly
along each axis, so the same nodes get the same places wherever the DAG
runs. Each stack moves as one, so a stack moves aside as a block does.
The same projection makes room around a stack that collapses or expands,
and around a stack that grew in a step, each from targets of its own
([`srcts/room/room.ts`](https://github.com/BristolMyersSquibb/blockr.graph/blob/js-state/srcts/room/room.ts)).

## How a stack collapses and expands

When the user presses a stack’s head, or double-clicks the stack, the UI
runs `collapse_stack` of blockr.graph ([Collapsing and expanding a
stack](https://github.com/BristolMyersSquibb/blockr/wiki/Rewrite-1.3.1#collapsing-and-expanding-a-stack)).
The command, in
[`srcts/commands/stacks.ts`](https://github.com/BristolMyersSquibb/blockr.graph/blob/js-state/srcts/commands/stacks.ts),
calls `collapse()` or `expand()` of
[`srcts/collapse/collapse.ts`](https://github.com/BristolMyersSquibb/blockr.graph/blob/js-state/srcts/collapse/collapse.ts):

- Collapsing shrinks the stack’s box to its collapsed size, centred
  where its expanded box was, and the nodes around it close up on it.
  The stack’s entry in `stacks` takes its place after the last collapse.
  The entry keeps each block and each stack that the collapse moved,
  with where it moved from and to.
- To expand a stack, `expand()` takes four steps:
  1.  It undoes the collapses made after the stack’s own, the latest
      first, and puts back what each moved.
  2.  It undoes the stack’s own collapse, and puts back what that
      collapse moved.
  3.  It grows the box back around the stack’s blocks, and makes room
      around the stack.
  4.  It collapses the later stacks again, in their order.

So the board ends as if the stack had never collapsed, in whatever order
the stacks collapse and expand. The command takes an undo step, since it
moves blocks. So one undo takes back a collapse with all that the
collapse moved. If an edit moves a block, the DAG drops the block from
what collapses moved, so that expanding a stack does not put the block
back where it was. Both `change_position` and the class’s `afterStep` do
that.

## How the UI draws the board

The class’s `ui`, in
[`srcts/ui/module.tsx`](https://github.com/BristolMyersSquibb/blockr.graph/blob/js-state/srcts/ui/module.tsx),
draws the board with React Flow ([Drawing the DAG: nodes, links, stacks,
menus and the
toolbar](https://github.com/BristolMyersSquibb/blockr/wiki/Rewrite-1.3.2)).
It draws in a React root of its own, with the page’s one copy of React,
which blockr.ui ships. It works on the board only through `CoreApi`
([Core API and the
hosts](https://bristolmyerssquibb.github.io/blockr.core/dev/articles/core-api.html)):

- The canvas, in
  [`canvas.tsx`](https://github.com/BristolMyersSquibb/blockr.graph/blob/js-state/srcts/ui/canvas.tsx),
  follows the board through `useBoard()`, so that every change shows at
  once, whoever makes it.
- On each change, `elementsOf()` of
  [`elements.ts`](https://github.com/BristolMyersSquibb/blockr.graph/blob/js-state/srcts/ui/elements.ts)
  makes the nodes and the edges that React Flow draws. It makes them
  from the canvas, the block registry and what the user is doing on the
  canvas, and reads nothing on the page. A block is a node centred at
  its position, a stack is a group node behind its blocks, and a link is
  an edge into the handle of the input that the link feeds.
- The nodes, in
  [`nodes.tsx`](https://github.com/BristolMyersSquibb/blockr.graph/blob/js-state/srcts/ui/nodes.tsx),
  draw a block with core’s block icon and status dot. They draw an
  expanded stack with its head and its shape: a bubble that Bubble Sets
  draw, its hull or its box, as the stack style has it
  ([`srcts/shape/shape.ts`](https://github.com/BristolMyersSquibb/blockr.graph/blob/js-state/srcts/shape/shape.ts)).
- The selection follows `core.selection`, whoever sets it
  ([`selection.ts`](https://github.com/BristolMyersSquibb/blockr.graph/blob/js-state/srcts/ui/selection.ts)).
- When the user right-clicks an object, the UI opens the object’s menu
  through `core.boardActions.menu()`. A button of the toolbar or a key
  triggers a board action through `core.boardActions.trigger()`
  ([`actions.ts`](https://github.com/BristolMyersSquibb/blockr.graph/blob/js-state/srcts/ui/actions.ts)).
  The DAG does not draw a block picker or a form of its own.
- The toolbar, in
  [`toolbar.tsx`](https://github.com/BristolMyersSquibb/blockr.graph/blob/js-state/srcts/ui/toolbar.tsx),
  holds the DAG’s own controls and a short list of board actions
  ([`tools.ts`](https://github.com/BristolMyersSquibb/blockr.graph/blob/js-state/srcts/ui/tools.ts)).
  Each + button in the toolbar pops out a menu of more board actions.
  The DAG draws those menus itself, with blockr.ui’s `Menu`.
- The panel of advanced actions, in
  [`panel.tsx`](https://github.com/BristolMyersSquibb/blockr.graph/blob/js-state/srcts/ui/panel.tsx),
  docks below the canvas. Core mounts there the advanced action that the
  user opens from the DAG.
- The panel of search and the outline, in
  [`search.tsx`](https://github.com/BristolMyersSquibb/blockr.graph/blob/js-state/srcts/ui/search.tsx),
  lists the stacks and the blocks, and moves the view to the one that
  the user picks.
- The keys, in
  [`keys.ts`](https://github.com/BristolMyersSquibb/blockr.graph/blob/js-state/srcts/ui/keys.ts),
  act only on the DAG’s element, so that they never fire while the user
  types in a block’s UI.

The UI changes the board only through commands. It runs the DAG’s
`change_position` when a drag ends, and the DAG’s `collapse_stack` when
the user presses a stack’s head. It runs core’s `add_link` for a link
that the user draws between two handles. If the board does not take a
link that the user drew, the UI shows the reason at the point where the
user dropped the link.

## The modules

### The module of the class

- **Entry point:**
  [`srcts/modules/graph/index.ts`](https://github.com/BristolMyersSquibb/blockr.graph/blob/js-state/srcts/modules/graph/index.ts),
  which the build bundles into `graph.js`, with its stylesheet,
  [`index.css`](https://github.com/BristolMyersSquibb/blockr.graph/blob/js-state/srcts/modules/graph/index.css).
- **Data:** none of its own. Its default export is the DAG plugin’s
  class without its id. The class gathers the parts of the modules
  below.
- **Calls:** the state, the class’s functions, the commands, the board
  actions and the UI.
- **Tests:**
  [`index.test.ts`](https://github.com/BristolMyersSquibb/blockr.graph/blob/js-state/srcts/modules/graph/index.test.ts)
  runs the class on core’s `CoreApi` for tests ([The `CoreApi` for
  tests](https://bristolmyerssquibb.github.io/blockr.core/dev/articles/build-and-tests.html#the-coreapi-for-tests)).
  That `CoreApi` opens a board in the same way as the page of an app
  that runs the DAG, with R played from the fixtures of core’s wire
  protocol. The test
  [`actions.test.ts`](https://github.com/BristolMyersSquibb/blockr.graph/blob/js-state/srcts/modules/graph/actions.test.ts)
  runs the DAG’s board actions there, and
  [`ui.test.tsx`](https://github.com/BristolMyersSquibb/blockr.graph/blob/js-state/srcts/modules/graph/ui.test.tsx)
  mounts the DAG’s UI on happy-dom. The end-to-end tests in
  [`test-end-to-end.R`](https://github.com/BristolMyersSquibb/blockr.graph/blob/js-state/tests/testthat/test-end-to-end.R)
  run the gestures that drag in a browser.
- **Reference:** [DAG
  plugin](https://bristolmyerssquibb.github.io/blockr.graph/dev/articles/typescript/DAG-plugin.md).

### The state

- **Entry point:**
  [`srcts/state/index.ts`](https://github.com/BristolMyersSquibb/blockr.graph/tree/js-state/srcts/state).
- **Data:** the state’s default, `defaultState`, and the id of the DAG
  plugin’s class, `GRAPH`.
- **Calls:** no other module.
- **Tests:**
  [`state.test.ts`](https://github.com/BristolMyersSquibb/blockr.graph/blob/js-state/srcts/state/state.test.ts)
  tests the JSON Patch through which the DAG reads what a delta leaves
  of the state, and the checks of the state’s shape.

### The class’s update, afterStep and start

- **Entry point:**
  [`srcts/plugin/index.ts`](https://github.com/BristolMyersSquibb/blockr.graph/tree/js-state/srcts/plugin).
- **Data:** none. Each is a function of the boards that the store or
  core hands it.
- **Calls:** the state, the patches, the geometry, placing, making room
  and the layout.
- **Tests:**
  [`plugin.test.ts`](https://github.com/BristolMyersSquibb/blockr.graph/blob/js-state/srcts/plugin/plugin.test.ts)
  calls them on boards built for each case, and
  [`index.test.ts`](https://github.com/BristolMyersSquibb/blockr.graph/blob/js-state/srcts/modules/graph/index.test.ts)
  has the store call them.

### The commands

- **Entry point:**
  [`srcts/commands/index.ts`](https://github.com/BristolMyersSquibb/blockr.graph/tree/js-state/srcts/commands).
- **Data:** none. Each command’s `description` and `args` describe it to
  the assistant’s tools. The schemas of the args take their definitions
  from the state’s schema
  ([`schemas.ts`](https://github.com/BristolMyersSquibb/blockr.graph/blob/js-state/srcts/commands/schemas.ts)).
- **Calls:** the state, the patches, the geometry, the layout and
  collapsing.
- **Tests:**
  [`index.test.ts`](https://github.com/BristolMyersSquibb/blockr.graph/blob/js-state/srcts/modules/graph/index.test.ts)
  runs them through core’s command registry.

| Command | What it does |
|----|----|
| `change_position` | Moves blocks, and stacks that hold no block, to the positions given. |
| `relayout` | Lays the whole board out again with the direction and the spacing given, and the DAG keeps both. |
| `set_placement` | Sets how the DAG places the blocks that later edits add. |
| `set_snap` | Sets whether the DAG snaps the positions that it sets, and to what size. |
| `set_stack_style` | Sets how the DAG draws a stack that shows its blocks. |
| `collapse_stack` | Collapses or expands a stack. |

The commands `set_placement` and `set_snap` do not move a block, so they
do not take an undo step. Each command passes its preflight on a locked
board, so that a reader can still move blocks, lay the board out and
collapse stacks there. The store still refuses what the board lock
fixes.

### The board actions

- **Entry point:**
  [`srcts/actions/index.ts`](https://github.com/BristolMyersSquibb/blockr.graph/tree/js-state/srcts/actions).
- **Data:** the page’s last copy, and the text that the browser hands
  the page when the user pastes
  ([`clipboard.ts`](https://github.com/BristolMyersSquibb/blockr.graph/blob/js-state/srcts/actions/clipboard.ts)).
  The UI notes the point where the user pastes, and each canvas notes
  how it fits its view after a layout
  ([`noted.ts`](https://github.com/BristolMyersSquibb/blockr.graph/blob/js-state/srcts/actions/noted.ts)).
- **Calls:** the state, the geometry and placing.
- **Tests:**
  [`copy.test.ts`](https://github.com/BristolMyersSquibb/blockr.graph/blob/js-state/srcts/actions/copy.test.ts)
  tests what Copy writes,
  [`paste.test.ts`](https://github.com/BristolMyersSquibb/blockr.graph/blob/js-state/srcts/actions/paste.test.ts)
  tests the batch of Paste, and
  [`actions.test.ts`](https://github.com/BristolMyersSquibb/blockr.graph/blob/js-state/srcts/modules/graph/actions.test.ts)
  runs the board actions on core’s `CoreApi` for tests.

Copy puts on the clipboard a JSON board of the blocks and stacks that it
acts on, with their positions. Cut copies them, and then runs core’s
commands that remove them, as one step. Paste reads the board on the
clipboard through `core.store.read()`. It adds the board’s blocks, links
and stacks under new ids, at the point where the user pastes
([`paste.ts`](https://github.com/BristolMyersSquibb/blockr.graph/blob/js-state/srcts/actions/paste.ts)).
Layout’s quick action lays the board out again through `relayout`, and
sets the placement, snapping and the stack style
([`layout.ts`](https://github.com/BristolMyersSquibb/blockr.graph/blob/js-state/srcts/actions/layout.ts)).
Under the board lock, the menus offer only two of the DAG’s board
actions, Copy and Layout.

### The patches

- **Entry point:**
  [`srcts/patches/index.ts`](https://github.com/BristolMyersSquibb/blockr.graph/tree/js-state/srcts/patches).
- **Data:** none.
- **Calls:** the state and the geometry.
- **Tests:** none of their own. The tests of the class and of the
  commands check the state that the patches leave.

### The geometry

- **Entry point:**
  [`srcts/geometry/index.ts`](https://github.com/BristolMyersSquibb/blockr.graph/tree/js-state/srcts/geometry).
- **Data:** the nominal sizes of the nodes and the gaps of the spacings,
  in
  [`sizes.ts`](https://github.com/BristolMyersSquibb/blockr.graph/blob/js-state/srcts/geometry/sizes.ts).
- **Calls:** the state.
- **Tests:**
  [`geometry.test.ts`](https://github.com/BristolMyersSquibb/blockr.graph/blob/js-state/srcts/geometry/geometry.test.ts)
  and
  [`hull.test.ts`](https://github.com/BristolMyersSquibb/blockr.graph/blob/js-state/srcts/geometry/hull.test.ts).

### Placing

- **Entry point:**
  [`srcts/placement/index.ts`](https://github.com/BristolMyersSquibb/blockr.graph/tree/js-state/srcts/placement).
- **Data:** none.
- **Calls:** the geometry, making room and the state.
- **Tests:**
  [`placement.test.ts`](https://github.com/BristolMyersSquibb/blockr.graph/blob/js-state/srcts/placement/placement.test.ts)
  tests where an added block starts and how Repulsion and Beside fit it
  in, and
  [`free.test.ts`](https://github.com/BristolMyersSquibb/blockr.graph/blob/js-state/srcts/placement/free.test.ts)
  tests where a paste or an add lands near a point.

### Making room

- **Entry point:**
  [`srcts/room/index.ts`](https://github.com/BristolMyersSquibb/blockr.graph/tree/js-state/srcts/room).
- **Data:** none.
- **Calls:** the geometry, the state, and WebCola’s solver of VPSC,
  through
  [`vendor.ts`](https://github.com/BristolMyersSquibb/blockr.graph/blob/js-state/srcts/room/vendor.ts).
- **Tests:**
  [`room.test.ts`](https://github.com/BristolMyersSquibb/blockr.graph/blob/js-state/srcts/room/room.test.ts).
  It checks Repulsion on the layered boards of the spike that checked
  making room, against the criteria that the spike set before it ran
  ([Client-drawn
  DAG](https://github.com/BristolMyersSquibb/blockr/wiki/Rewrite-1.3),
  notes).

### The layout

- **Entry point:**
  [`srcts/layout/index.ts`](https://github.com/BristolMyersSquibb/blockr.graph/tree/js-state/srcts/layout).
- **Data:** dagre’s module, which the DAG loads when it first lays a
  board out, and keeps for the page
  ([`load.ts`](https://github.com/BristolMyersSquibb/blockr.graph/blob/js-state/srcts/layout/load.ts)).
- **Calls:** the geometry, making room and the state.
- **Tests:**
  [`layout.test.ts`](https://github.com/BristolMyersSquibb/blockr.graph/blob/js-state/srcts/layout/layout.test.ts).

### Collapsing

- **Entry point:**
  [`srcts/collapse/index.ts`](https://github.com/BristolMyersSquibb/blockr.graph/tree/js-state/srcts/collapse).
- **Data:** none.
- **Calls:** the geometry, making room and the state.
- **Tests:**
  [`collapse.test.ts`](https://github.com/BristolMyersSquibb/blockr.graph/blob/js-state/srcts/collapse/collapse.test.ts).
  It collapses and expands stacks in many orders, and checks that every
  block is back where it was once every stack is expanded.

### The shapes of stacks

- **Entry point:**
  [`srcts/shape/index.ts`](https://github.com/BristolMyersSquibb/blockr.graph/tree/js-state/srcts/shape).
- **Data:** the bubbles that it computed last, by what each depends on.
  So during a drag, the module computes again only the bubbles of the
  stacks whose blocks move.
- **Calls:** the geometry, the state, and Bubble Sets, through
  [`vendor.ts`](https://github.com/BristolMyersSquibb/blockr.graph/blob/js-state/srcts/shape/vendor.ts).
- **Tests:**
  [`shape.test.ts`](https://github.com/BristolMyersSquibb/blockr.graph/blob/js-state/srcts/shape/shape.test.ts).

### The UI

- **Entry point:**
  [`srcts/ui/index.ts`](https://github.com/BristolMyersSquibb/blockr.graph/tree/js-state/srcts/ui),
  with the `ui` that
  [`module.tsx`](https://github.com/BristolMyersSquibb/blockr.graph/blob/js-state/srcts/ui/module.tsx)
  defines.
- **Data:** what the user does on the canvas, until the store holds it:
  the positions of a drag until its step has run, the link under the
  pointer, and why the board did not take what the user asked for. The
  UI also keeps the zoom and the pan of each board for the page.
- **Calls:** the board actions, React Flow, the geometry, placing, the
  shapes of stacks and the state. It draws with core’s components,
  `@blockr/core/components`, and with blockr.ui’s.
- **Tests:**
  [`elements.test.ts`](https://github.com/BristolMyersSquibb/blockr.graph/blob/js-state/srcts/ui/elements.test.ts),
  [`moves.test.ts`](https://github.com/BristolMyersSquibb/blockr.graph/blob/js-state/srcts/ui/moves.test.ts),
  [`links.test.ts`](https://github.com/BristolMyersSquibb/blockr.graph/blob/js-state/srcts/ui/links.test.ts),
  [`selection.test.ts`](https://github.com/BristolMyersSquibb/blockr.graph/blob/js-state/srcts/ui/selection.test.ts),
  [`added.test.ts`](https://github.com/BristolMyersSquibb/blockr.graph/blob/js-state/srcts/ui/added.test.ts),
  [`tools.test.ts`](https://github.com/BristolMyersSquibb/blockr.graph/blob/js-state/srcts/ui/tools.test.ts),
  [`keys.test.ts`](https://github.com/BristolMyersSquibb/blockr.graph/blob/js-state/srcts/ui/keys.test.ts),
  [`paste.test.ts`](https://github.com/BristolMyersSquibb/blockr.graph/blob/js-state/srcts/ui/paste.test.ts),
  [`outline.test.ts`](https://github.com/BristolMyersSquibb/blockr.graph/blob/js-state/srcts/ui/outline.test.ts),
  [`panel-place.test.ts`](https://github.com/BristolMyersSquibb/blockr.graph/blob/js-state/srcts/ui/panel-place.test.ts)
  and
  [`view.test.ts`](https://github.com/BristolMyersSquibb/blockr.graph/blob/js-state/srcts/ui/view.test.ts).
  These tests call the UI’s functions without mounting the UI. The test
  [`ui.test.tsx`](https://github.com/BristolMyersSquibb/blockr.graph/blob/js-state/srcts/modules/graph/ui.test.tsx)
  mounts the UI on core’s `CoreApi` for tests, and the end-to-end tests
  run the drags in a browser.

### React Flow

- **Entry point:**
  [`srcts/flow/index.ts`](https://github.com/BristolMyersSquibb/blockr.graph/tree/js-state/srcts/flow).
  The build bundles
  [`vendor.ts`](https://github.com/BristolMyersSquibb/blockr.graph/blob/js-state/srcts/flow/vendor.ts)
  into `xyflow-<hash>.js`.
- **Data:** none.
- **Calls:** React Flow, which imports the one copy of React on the
  page.
- **Tests:** those of the UI.

### The build

- **Entry point:**
  [`srcts/build/build.ts`](https://github.com/BristolMyersSquibb/blockr.graph/blob/js-state/srcts/build/build.ts),
  which no module imports.
- **Data:** the files of the libraries that the DAG bundles, each into a
  file of its own. The constant `VENDORED` lists those files.
- **Calls:** core’s build preset, `@blockr/core/build`, and the parts of
  `@blockr/ui/build` that check a build, write its `LICENSES` and list
  its preloads. It also calls esbuild and ts-json-schema-generator.
- **Tests:** CI’s check that a rebuild changes nothing in `inst/js`.

### The helpers of the tests

- **Entry point:**
  [`srcts/testing/index.ts`](https://github.com/BristolMyersSquibb/blockr.graph/tree/js-state/srcts/testing).
- **Data:** the boards that the tests build from a short description,
  the layered boards of the spike that checked making room, and the
  criteria that the spike set before it ran.
- **Calls:** the state, the geometry, collapsing, and the stubs of core,
  `@blockr/core/stubs`.
