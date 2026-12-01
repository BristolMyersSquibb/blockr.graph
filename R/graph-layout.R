#' The layout of the DAG
#'
#' The layout holds how the DAG arranges the board: the way that the board
#' runs and its gaps, which laying the board out again follows, how a block
#' that a step adds gets its place, whether the DAG snaps the positions that
#' it sets, and how it draws a stack.
#' The constructor [new_graph_plugin()] takes the layout that a board starts
#' with.
#'
#' Under `"repulsion"`, the default, the DAG keeps what a step adds where it
#' starts, such as between the two blocks of a link that a block is inserted
#' into.
#' It then moves the blocks around it, the nearest the most, to make room.
#' Under `"beside"`, it moves what a step adds to the nearest free spot
#' instead, and moves no other block.
#'
#' Under the stack style `"bubble"`, the DAG draws a stack that shows its
#' blocks as a rounded shape that holds each of them, and bends around every
#' block that the stack does not hold.
#' Under `"hull"`, it draws the convex hull of the blocks, with round corners.
#' Under `"box"`, it draws a box around them.
#' Each way, it keeps every block that the stack does not hold out of the
#' bubble, the hull or the box.
#' The default comes from the blockr option `stack_style`, so an app sets it
#' with `options(blockr.stack_style = "box")`, and a deployment with the
#' environment variable `BLOCKR_STACK_STYLE`.
#' A board keeps the stack style that it was saved with.
#'
#' @param direction `"TB"`, from top to bottom, or `"LR"`, from left to right.
#' @param spacing `"normal"`, `"compact"` or `"loose"`: the gaps between
#'   blocks and between ranks.
#' @param placement `"repulsion"` or `"beside"`: how what a step adds gets its
#'   place.
#' @param snap Whether every position that the DAG sets snaps to a multiple of
#'   `snap_size`.
#' @param snap_size The size that positions snap to, in pixels of the canvas.
#' @param stack_style `"bubble"`, `"hull"` or `"box"`: how the DAG draws a
#'   stack that shows its blocks. It defaults to the blockr option
#'   `stack_style`, or to `"bubble"` where that is not set.
#'
#' @return An object of class `graph_layout`, a list of the six settings.
#'
#' @examples
#' graph_layout()
#'
#' graph_layout(direction = "LR", placement = "beside", snap = TRUE)
#'
#' graph_layout(stack_style = "box")
#'
#' @export
graph_layout <- function(direction = c("TB", "LR"),
                         spacing = c("normal", "compact", "loose"),
                         placement = c("repulsion", "beside"),
                         snap = FALSE, snap_size = 20,
                         stack_style = blockr_option("stack_style", "bubble")) {

  if (!is_bool(snap)) {
    blockr_abort(
      "Whether the DAG snaps positions is expected to be `TRUE` or `FALSE`.",
      class = "graph_layout_invalid"
    )
  }

  if (!is_number(snap_size) || snap_size <= 0) {
    blockr_abort(
      "The size that the DAG snaps positions to is expected to be a number ",
      "above 0.",
      class = "graph_layout_invalid"
    )
  }

  if (!is_string(stack_style) ||
        !stack_style %in% c("bubble", "hull", "box")) {
    blockr_abort(
      "The stack style of the DAG is expected to be \"bubble\", \"hull\" ",
      "or \"box\".",
      class = "graph_layout_invalid"
    )
  }

  structure(
    list(
      direction = match.arg(direction),
      spacing = match.arg(spacing),
      placement = match.arg(placement),
      snap = snap,
      snap_size = snap_size,
      stack_style = stack_style
    ),
    class = "graph_layout"
  )
}
