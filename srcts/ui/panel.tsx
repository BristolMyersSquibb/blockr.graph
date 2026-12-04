// The DAG's panel of advanced actions, which it docks at the bottom of its
// element, below the canvas, as the `advanced` of the DAG's calls of
// core.boardActions.menu() and trigger()
// (https://github.com/BristolMyersSquibb/blockr/wiki/Rewrite-1.3.2#its-advanced-actions).
//
// 1. The user opens Edit link on a link, through the link's menu and the open
//    icon of its quick action.
// 2. Core calls the DAG's `advanced`.
// 3. The DAG docks its panel below the canvas, which shrinks to what the panel
//    leaves above it, pans the canvas where the link would lie below it
//    (./panel-place.ts), and has core mount the form in the panel.
// 4. Once done() ends the advanced action, the DAG closes the panel.
//
// An advanced action on the board, such as the block picker of Add block, and
// one on a selection, such as the form of Create stack, show there too.
// The DAG hands every call the same `advanced`, so that the panel shows one
// advanced action at a time: core ends the one that it showed as it opens
// another there.
// Where the element has no room for the panel below the canvas, the DAG hands
// that call no `advanced`, and the frontend shows the advanced action in its
// own place.
//
// The panel takes the keyboard's focus as it opens, and gives the focus back
// to the DAG's element as it closes with the focus in it.
// The panel closes as its advanced action ends, and as the user closes it, by
// its button or Escape.
// Escape on the canvas closes it as well.

import type { BlockId, Board, BoardObject, CoreApi, FrontendModule, Target } from "@blockr/core";
import { Button } from "@blockr/ui";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { ReactElement, RefObject } from "react";
import { stackOf } from "../geometry/index.ts";
import { idOf, stackNode } from "./ids.ts";
import { hasRoom, revealPan } from "./panel-place.ts";
import type { Rect } from "./panel-place.ts";

// What core hands a place of advanced actions, and what the place returns.
type Place = NonNullable<FrontendModule["advanced"]>;
type PlaceArgs = Parameters<Place>[0];

// The advanced action that the panel shows: what core handed the panel, and
// how many mounts the panel has made since it opened, so that each mount
// takes an element of its own.
interface Shown {
  readonly args: PlaceArgs;
  readonly mounts: number;
}

export interface PanelParts {
  readonly core: CoreApi;
  // The DAG's element, at whose bottom the panel docks.
  readonly element: () => HTMLElement | null;
  // The element of the canvas, above the panel.
  readonly stage: () => HTMLElement | null;
  // Pans the canvas by the distance given, on the screen.
  readonly pan: (by: { readonly x: number; readonly y: number }) => void;
}

export interface Panel {
  // The `advanced` of a call of menu() or trigger() on the target, or
  // undefined where the element has no room for the panel below the canvas,
  // or the DAG draws nothing of the target.
  readonly advanced: (target: Target) => Place | undefined;
  // Closes the panel, as Escape on the canvas does, and says whether it was
  // open.
  readonly close: () => boolean;
  // The panel, while it shows an advanced action.
  readonly view: ReactElement | null;
}

export function usePanel({ core, element, stage, pan }: PanelParts): Panel {
  const [shown, setShown] = useState<Shown | null>(null);
  const shownRef = useRef<Shown | null>(null);
  const section = useRef<HTMLElement>(null);
  const parts = useRef({ core, element, stage, pan });
  useEffect(() => {
    parts.current = { core, element, stage, pan };
  }, [core, element, stage, pan]);

  const show = useCallback((next: Shown | null) => {
    const held = section.current;
    if (next === null && held?.contains(held.ownerDocument.activeElement) === true) {
      parts.current.element()?.focus({ preventScroll: true });
    }
    shownRef.current = next;
    setShown(next);
  }, []);

  // Pans the canvas so that the object of the target that the panel shows
  // lies within the canvas above the panel.
  const reveal = useCallback(() => {
    const target = shownRef.current?.args.target;
    const { core: api, element: frameOf, stage: stageOf, pan: by } = parts.current;
    const [frame, canvas] = [frameOf(), stageOf()];
    if (target === undefined || frame === null || canvas === null || "board" in target) return;
    const box = objectBox(frame, api.store.board(), target);
    const y = box === undefined ? 0 : revealPan(box, canvas.getBoundingClientRect().height);
    if (y !== 0) by({ x: 0, y });
  }, []);
  useLayoutEffect(() => {
    if (shown !== null) reveal();
  }, [shown, reveal]);

  // The place that the DAG hands core, the same function for every call.
  // The panel closes once core ends the advanced action that it shows, but
  // not once core ends one that the panel no longer shows.
  const place = useMemo<Place>(
    () => (args) => {
      show({ args, mounts: (shownRef.current?.mounts ?? 0) + 1 });
      return () => {
        if (shownRef.current?.args === args) show(null);
      };
    },
    [show],
  );

  const close = useCallback(() => {
    const current = shownRef.current;
    if (current === null) return false;
    current.args.close();
    show(null);
    return true;
  }, [show]);

  const advanced = useCallback(
    (target: Target): Place | undefined => {
      const el = element();
      const box = el === null ? undefined : objectBox(el, core.store.board(), target);
      return el !== null && box !== undefined && hasRoom(el.getBoundingClientRect()) ? place : undefined;
    },
    [core, element, place],
  );

  const view = shown === null ? null : <PanelView section={section} shown={shown} onClose={close} onResize={reveal} />;
  return { advanced, close, view };
}

function PanelView({
  section,
  shown,
  onClose,
  onResize,
}: {
  section: RefObject<HTMLElement | null>;
  shown: Shown;
  onClose: () => void;
  // Called as the panel's height changes, as where the advanced action draws
  // more, which the canvas above it loses.
  onResize: () => void;
}): ReactElement {
  const { args, mounts } = shown;
  useLayoutEffect(() => {
    const el = section.current;
    if (el === null) return;
    const observer = new ResizeObserver(() => {
      onResize();
    });
    observer.observe(el);
    return () => {
      observer.disconnect();
    };
  }, [section, onResize]);
  // The panel takes the focus as it shows each advanced action, once core has
  // given it back to where the user opened the menu from, as the menu closed.
  useEffect(() => {
    const el = section.current;
    if (el === null) return;
    const frame = requestAnimationFrame(() => {
      if (!el.contains(el.ownerDocument.activeElement)) el.focus({ preventScroll: true });
    });
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [section, mounts]);
  return (
    <section
      ref={section}
      className="blockr-graph-panel"
      aria-label={args.title}
      tabIndex={-1}
      onKeyDown={(event) => {
        if (event.key !== "Escape" || event.defaultPrevented) return;
        event.preventDefault();
        onClose();
      }}
    >
      <header className="blockr-graph-panel-header">
        <h2 className="blockr-graph-panel-title">{args.title}</h2>
        <Button variant="quiet" className="blockr-graph-panel-control" aria-label="Close" onPress={onClose}>
          <svg width={16} height={16} viewBox="0 0 16 16" aria-hidden="true" className="blockr-graph-icon">
            <path d="M4 4 L12 12 M12 4 L4 12" />
          </svg>
        </Button>
      </header>
      <PanelBody key={mounts} args={args} />
    </section>
  );
}

// The element in which core mounts the advanced action, a new one for each
// mount, as core's dialog mounts one.
// The panel calls core's mount() once React has finished the work in which it
// committed the element.
// Where the element has gone by then, the panel does not call mount().
// Core's forms draw with flushSync().
// Within React's work, its effects included, flushSync() flushes nothing.
// React would then log an error, and draw the form only after mount() had
// returned.
// Core unmounts the advanced action once React has finished the work in which
// the element went.
// A module written in React then unmounts its own root at once, before core
// empties the element.
// Within that work, React would put the unmount off until core had emptied the
// element, and then fail to remove what it drew.
// Core runs the cleanup of an async render() only once the render() resolves.
// That may be after core has unmounted the advanced action.
// A new element for each mount keeps such a late cleanup from emptying the
// next mount.
function PanelBody({ args }: { args: PlaceArgs }): ReactElement {
  const body = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = body.current;
    if (el === null) return;
    let unmount: (() => void) | undefined;
    let gone = false;
    queueMicrotask(() => {
      if (!gone) unmount = args.mount(el);
    });
    return () => {
      gone = true;
      queueMicrotask(() => {
        unmount?.();
      });
    };
  }, [args]);
  return <div ref={body} className="blockr-graph-panel-body" />;
}

// The box on the screen, relative to the DAG's element, of what the target is
// about: the toolbar for the board, the node of a block, or of its collapsed
// stack, for a block and for an input of a block, the node of a stack, the
// edge of a link, and the box around them for a selection. It is undefined
// where the DAG draws none of them.
export function objectBox(el: HTMLElement, board: Board, target: Target): Rect | undefined {
  const frame = el.getBoundingClientRect();
  const relative = (rects: readonly DOMRect[]): Rect | undefined => {
    if (rects.length === 0) return undefined;
    const left = Math.min(...rects.map((rect) => rect.left));
    const top = Math.min(...rects.map((rect) => rect.top));
    const right = Math.max(...rects.map((rect) => rect.right));
    const bottom = Math.max(...rects.map((rect) => rect.bottom));
    return { left: left - frame.left, top: top - frame.top, width: right - left, height: bottom - top };
  };
  if ("board" in target) {
    const toolbar = el.querySelector(".blockr-graph-toolbar");
    return toolbar === null ? undefined : relative([toolbar.getBoundingClientRect()]);
  }
  const objects: readonly BoardObject[] = "selection" in target ? target.selection : ["input" in target ? { block: target.block } : target];
  const stacks = stackOf(board);
  const rects = objects.flatMap((object) => {
    const drawn = drawnOf(el, object, stacks);
    return drawn === null ? [] : [drawn.getBoundingClientRect()];
  });
  return relative(rects);
}

// The element that draws a board object: its node or its edge, or the node of
// the collapsed stack that hides a block.
function drawnOf(el: HTMLElement, object: BoardObject, stacks: ReadonlyMap<BlockId, string>): Element | null {
  const id = idOf(object);
  if (id === undefined) return null;
  const found = el.querySelector(`.react-flow__node[data-id="${CSS.escape(id)}"], .react-flow__edge[data-id="${CSS.escape(id)}"]`);
  if (found !== null || !("block" in object)) return found;
  const stack = stacks.get(object.block);
  return stack === undefined ? null : el.querySelector(`.react-flow__node[data-id="${CSS.escape(stackNode(stack))}"]`);
}
