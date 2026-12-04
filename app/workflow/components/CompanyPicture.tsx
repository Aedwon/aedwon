"use client";

import { useCallback, useId, useLayoutEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";
import type { FollowSet, SetupContent } from "@/lib/workflow/types";
import { isColumnLayout, routeEdges } from "@/lib/workflow/route";
import type { Rect, RoutedEdge } from "@/lib/workflow/route";
import { NodeLink } from "./NodeLink";

interface Props {
  picture: SetupContent["picture"];
  follow: FollowSet;
  /** Called once, after the first measure, so the opening sequence can start. */
  onReady: () => void;
}

/** Who works for whom. Boxes and lines are lit or stepped back by the section being read. */
export function CompanyPicture({ picture, follow, onReady }: Props) {
  const wrap = useRef<HTMLDivElement>(null);
  const cells = useRef(new Map<string, HTMLDivElement>());
  const [routes, setRoutes] = useState<RoutedEdge[]>([]);
  const [boundary, setBoundary] = useState<Rect | null>(null);
  const markId = useId().replace(/:/g, "");
  const ready = useRef(false);

  const measure = useCallback(() => {
    const w = wrap.current;
    if (!w) return;
    const wr = w.getBoundingClientRect();
    const rects: Record<string, Rect> = {};
    cells.current.forEach((el, id) => {
      const r = el.getBoundingClientRect();
      rects[id] = { x: r.left - wr.left, y: r.top - wr.top, w: r.width, h: r.height };
    });
    if (Object.keys(rects).length === 0 || rects[picture.nodes[0].id].w === 0) return;
    const next = routeEdges(rects, picture.edges);
    setRoutes((prev) => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next));

    // The hairline boundary encloses the chain. Boxes outside the chain stay beyond it.
    const inside = picture.nodes.filter((n) => !n.outside).map((n) => rects[n.id]);
    const column = isColumnLayout(rects);
    const left = Math.min(...inside.map((r) => r.x)) - (column ? 56 : 12);
    const top = Math.min(...inside.map((r) => r.y)) - 12;
    const right = Math.max(...inside.map((r) => r.x + r.w)) + 12;
    const bottom = Math.max(...inside.map((r) => r.y + r.h)) + 12;
    const b = { x: left, y: top, w: right - left, h: bottom - top };
    setBoundary((prev) => (prev && JSON.stringify(prev) === JSON.stringify(b) ? prev : b));
    if (!ready.current) {
      ready.current = true;
      onReady();
    }
  }, [picture.edges, picture.nodes, onReady]);

  useLayoutEffect(() => {
    const first = requestAnimationFrame(measure);
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(measure) : null;
    if (wrap.current) ro?.observe(wrap.current);
    cells.current.forEach((el) => ro?.observe(el));
    window.addEventListener("resize", measure);
    document.fonts?.ready.then(measure);
    return () => {
      cancelAnimationFrame(first);
      ro?.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [measure]);

  const nodeLit = (id: string) => follow === "all" || follow.nodes.includes(id);
  const edgeLit = (key: string) => follow === "all" || follow.edges.includes(key);
  const stepOf = new Map(picture.edges.map((e) => [`${e.from}-${e.to}`, e.step]));

  const arrow = (kind: "rest" | "lit") => (
    <marker id={`${markId}-${kind}`} viewBox="0 0 8 8" refX="7" refY="4" markerWidth="8" markerHeight="8" markerUnits="userSpaceOnUse" orient="auto-start-reverse">
      <path className={`mk mk-${kind}`} d="M1.5 1.5 L6.5 4 L1.5 6.5" />
    </marker>
  );

  return (
    <div className="org" ref={wrap}>
      <svg className="conns" aria-hidden="true" focusable="false">
        <defs>
          {arrow("rest")}
          {arrow("lit")}
        </defs>
        {boundary ? (
          <rect className="boundary signature" style={{ "--step": 5 } as CSSProperties} x={boundary.x} y={boundary.y} width={boundary.w} height={boundary.h} rx={12} pathLength={1} />
        ) : null}
        {routes.map((r) => {
          const lit = edgeLit(r.key);
          const mark = `url(#${markId}-${lit ? "lit" : "rest"})`;
          return (
            <g key={r.key} className={`conn signature${lit ? " lit" : ""}`} style={{ "--step": stepOf.get(r.key) ?? 1 } as CSSProperties}>
              <path className="line" d={r.d} pathLength={1} markerEnd={mark} markerStart={r.startArrow ? mark : undefined} />
            </g>
          );
        })}
      </svg>
      {picture.nodes.map((n) => (
        <div
          key={n.id}
          className={`part-cell org-cell signature node-${n.id}`}
          style={{ "--c": n.grid[0], "--r": n.grid[1], "--step": n.step } as CSSProperties}
          ref={(el) => {
            if (el) cells.current.set(n.id, el);
            else cells.current.delete(n.id);
          }}
        >
          <NodeLink to={n.to} label={n.label} sub={n.sub} outside={n.outside} state={nodeLit(n.id) ? "lit" : "back"} />
        </div>
      ))}
    </div>
  );
}
