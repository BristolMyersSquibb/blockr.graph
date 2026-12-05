# The DAG plugin

The DAG draws the board as a directed acyclic graph: a node for each
block, an edge for each link and a box for each stack. The constructor
`new_graph_plugin()` makes the DAG plugin, of class
`c("graph_plugin", "plugin")` (see
[`blockr.core::new_plugin()`](https://bristolmyerssquibb.github.io/blockr.core/reference/new_plugin.html)).
Its plugin class has the id
`list(package = "blockr.graph", id = "graph_plugin")`, as
[`blockr.core::plugin_class_id()`](https://bristolmyerssquibb.github.io/blockr.core/reference/new_plugin.html)
gives it. The DAG keeps its state in the board, in three parts:

## Usage

``` r
new_graph_plugin(
  positions = list(),
  layout = graph_layout(),
  collapsed = character()
)
```

## Arguments

- positions:

  Where the node of each block sits on the canvas, by the block's id,
  each a list or a named vector of the numbers `x` and `y`, as
  `list(a = list(x = 120, y = 80))`.

- layout:

  The layout, as
  [`graph_layout()`](https://bristolmyerssquibb.github.io/blockr.graph/dev/reference/graph_layout.md)
  makes it.

- collapsed:

  The ids of the stacks that the DAG shows collapsed, in the order in
  which they collapse.

## Value

A `plugin` object, as
[`blockr.core::new_plugin()`](https://bristolmyerssquibb.github.io/blockr.core/reference/new_plugin.html)
returns it.

## Details

- The positions, in `positions`: where the node of each block sits on
  the canvas, by the block's id, as a point with `x` to the right and
  `y` downwards, in pixels of the canvas. A block's position is the
  centre of its node, which holds its block icon and its name below it.

- The stacks, in `stacks`: what the DAG keeps about a stack, by the
  stack's id, where it keeps anything. That is the position of a stack
  that holds no block, or the place among the collapses of a stack that
  the DAG shows collapsed, with what its collapse moved.

- The layout, in `layout`, as
  [`graph_layout()`](https://bristolmyerssquibb.github.io/blockr.graph/dev/reference/graph_layout.md)
  makes it.

An app script gives the DAG its state as it builds the board, and passes
the plugin to
[`blockr.core::new_board()`](https://bristolmyerssquibb.github.io/blockr.core/reference/new_board.html)
in `plugins`, as in
`new_board(blocks, plugins = list(new_graph_plugin(positions = pos)))`.
A board without the DAG's state gets the default state as it opens,
which holds no position, so the DAG lays the whole board out. A board
that gives some blocks no position opens with those placed beside the
others.

The constructor turns `collapsed`, a vector of stack ids such as `"s1"`,
into an entry in `stacks` for each stack. Each entry holds the stack's
place among the collapses, in the order of `collapsed`, and nothing
moved. So expanding such a stack makes room around its box alone. The
constructor takes no position for a stack, since the DAG places each
stack that holds no block as the board opens. It knows nothing of the
board that holds the plugin. So a position or a collapsed stack that
names what the board lacks reaches the client, which drops it with a
warning as the board opens.

The schema of the state ships beside the class's module, as
`js/graph.schema.json`, and R writes the state by it. So an empty
`positions` or `stacks`, and an empty part of what a collapse moved,
stay JSON objects, where R would otherwise write an empty list as an
array. The class has no method of
[`blockr.core::plugin_version()`](https://bristolmyerssquibb.github.io/blockr.core/reference/new_plugin.html),
so its state is at version 1.

The package lists the class in the `._BLOCKR_MODULES_` that it exports,
with its name, "Workflow", and its module, `js/graph.js` (see
[`blockr.core::read_blocks_yml()`](https://bristolmyerssquibb.github.io/blockr.core/reference/read_blocks_yml.html)).
So
[`blockr.core::available_plugins()`](https://bristolmyerssquibb.github.io/blockr.core/reference/new_plugin.html)
gives the class wherever blockr.graph is available, and
[`blockr.core::serve()`](https://bristolmyerssquibb.github.io/blockr.core/reference/serve.html)
runs the DAG on every board that the app opens.

## Examples

``` r
new_graph_plugin()
#> <graph_plugin> graph_plugin of blockr.graph
#>  $ positions: list()
#>  $ stacks   : Named list()
#>  $ layout   :List of 6
#>   ..$ direction  : chr "TB"
#>   ..$ spacing    : chr "normal"
#>   ..$ placement  : chr "repulsion"
#>   ..$ snap       : logi FALSE
#>   ..$ snap_size  : num 20
#>   ..$ stack_style: chr "bubble"

dag <- new_graph_plugin(
  positions = list(a = list(x = 120, y = 80), b = list(x = 120, y = 200)),
  layout = graph_layout(direction = "LR", spacing = "compact"),
  collapsed = "s1"
)

str(blockr.core::plugin_state(dag))
#> List of 3
#>  $ positions:List of 2
#>   ..$ a:List of 2
#>   .. ..$ x: num 120
#>   .. ..$ y: num 80
#>   ..$ b:List of 2
#>   .. ..$ x: num 120
#>   .. ..$ y: num 200
#>  $ stacks   :List of 1
#>   ..$ s1:List of 2
#>   .. ..$ collapsed: int 1
#>   .. ..$ moved    :List of 2
#>   .. .. ..$ positions: list()
#>   .. .. ..$ stacks   : list()
#>  $ layout   :List of 6
#>   ..$ direction  : chr "LR"
#>   ..$ spacing    : chr "compact"
#>   ..$ placement  : chr "repulsion"
#>   ..$ snap       : logi FALSE
#>   ..$ snap_size  : num 20
#>   ..$ stack_style: chr "bubble"
```
