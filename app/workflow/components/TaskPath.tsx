"use client";

import type { CSSProperties, MouseEvent } from "react";
import type { TaskContent } from "@/lib/workflow/types";
import { jumpTo } from "./jump";
import { NodeLink } from "./NodeLink";

/** Distance between stops, in px. The geometry in the stylesheet uses the same number. */
export const STOP_GAP = 64;

/** The path of a task. The line fills down to the stop being read. The audit is a bracket beside the whole line. */
export function TaskPath({ task, current }: { task: TaskContent; current: string }) {
  const stops = task.picture.line;
  const audit = task.picture.optional[0];
  const order = task.parts.map((p) => p.id);
  const at = order.indexOf(current);

  // The last stop at or before the section being read.
  let progress = -1;
  stops.forEach((id, i) => {
    if (order.indexOf(id) <= at && at >= 0) progress = i;
  });
  const last = stops.length - 1;
  const fill = progress <= 0 ? 0 : progress / last;
  const returning = current === stops[last];
  const auditLit = current === audit.id;
  const byId = (id: string) => task.parts.find((p) => p.id === id)!;

  function onClick(e: MouseEvent<HTMLAnchorElement>, id: string) {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    if (jumpTo(id)) e.preventDefault();
  }

  const height = last * STOP_GAP + 32;
  const y = (i: number) => 16 + i * STOP_GAP;

  return (
    <div className="tp" style={{ height, "--gap": `${STOP_GAP}px`, "--n": stops.length } as CSSProperties}>
      <div className="tp-rail" style={{ height: last * STOP_GAP }} />
      <div className="tp-fill" style={{ height: last * STOP_GAP, transform: `scaleY(${fill})` }} />
      <svg className={`tp-return${returning ? " on" : ""}`} width="100%" height={height} aria-hidden="true" focusable="false">
        <defs>
          <marker id="tp-arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="8" markerHeight="8" markerUnits="userSpaceOnUse" orient="auto">
            <path className="mk mk-lit" d="M1.5 1.5 L6.5 4 L1.5 6.5" />
          </marker>
        </defs>
        <path d={`M 32 ${y(last)} H 14 V ${y(0)} H 30`} pathLength={1} markerEnd="url(#tp-arrow)" />
      </svg>
      <ol>
        {stops.map((id, i) => {
          const state = i === progress && current === id ? "current" : i < progress || (i === progress && current !== id) ? "done" : "later";
          return (
            <li key={id} style={{ top: i * STOP_GAP }}>
              <a href={`#${id}`} className={`tp-stop ${state}`} aria-current={state === "current" ? "location" : undefined} onClick={(e) => onClick(e, id)}>
                <span className="tp-mark" aria-hidden="true" />
                <span className="tp-label">{byId(id).title}</span>
              </a>
            </li>
          );
        })}
      </ol>
      <div className={`tp-bracket${auditLit ? " on" : ""}`} style={{ top: y(0), height: last * STOP_GAP }} aria-hidden="true" />
      <div className="tp-audit" style={{ top: y(0) + (last * STOP_GAP) / 2 }}>
        <NodeLink to={audit.id} label={byId(audit.id).title} sub={audit.sub} outside state={auditLit ? "lit" : "back"} />
      </div>
    </div>
  );
}
