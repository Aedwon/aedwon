"use client";

import { useState } from "react";
import { AnimatedHeight } from "./AnimatedHeight";
import { ReplyBody } from "./Reply";

type Item = { type: "quote" | "reply"; text: string };

/** One reply box and a two-part control. The box animates between the two natural heights. */
export function BeforeAfter({ items }: { items: Item[] }) {
  const sides: Item[][] = [];
  let cur: Item[] = [];
  for (const it of items) {
    cur.push(it);
    if (it.type === "reply") {
      sides.push(cur);
      cur = [];
    }
  }
  const [side, setSide] = useState(0);
  const shown = sides[side];
  const labels = ["Before", "After"];

  return (
    <div className="ba">
      <div className="seg" role="group" aria-label="Reply">
        {labels.map((label, i) => (
          <button key={label} type="button" aria-pressed={side === i} onClick={() => setSide(i)}>
            {label}
          </button>
        ))}
      </div>
      <AnimatedHeight k={side} className="ba-quotes">
        {shown
          .filter((x) => x.type === "quote")
          .map((x) => (
            <blockquote className="note" key={x.text}>
              <p>{x.text}</p>
            </blockquote>
          ))}
      </AnimatedHeight>
      <AnimatedHeight k={side} className="reply" role="region" aria-label="Reply">
        <ReplyBody source={shown.find((x) => x.type === "reply")!.text} />
      </AnimatedHeight>
    </div>
  );
}
