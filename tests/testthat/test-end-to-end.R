# End-to-end tests of the example apps, through shinytest2.
# Core's client and the DAG's run on the page in Chrome, under core's basic
# frontend, and the app runs in another R process.
# Each test acts on the page as a user does, and reads what the page gives:
# the board, with the DAG's state.
# They check what the tests of the DAG's UI on happy-dom cannot check, since
# happy-dom lays nothing out: the gestures that drag, the keys and the height
# that the canvas takes of its own.

test_that("the DAG draws the board in core's basic frontend", {

  app <- local_example_app("stacks")
  wait_for_dag(app)

  expect_identical(
    app_nodes(app),
    c(
      "b:bod", "b:bound", "b:cw", "b:head", "b:iris", "b:joined",
      "s:joins", "s:spare"
    )
  )

  # Core's basic frontend gives a plugin's section no height, so the canvas
  # takes half of the window's 900 pixels.
  dag <- box_of(app, "document.querySelector('.blockr-graph')")
  expect_equal(dag[["height"]], 450)

  # The view fits the board, at most at 100%.
  expect_lte(app_zoom(app), 1)
})

test_that("the DAG takes core's dark mode in a container of the light mode", {

  app <- local_example_app("stacks")
  wait_for_dag(app)

  # The element that holds the DAG keeps the light mode while core's mode is
  # dark.
  # The DAG's element and its toolbar are then of the dark mode, and the
  # toolbar draws in the colour of popover that blockr.ui's theme variables
  # give the dark mode, which differs from that of the light mode.
  modes <- app$get_js(
    "(() => {
      const root = document.documentElement;
      const graph = document.querySelector('.blockr-graph');
      const toolbar = document.querySelector('.blockr-graph-toolbar');
      const painted = () => getComputedStyle(toolbar).backgroundColor;
      root.setAttribute('data-bk-mode', 'light');
      const light = painted();
      root.setAttribute('data-bk-mode', 'dark');
      graph.parentElement.style.colorScheme = 'light';
      const probe = document.createElement('div');
      probe.style.background = 'var(--bk-color-popover)';
      document.body.append(probe);
      const popover = getComputedStyle(probe).backgroundColor;
      probe.remove();
      return {
        graph: getComputedStyle(graph).colorScheme,
        toolbar: getComputedStyle(toolbar).colorScheme,
        popover: painted() === popover,
        changed: painted() !== light
      };
    })()"
  )

  expect_identical(modes[["graph"]], "dark")
  expect_identical(modes[["toolbar"]], "dark")
  expect_true(modes[["popover"]])
  expect_true(modes[["changed"]])
})

test_that("the DAG keeps where a drag moves a block once the drag ends", {

  app <- local_example_app("stacks")
  wait_for_dag(app)

  before <- app_position(app, "iris")
  zoom <- app_zoom(app)
  from <- center_of(app, block_icon_js("iris"))

  drag_mouse(
    app,
    from,
    from + c(x = 60, y = 40),
    held = function() {
      # The DAG keeps the moves in its component while the drag lasts.
      expect_equal(app_position(app, "iris"), before)
    }
  )

  wait_until(
    function() !identical(app_position(app, "iris"), before),
    function() "the DAG to keep the new position of iris"
  )

  # The block moves as far as the pointer did once the drag started, on the
  # canvas's scale, give or take the rounding of the pointer's pixels.
  expect_lte(
    max(
      abs(app_position(app, "iris") - before - c(x = 60 - NUDGE, y = 40) / zoom)
    ),
    1
  )
})

test_that("a block dropped on another stack's shape lands beside the stack", {

  app <- local_example_app("stacks")
  wait_for_dag(app)

  before <- app_position(app, "head")

  drag_mouse(
    app,
    center_of(app, block_icon_js("head")),
    shape_point(app, "cw")
  )

  wait_until(
    function() !identical(app_position(app, "head"), before),
    function() "the DAG to keep the new position of head"
  )

  # The step that moves the block holds no change of a stack.
  expect_identical(app_stack_blocks(app, "joins"), c("bod", "cw", "joined"))

  # The drop leaves the node of head in the padding around cw, which the
  # shape of Joins holds, and the DAG moves head out of the padding around
  # each block of Joins.
  node_js <- function(block) {
    paste0(
      "document.querySelector(\".react-flow__node[data-id='b:", block, "']\")"
    )
  }
  outside <- function() {
    padding <- 20 * app_zoom(app)
    head <- box_of(app, node_js("head"))
    all(
      lgl_ply(
        app_stack_blocks(app, "joins"),
        function(block) {
          other <- box_of(app, node_js(block))
          max(
            other[["x"]] - padding - head[["x"]] - head[["width"]],
            head[["x"]] - other[["x"]] - other[["width"]] - padding,
            other[["y"]] - padding - head[["y"]] - head[["height"]],
            head[["y"]] - other[["y"]] - other[["height"]] - padding
          ) > 0
        }
      )
    )
  }
  wait_until(outside, function() "the DAG to move head off the stack Joins")
})

test_that("the Layout menu draws the stacks as boxes, which undo takes back", {

  app <- local_example_app("stacks")
  wait_for_dag(app)

  joins <- paste0(
    "document.querySelector(",
    "'.react-flow__node[data-id=\"s:joins\"] .blockr-graph-stack')"
  )
  style <- function() app$get_js(paste0(joins, ".dataset.style"))
  expect_identical(style(), "bubble")

  # Layout, on the DAG's toolbar, opens its menu, whose row Box sets the
  # stack style.
  click_at(
    app,
    center_of(
      app,
      "document.querySelector('.blockr-graph-toolbar [aria-label=Layout]')"
    )
  )
  app$wait_for_js("document.querySelector('[role=menu]') !== null")
  click_row(app, "Box")

  wait_until(
    function() identical(style(), "box"),
    function() "the stack Joins to draw its box"
  )
  expect_identical(app_dag(app)[["layout"]][["stack_style"]], "box")
  expect_true(
    app$get_js(
      paste0(joins, ".querySelector('.blockr-graph-stack-shape') === null")
    )
  )
  expect_identical(
    app$get_js(paste0("getComputedStyle(", joins, ").borderTopStyle")),
    "solid"
  )

  click_at(
    app,
    center_of(
      app,
      paste0(
        "[...document.querySelectorAll('button')]",
        ".find(b => b.textContent.trim() === 'Undo')"
      )
    )
  )

  wait_until(
    function() identical(style(), "bubble"),
    function() "the undo to draw the stack Joins as a shape again"
  )
  expect_identical(app_dag(app)[["layout"]][["stack_style"]], "bubble")
})

test_that("a link drawn to a variadic block's placeholder takes a place", {

  app <- local_example_app("stacks")
  wait_for_dag(app)

  drag_mouse(
    app,
    center_of(app, handle_js("iris", "out-bottom")),
    center_of(app, handle_js("bound", "next"))
  )

  wait_until(
    function() nrow(app_links(app)) == 5L,
    function() "the board to gain a link"
  )

  links <- app_links(app)
  expect_identical(
    links[links$to == "bound", c("from", "input")],
    data.frame(from = c("head", "iris"), input = c("", "")),
    ignore_attr = TRUE
  )
})

test_that("a link dropped on an input that is fed says why it adds none", {

  app <- local_example_app("stacks")
  wait_for_dag(app)

  # The handle of the input y, which a link feeds, is named after the link.
  to <- center_of(
    app,
    paste0(
      "document.querySelector(\".react-flow__node[data-id='b:joined'] ",
      ".react-flow__handle[data-handleid^='in:y#']\")"
    )
  )
  drag_mouse(app, center_of(app, handle_js("iris", "out-bottom")), to)

  app$wait_for_js("document.querySelector('.blockr-graph-refusal') !== null")

  expect_match(
    app$get_js("document.querySelector('.blockr-graph-refusal').textContent"),
    "feeds the input \"y\" of block \"joined\" already",
    fixed = TRUE
  )
  expect_identical(nrow(app_links(app)), 4L)

  # The message shows where the user dropped the link.
  refusal <- box_of(app, "document.querySelector('.blockr-graph-refusal')")
  expect_lte(abs(refusal[["x"]] - (to[["x"]] + 8)), 2)
  expect_lte(abs(refusal[["y"]] - (to[["y"]] + 8)), 2)
})

test_that("a link dropped on the canvas appends a block at the drop", {

  app <- local_example_app("stacks")
  wait_for_dag(app)

  # A spot at the canvas's lower left, which no node covers.
  # It keeps 60 pixels from the canvas's edge, since React Flow pans the view
  # while the user drags a link within 40 pixels of the edge.
  # It lies at a whole pixel, as Chrome gives the page the pointer, while the
  # DAG's element can sit at a fraction of a pixel, below the text of core's
  # basic frontend.
  # So the drop lands where the test reckons it.
  dag <- box_of(app, "document.querySelector('.blockr-graph')")
  to <- round(c(x = dag[["x"]] + 60, y = dag[["y"]] + dag[["height"]] - 60))
  expect_identical(
    app$get_js(
      paste0(
        "document.elementFromPoint(", to[["x"]], ", ", to[["y"]], ")",
        ".closest('.react-flow__node') === null"
      )
    ),
    TRUE
  )
  drop <- canvas_point(app, to)

  before <- app_blocks(app)
  drag_mouse(app, center_of(app, handle_js("iris", "out-bottom")), to)

  # Append block's quick action opens at the drop, with the block classes.
  app$wait_for_js("document.querySelector('[role=menu]') !== null")
  click_row(app, "head/tail block")

  wait_until(
    function() length(app_blocks(app)) == length(before) + 1L,
    function() "the board to gain the appended block"
  )

  added <- setdiff(app_blocks(app), before)
  links <- app_links(app)
  expect_identical(links[links$to == added, "from"], "iris")
  expect_lte(max(abs(app_position(app, added) - drop)), 1)
})

test_that("Ctrl+C and Ctrl+V paste the block near the middle, on nothing", {

  app <- local_example_app("stacks")
  wait_for_dag(app)

  # Chrome lets the page write the clipboard, and read it for the check below,
  # for every origin, until the test ends.
  page <- app$get_chromote_session()
  for (name in c("clipboard-read", "clipboard-write")) {
    page$parent$Browser$setPermission(
      permission = list(name = name),
      setting = "granted"
    )
  }
  withr::defer(page$parent$Browser$resetPermissions())

  click_at(app, center_of(app, block_icon_js("bod")))
  press_key(app, "c", "KeyC", 67L, CTRL)

  # Copy puts the JSON board on the system's clipboard, whose text the
  # browser's paste hands the page.
  copied <- page$Runtime$evaluate(
    "navigator.clipboard.readText().catch((e) => 'No read: ' + e)",
    awaitPromise = TRUE,
    userGesture = TRUE
  )
  expect_match(copied[["result"]][["value"]], "\"format\"", fixed = TRUE)

  dag <- box_of(app, "document.querySelector('.blockr-graph')")
  middle <- canvas_point(
    app,
    c(
      x = dag[["x"]] + dag[["width"]] / 2,
      y = dag[["y"]] + dag[["height"]] / 2
    )
  )

  before <- app_blocks(app)
  press_paste(app)

  wait_until(
    function() length(app_blocks(app)) == length(before) + 1L,
    function() "the board to gain the pasted block"
  )

  added <- setdiff(app_blocks(app), before)
  expect_identical(app_board(app)[["blocks"]][[added]][["name"]], "Dataset")

  # The view's middle lies in the box of the stack Joins, so the block lands
  # at the free spot nearest the middle, whose node meets no other node and
  # no stack's shape. The shape takes the pointer, so the points of the
  # pasted node that lie in it find it among the elements under them.
  expect_lte(sqrt(sum((app_position(app, added) - middle)^2)), 250)
  met <- app$get_js(
    sprintf(
      "(() => {
        const nodes = [
          ...document.querySelectorAll('.blockr-graph .react-flow__node')
        ];
        const box = (n) => n.getBoundingClientRect();
        const pasted = box(nodes.find((n) => n.dataset.id === 'b:%s'));
        const boxed = nodes.filter((n) => n.dataset.id !== 'b:%s').filter(
          (n) => n.querySelector('.blockr-graph-stack-shape') === null
        ).filter((n) => {
          const r = box(n);
          return r.left < pasted.right && pasted.left < r.right &&
            r.top < pasted.bottom && pasted.top < r.bottom;
        }).map((n) => n.dataset.id);
        const shaped = [0, 0.5, 1].flatMap((i) => [0, 0.5, 1].flatMap((j) =>
          document.elementsFromPoint(
            pasted.left + i * pasted.width,
            pasted.top + j * pasted.height
          ).flatMap((el) => {
            const shape = el.closest('.blockr-graph-stack-shape');
            return shape === null ? [] :
              [shape.closest('.react-flow__node').dataset.id];
          })
        ));
        return [...new Set([...boxed, ...shaped])];
      })()",
      added,
      added
    )
  )
  expect_length(met, 0L)
})

test_that("a paste with nothing to paste says why in a toast", {

  app <- local_example_app("stacks")
  wait_for_dag(app)

  # Chrome refuses the page a read of the clipboard, for every origin, until
  # the test ends.
  page <- app$get_chromote_session()
  page$parent$Browser$setPermission(
    permission = list(name = "clipboard-read"),
    setting = "denied"
  )
  withr::defer(page$parent$Browser$resetPermissions())

  # Waits for a toast of core's basic frontend with the message, and returns
  # whether the DAG showed a message of its own on the canvas.
  toast <- function(message) {
    app$wait_for_js(
      sprintf("document.body.innerText.includes('%s')", message)
    )
    app$get_js("document.querySelector('.blockr-graph-refusal') !== null")
  }

  before <- app_blocks(app)

  # The toolbar's Paste reads the clipboard of its own accord, which Chrome
  # refuses, and the page has copied nothing.
  click_at(
    app,
    center_of(
      app,
      "document.querySelector('.blockr-graph-toolbar [aria-label=\"Paste\"]')"
    )
  )
  expect_false(toast("The browser did not let the page read the clipboard."))

  # Ctrl+V pastes what the browser's own paste hands the page, for which
  # Chrome asks no permission: here, an empty clipboard.
  page$parent$Browser$setPermission(
    permission = list(name = "clipboard-write"),
    setting = "granted"
  )
  page$Runtime$evaluate(
    "navigator.clipboard.writeText('')",
    awaitPromise = TRUE,
    userGesture = TRUE
  )
  click_at(app, center_of(app, block_icon_js("bod")))
  press_paste(app)
  expect_false(toast("The clipboard holds no board objects to paste."))

  expect_identical(app_blocks(app), before)
})

test_that("the arrow keys move the selected block, in one step", {

  app <- local_example_app("stacks")
  wait_for_dag(app)

  before <- app_position(app, "iris")
  click_at(app, center_of(app, block_icon_js("iris")))

  for (i in 1:3) {
    press_key(app, "ArrowRight", key_code = 39L)
  }

  # The DAG runs the presses as one step only once the user pauses.
  expect_equal(app_position(app, "iris"), before)

  wait_until(
    function() !identical(app_position(app, "iris"), before),
    function() "the DAG to keep the moves of the arrow keys"
  )

  expect_equal(app_position(app, "iris") - before, c(x = 15, y = 0))
})

test_that("under the board lock, a drag moves blocks and changes no more", {

  app <- local_example_app("locked")
  wait_for_dag(app)

  expect_identical(
    app$get_js(
      "document.querySelectorAll('.react-flow__handle.connectable').length"
    ),
    0L
  )

  drag_mouse(
    app,
    center_of(app, handle_js("iris", "out-bottom")),
    center_of(app, handle_js("joined", "in:y"))
  )

  before <- app_position(app, "head")
  drag_mouse(
    app,
    center_of(app, block_icon_js("head")),
    shape_point(app, "cw")
  )

  wait_until(
    function() !identical(app_position(app, "head"), before),
    function() "the DAG to keep the new position of head"
  )

  expect_identical(nrow(app_links(app)), 2L)
  expect_identical(app_stack_blocks(app, "joins"), c("bod", "cw", "joined"))
})
