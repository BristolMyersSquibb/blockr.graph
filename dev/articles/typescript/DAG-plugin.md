# DAG plugin

The module of the DAG plugin’s class, whose default export is the class
without its id.

## graph

The module of the DAG plugin’s class, graph_plugin of blockr.graph,
which blockr.graph lists in R with the class’s id and the name
“Workflow”. Its default export is the class without its id
(<https://github.com/BristolMyersSquibb/blockr/wiki/Rewrite-1.1.12#a-plugin>).
The class keeps the DAG’s state, and holds what the DAG keeps and how it
moves blocks, in the client alone
(<https://github.com/BristolMyersSquibb/blockr/wiki/Rewrite-1.3.1>). Its
`update`, `afterStep`, `start` and commands give the same positions for
the same board wherever they run, since none reads anything on the page.
The board actions and the `ui` read the page, as the clipboard and where
the user right-clicked. The client guide follows how the class starts on
a board, how its commands and its `afterStep` change the state, and how
its `ui` draws the board
(<https://bristolmyerssquibb.github.io/blockr.graph/dev/articles/client.html>).

### api

> `const` **api**: `1` = `1`

Defined in:
[srcts/modules/graph/index.ts:38](https://github.com/BristolMyersSquibb/blockr.graph/blob/35571366dfd9d546532be2c62178eb7c5709655a/srcts/modules/graph/index.ts#L38)

The major of core’s JS API that the module was built against, which core
checks when it loads the module.

------------------------------------------------------------------------

### default

> **default**: `object`

Defined in:
[srcts/modules/graph/index.ts:41](https://github.com/BristolMyersSquibb/blockr.graph/blob/35571366dfd9d546532be2c62178eb7c5709655a/srcts/modules/graph/index.ts#L41)

The DAG plugin’s class without its id.

#### Type Declaration

| Name | Type | Default value | Description | Defined in |
|----|----|----|----|----|
|  `state` | `object` | \- | What the DAG keeps in the board, at /plugins/blockr.graph/graph_plugin: where each block sits, what it keeps about stacks, and how it arranges the board. The store checks it against the schema after every change. | [srcts/modules/graph/index.ts:48](https://github.com/BristolMyersSquibb/blockr.graph/blob/35571366dfd9d546532be2c62178eb7c5709655a/srcts/modules/graph/index.ts#L48) |
| `state.schema` | `Readonly`\<`Record`\<`string`, `Json`\>\> | \- | The schema of the state, which the build generates from the state’s types, and by which R writes the state of a board. | [srcts/modules/graph/index.ts:53](https://github.com/BristolMyersSquibb/blockr.graph/blob/35571366dfd9d546532be2c62178eb7c5709655a/srcts/modules/graph/index.ts#L53) |
| `state.default` | `GraphState` | `defaultState` | The state of a board that opens without one. It holds no position, so the class’s `start` lays the whole board out. | [srcts/modules/graph/index.ts:58](https://github.com/BristolMyersSquibb/blockr.graph/blob/35571366dfd9d546532be2c62178eb7c5709655a/srcts/modules/graph/index.ts#L58) |
| `state.update()` | (`delta`, `board`, `plugin`) =\> `Patch`\[\] | \- | Drops what the state holds of each block and each stack that a delta removes. | [srcts/modules/graph/index.ts:63](https://github.com/BristolMyersSquibb/blockr.graph/blob/35571366dfd9d546532be2c62178eb7c5709655a/srcts/modules/graph/index.ts#L63) |
| `state.afterStep()` | (`board`, `before`, `plugin`) =\> `Patch`\[\] | \- | Brings the state in line with the board that a step leaves. It places whatever the step adds, and makes room around each stack whose shape the step grew or formed. | [srcts/modules/graph/index.ts:69](https://github.com/BristolMyersSquibb/blockr.graph/blob/35571366dfd9d546532be2c62178eb7c5709655a/srcts/modules/graph/index.ts#L69) |
|  [`start()`](https://rdrr.io/r/stats/start.html) | (`args`) =\> `undefined` | \- | Gives every block, and every stack that holds no block, a position when a board opens. | [srcts/modules/graph/index.ts:75](https://github.com/BristolMyersSquibb/blockr.graph/blob/35571366dfd9d546532be2c62178eb7c5709655a/srcts/modules/graph/index.ts#L75) |
|  `commands` | `Command`\<`Json`, `unknown`\>\[\] | `graphCommands` | The DAG’s six commands, which core registers with the class. They move blocks and stacks, lay the board out again, set how the DAG arranges the board, and collapse or expand a stack. | [srcts/modules/graph/index.ts:81](https://github.com/BristolMyersSquibb/blockr.graph/blob/35571366dfd9d546532be2c62178eb7c5709655a/srcts/modules/graph/index.ts#L81) |
|  `boardActions` | readonly `Omit`\<`BoardAction`, `"package"`\>\[\] | `graphBoardActions` | The DAG’s four board actions, Copy, Cut, Paste and Layout, which core registers with the class. The menu of a block, a stack or a selection offers Copy and Cut beside core’s board actions, and the menu of the board offers Paste and Layout. The menu of a selection that holds only links does not offer Copy or Cut. Under the board lock, the menus offer only Copy and Layout. | [srcts/modules/graph/index.ts:90](https://github.com/BristolMyersSquibb/blockr.graph/blob/35571366dfd9d546532be2c62178eb7c5709655a/srcts/modules/graph/index.ts#L90) |
|  `ui` | `PluginModule` | \- | The DAG’s UI, which draws the board with React Flow, and opens core’s menus of board actions. | [srcts/modules/graph/index.ts:95](https://github.com/BristolMyersSquibb/blockr.graph/blob/35571366dfd9d546532be2c62178eb7c5709655a/srcts/modules/graph/index.ts#L95) |
