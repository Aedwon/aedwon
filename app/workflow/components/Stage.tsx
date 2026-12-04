"use client";

import { useCallback, useEffect, useState } from "react";
import type { FollowSet, SetupContent, TaskContent } from "@/lib/workflow/types";
import { CompanyPicture } from "./CompanyPicture";
import { useReader } from "./Reader";
import { TaskPath } from "./TaskPath";

/**
 * The page's instrument. It draws the company once, then follows the reading.
 * From the task sections on, it shows the path of a task instead.
 */
export function Stage({ setup, task }: { setup: SetupContent; task: TaskContent }) {
  const { current, wide } = useReader();
  const [draw, setDraw] = useState<"pre" | "run" | "done">("pre");

  const onReady = useCallback(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setDraw(reduce ? "done" : "run");
  }, []);

  // After the opening sequence has played, the state stays at "done". It never replays by itself.
  useEffect(() => {
    if (draw !== "run") return;
    const t = setTimeout(() => setDraw("done"), 1300);
    return () => clearTimeout(t);
  }, [draw]);

  const inTask = wide && task.parts.some((p) => p.id === current);
  const follow: FollowSet = wide ? setup.picture.follow[current] ?? "all" : "all";

  return (
    <div className="stage" data-draw={draw} data-mode={inTask ? "task" : "company"}>
      <noscript>
        <style>{`.wf .stage .signature{opacity:1!important;animation:none!important}`}</style>
      </noscript>
      <div className="scenes">
        <div className="scene scene-company">
          <CompanyPicture picture={setup.picture} follow={follow} onReady={onReady} />
        </div>
        <div className="scene scene-task">
          <TaskPath task={task} current={current} />
        </div>
      </div>
    </div>
  );
}
