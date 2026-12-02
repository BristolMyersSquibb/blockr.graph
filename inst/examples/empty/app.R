library(blockr.core)
library(blockr.graph)

# An empty board, whose page in core's basic frontend shows the DAG.
# The DAG says that the board holds no blocks yet.
# A right click on its canvas opens core's menu of the board, whose Add block
# adds a block where the user clicked.

# The app runs core's basic frontend and the DAG, and no other plugin.
plugins <- available_plugins()
plugins <- plugins[plugins$id %in% c("basic_frontend_plugin", "graph_plugin"), ]

serve(
  new_board(
    plugins = list(new_graph_plugin()),
    id = "board"
  ),
  plugins = plugins
)
