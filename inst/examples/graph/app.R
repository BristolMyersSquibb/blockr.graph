library(blockr.core)
library(blockr.graph)

# Two linked blocks, which the DAG draws where its state puts them.
# A block's position is a point on the canvas, by the block's id, in pixels,
# with x to the right and y downwards.
# The page of core's basic frontend shows the DAG beside the cards of the
# blocks.
positions <- list(
  a = list(x = 200, y = 150),
  b = list(x = 200, y = 350)
)

# The app runs core's basic frontend and the DAG, and no other plugin.
plugins <- available_plugins()
plugins <- plugins[plugins$id %in% c("basic_frontend_plugin", "graph_plugin"), ]

serve(
  new_board(
    blocks = c(
      a = new_dataset_block("iris"),
      b = new_head_block()
    ),
    links = list(from = "a", to = "b", input = "data"),
    plugins = list(new_graph_plugin(positions = positions))
  ),
  plugins = plugins
)
