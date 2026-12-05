/**
 * The module of the DAG plugin's class, graph_plugin of blockr.graph, which
 * blockr.graph lists in R with the class's id and the name "Workflow".
 * Its default export is the class without its id
 * (https://github.com/BristolMyersSquibb/blockr/wiki/Rewrite-1.1.12#a-plugin).
 * The class keeps the DAG's state, and holds what the DAG keeps and how it
 * moves blocks, in the client alone
 * (https://github.com/BristolMyersSquibb/blockr/wiki/Rewrite-1.3.1).
 * Its `update`, `afterStep`, `start` and commands give the same positions for
 * the same board wherever they run, since none reads anything on the page.
 * The board actions and the `ui` read the page, as the clipboard and where
 * the user right-clicked.
 * The client guide follows how the class starts on a board, how its commands
 * and its `afterStep` change the state, and how its `ui` draws the board
 * (https://bristolmyerssquibb.github.io/blockr.graph/dev/articles/client.html).
 * @module
 */

import type { JsonSchema, PluginClass } from "@blockr/core";
// The schema of the class's state is the file that the build writes for R,
// beside the bundle.
// eslint-disable-next-line no-restricted-imports
import stateSchema from "../../../inst/js/graph.schema.json" with { type: "json" };
import { graphBoardActions } from "../../actions/index.ts";
import { graphCommands } from "../../commands/index.ts";
import { afterStep, start, update } from "../../plugin/index.ts";
import { defaultState } from "../../state/index.ts";
import { ui } from "../../ui/index.ts";

// The schema as core's type of a JSON Schema has it, so that the reference
// names that type, rather than each property that the file holds.
const schema: JsonSchema = stateSchema;

/**
 * The major of core's JS API that the module was built against, which core
 * checks when it loads the module.
 */
export const api = 1;

/** The DAG plugin's class without its id. */
export default {
  /**
   * What the DAG keeps in the board, at /plugins/blockr.graph/graph_plugin:
   * where each block sits, what it keeps about stacks, and how it arranges
   * the board.
   * The store checks it against the schema after every change.
   */
  state: {
    /**
     * The schema of the state, which the build generates from the state's
     * types, and by which R writes the state of a board.
     */
    schema,
    /**
     * The state of a board that opens without one.
     * It holds no position, so the class's `start` lays the whole board out.
     */
    default: defaultState,
    /**
     * Drops what the state holds of each block and each stack that a delta
     * removes.
     */
    update,
    /**
     * Brings the state in line with the board that a step leaves.
     * It places whatever the step adds, and makes room around each stack
     * whose shape the step grew or formed.
     */
    afterStep,
  },
  /**
   * Gives every block, and every stack that holds no block, a position when
   * a board opens.
   */
  start,
  /**
   * The DAG's six commands, which core registers with the class.
   * They move blocks and stacks, lay the board out again, set how the DAG
   * arranges the board, and collapse or expand a stack.
   */
  commands: graphCommands,
  /**
   * The DAG's four board actions, Copy, Cut, Paste and Layout, which core
   * registers with the class.
   * The menu of a block, a stack or a selection offers Copy and Cut beside
   * core's board actions, and the menu of the board offers Paste and Layout.
   * The menu of a selection that holds only links does not offer Copy or Cut.
   * Under the board lock, the menus offer only Copy and Layout.
   */
  boardActions: graphBoardActions,
  /**
   * The DAG's UI, which draws the board with React Flow, and opens core's
   * menus of board actions.
   */
  ui,
} satisfies Omit<PluginClass, "id">;
