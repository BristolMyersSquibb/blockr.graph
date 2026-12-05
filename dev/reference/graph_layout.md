# The layout of the DAG

The layout holds how the DAG arranges the board: the way that the board
runs and its gaps, which laying the board out again follows, how a block
that a step adds gets its place, whether the DAG snaps the positions
that it sets, and how it draws a stack. The constructor
[`new_graph_plugin()`](https://bristolmyerssquibb.github.io/blockr.graph/dev/reference/new_graph_plugin.md)
takes the layout that a board starts with.

## Usage

``` r
graph_layout(
  direction = c("TB", "LR"),
  spacing = c("normal", "compact", "loose"),
  placement = c("repulsion", "beside"),
  snap = FALSE,
  snap_size = 20,
  stack_style = blockr_option("stack_style", "bubble")
)
```

## Arguments

- direction:

  `"TB"`, from top to bottom, or `"LR"`, from left to right.

- spacing:

  `"normal"`, `"compact"` or `"loose"`: the gaps between blocks and
  between ranks.

- placement:

  `"repulsion"` or `"beside"`: how what a step adds gets its place.

- snap:

  Whether every position that the DAG sets snaps to a multiple of
  `snap_size`.

- snap_size:

  The size that positions snap to, in pixels of the canvas.

- stack_style:

  `"bubble"`, `"hull"` or `"box"`: how the DAG draws a stack that shows
  its blocks. It defaults to the blockr option `stack_style`, or to
  `"bubble"` where that is not set.

## Value

An object of class `graph_layout`, a list of the six settings.

## Details

Under `"repulsion"`, the default, the DAG keeps what a step adds where
it starts, such as between the two blocks of a link that a block is
inserted into. It then moves the blocks around it, the nearest the most,
to make room. Under `"beside"`, it moves what a step adds to the nearest
free spot instead, and moves no other block.

Under the stack style `"bubble"`, the DAG draws a stack that shows its
blocks as a rounded shape that holds each of them, and bends around
every block that the stack does not hold. Under `"hull"`, it draws the
convex hull of the blocks, with round corners. Under `"box"`, it draws a
box around them. Each way, it keeps every block that the stack does not
hold out of the bubble, the hull or the box. The default comes from the
blockr option `stack_style`, so an app sets it with
`options(blockr.stack_style = "box")`, and a deployment with the
environment variable `BLOCKR_STACK_STYLE`. A board keeps the stack style
that it was saved with.

## Examples

``` r
graph_layout()
#> $direction
#> [1] "TB"
#> 
#> $spacing
#> [1] "normal"
#> 
#> $placement
#> [1] "repulsion"
#> 
#> $snap
#> [1] FALSE
#> 
#> $snap_size
#> [1] 20
#> 
#> $stack_style
#> [1] "bubble"
#> 
#> attr(,"class")
#> [1] "graph_layout"

graph_layout(direction = "LR", placement = "beside", snap = TRUE)
#> $direction
#> [1] "LR"
#> 
#> $spacing
#> [1] "normal"
#> 
#> $placement
#> [1] "beside"
#> 
#> $snap
#> [1] TRUE
#> 
#> $snap_size
#> [1] 20
#> 
#> $stack_style
#> [1] "bubble"
#> 
#> attr(,"class")
#> [1] "graph_layout"

graph_layout(stack_style = "box")
#> $direction
#> [1] "TB"
#> 
#> $spacing
#> [1] "normal"
#> 
#> $placement
#> [1] "repulsion"
#> 
#> $snap
#> [1] FALSE
#> 
#> $snap_size
#> [1] 20
#> 
#> $stack_style
#> [1] "box"
#> 
#> attr(,"class")
#> [1] "graph_layout"
```
